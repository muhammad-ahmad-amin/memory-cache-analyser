#include "pin.H"
#include "../simulator/trace_record.hpp"
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <iostream>
#include <mutex>
#include <string>
#include <vector>

using namespace memprof;

KNOB<std::string> KnobOutputFile(KNOB_MODE_WRITEONCE, "pintool",
    "o", "memprof.trace", "Output binary trace file");
KNOB<std::string> KnobMapFile(KNOB_MODE_WRITEONCE, "pintool",
    "m", "memprof.map", "Output module base address map");
KNOB<UINT64> KnobMaxIns(KNOB_MODE_WRITEONCE, "pintool",
    "n", "2000000", "Maximum instructions to trace (0 = unlimited)");
KNOB<BOOL> Compact(KNOB_MODE_WRITEONCE, "pintool", "compact", "0", "16-byte records");
KNOB<BOOL> AllImages(KNOB_MODE_WRITEONCE, "pintool", "all_images", "0", "Include shared objects");
KNOB<BOOL> AllControl(KNOB_MODE_WRITEONCE, "pintool", "all_control", "0", "Record unconditional transfers too");

static std::ofstream trace_out;
static std::ofstream map_out;
static std::mutex trace_lock;
static UINT64 ins_count = 0;
struct Dependency { UINT32 writes; bool raw; };
static Dependency threads[65536]{};

static UINT32 register_bit(REG reg) {
    if (!REG_valid(reg) || !REG_is_gr(reg)) return 0;
    static const REG regs[] = {REG_RAX, REG_RBX, REG_RCX, REG_RDX, REG_RSI, REG_RDI,
        REG_RSP, REG_RBP, REG_R8, REG_R9, REG_R10, REG_R11, REG_R12, REG_R13, REG_R14, REG_R15};
    for (unsigned i = 0; i < 16; ++i)
        if (REG_FullRegName(reg) == regs[i]) return 1u << i;
    return 0;
}

static VOID start_thread(THREADID tid, CONTEXT*, INT32, VOID*) {
    if (tid < 65536) threads[tid] = {};
}
static ADDRINT main_low = 0;
static ADDRINT main_high = 0;

static constexpr size_t BUF_CAP = 4096;
static std::vector<TraceRecord> buffer;

static void flush_buffer() {
    if (!buffer.empty()) {
        if (Compact.Value()) {
            static std::vector<CompactRecord> packed;
            packed.resize(buffer.size());
            for (size_t i = 0; i < buffer.size(); ++i) {
                if (!packed[i].pack(buffer[i])) {
                    std::cerr << "Compact trace overflow. Use extended format.\n";
                    PIN_ExitProcess(2);
                }
            }
            trace_out.write(reinterpret_cast<const char*>(packed.data()), packed.size()*sizeof(CompactRecord));
        } else trace_out.write(reinterpret_cast<const char*>(buffer.data()),
                        buffer.size() * sizeof(TraceRecord));
        if (!trace_out) PIN_ExitProcess(3);
        buffer.clear();
    }
}

static inline void emit_record(ADDRINT ip, ADDRINT addr, UINT32 size, UINT16 flags, THREADID tid) {
    std::lock_guard<std::mutex> lk(trace_lock);
    if (KnobMaxIns.Value() > 0 && ins_count > KnobMaxIns.Value()) {
        return;
    }
    if (tid < 65536 && threads[tid].raw) flags |= TRACE_RAW;
    buffer.push_back(TraceRecord{
        static_cast<uint64_t>(ip),
        static_cast<uint64_t>(addr),
        static_cast<uint32_t>(size),
        flags,
        static_cast<uint16_t>(tid)
    });
    if (buffer.size() >= BUF_CAP) {
        flush_buffer();
    }
}

static VOID PIN_FAST_ANALYSIS_CALL record_ifetch(ADDRINT ip, UINT32 size, THREADID tid,
                                                  UINT32 reads, UINT32 writes) {
    bool stop;
    {
        std::lock_guard<std::mutex> lk(trace_lock);
        stop = KnobMaxIns.Value() && ++ins_count > KnobMaxIns.Value();
        if (stop) {
            map_out << "# truncated\n";
            flush_buffer();
        }
    }
    // Fini takes the trace lock too.
    if (stop) {
        PIN_ExitApplication(0);
        return;
    }
    if (tid < 65536) {
        auto& dep = threads[tid];
        dep.raw = (reads & dep.writes) != 0;
        dep.writes = writes;
    }
    emit_record(ip, ip, size, TRACE_IFETCH, tid);
}

static VOID PIN_FAST_ANALYSIS_CALL record_mem_read(ADDRINT ip, VOID* addr, UINT32 size, THREADID tid) {
    emit_record(ip, reinterpret_cast<ADDRINT>(addr), size, TRACE_MEM_READ, tid);
}

static VOID PIN_FAST_ANALYSIS_CALL record_mem_write(ADDRINT ip, VOID* addr, UINT32 size, THREADID tid) {
    emit_record(ip, reinterpret_cast<ADDRINT>(addr), size, TRACE_MEM_WRITE, tid);
}

static VOID PIN_FAST_ANALYSIS_CALL record_branch(ADDRINT ip, ADDRINT target, BOOL taken, THREADID tid) {
    UINT16 flag = taken ? TRACE_BRANCH_TAKEN : TRACE_BRANCH_NOT_TAKEN;
    emit_record(ip, target, 0, flag, tid);
}

static VOID PIN_FAST_ANALYSIS_CALL record_transfer(ADDRINT ip, ADDRINT target, THREADID tid) {
    emit_record(ip, target, 0, TRACE_UNCONDITIONAL, tid);
}

static VOID ImageLoad(IMG img, VOID* v) {
    std::lock_guard<std::mutex> lk(trace_lock);
    ADDRINT low = IMG_LowAddress(img);
    ADDRINT high = IMG_HighAddress(img);
    ADDRINT load_offset = IMG_LoadOffset(img);
    if (IMG_IsMainExecutable(img)) {
        main_low = low;
        main_high = high;
    }
    map_out << IMG_Name(img) << "|"
            << std::hex << load_offset << "|"
            << low << "|" << high << std::dec << "|"
            << (IMG_IsMainExecutable(img) ? 1 : 0) << "\n";
}

static VOID Instruction(INS ins, VOID* v) {
    ADDRINT ip = INS_Address(ins);
    if (!AllImages.Value() && main_low != 0 && (ip < main_low || ip > main_high)) {
        return; // Focus on main executable so libc noise doesn't dominate
    }

    UINT32 reads = 0, writes = 0;
    for (UINT32 i = 0; i < INS_MaxNumRRegs(ins); ++i)
        reads |= register_bit(INS_RegR(ins, i));
    for (UINT32 i = 0; i < INS_MaxNumWRegs(ins); ++i)
        writes |= register_bit(INS_RegW(ins, i));
    INS_InsertCall(ins, IPOINT_BEFORE, (AFUNPTR)record_ifetch,
                   IARG_FAST_ANALYSIS_CALL,
                   IARG_INST_PTR,
                   IARG_UINT32, static_cast<UINT32>(INS_Size(ins)),
                   IARG_THREAD_ID, IARG_UINT32, reads, IARG_UINT32, writes,
                   IARG_END);

    UINT32 memOperands = INS_MemoryOperandCount(ins);
    for (UINT32 op = 0; op < memOperands; ++op) {
        UINT32 size = INS_MemoryOperandSize(ins, op);
        if (INS_MemoryOperandIsRead(ins, op)) {
            INS_InsertPredicatedCall(ins, IPOINT_BEFORE, (AFUNPTR)record_mem_read,
                                     IARG_FAST_ANALYSIS_CALL,
                                     IARG_INST_PTR,
                                     IARG_MEMORYOP_EA, op,
                                     IARG_UINT32, size,
                                     IARG_THREAD_ID,
                                     IARG_END);
        }
        if (INS_MemoryOperandIsWritten(ins, op)) {
            INS_InsertPredicatedCall(ins, IPOINT_BEFORE, (AFUNPTR)record_mem_write,
                                     IARG_FAST_ANALYSIS_CALL,
                                     IARG_INST_PTR,
                                     IARG_MEMORYOP_EA, op,
                                     IARG_UINT32, size,
                                     IARG_THREAD_ID,
                                     IARG_END);
        }
    }

    if (INS_IsBranch(ins) && INS_HasFallThrough(ins)) {
        INS_InsertCall(ins, IPOINT_BEFORE, (AFUNPTR)record_branch,
                       IARG_FAST_ANALYSIS_CALL,
                       IARG_INST_PTR,
                       IARG_BRANCH_TARGET_ADDR,
                       IARG_BRANCH_TAKEN,
                       IARG_THREAD_ID,
                       IARG_END);
    } else if (AllControl.Value() && (INS_IsBranch(ins) || INS_IsCall(ins) || INS_IsRet(ins))) {
        INS_InsertCall(ins, IPOINT_BEFORE, (AFUNPTR)record_transfer,
                       IARG_FAST_ANALYSIS_CALL, IARG_INST_PTR,
                       IARG_BRANCH_TARGET_ADDR, IARG_THREAD_ID, IARG_END);
    }
}

static VOID Fini(INT32 code, VOID* v) {
    std::lock_guard<std::mutex> lk(trace_lock);
    flush_buffer();
    trace_out.close();
    map_out.close();
}

int main(int argc, char* argv[]) {
    PIN_InitSymbols();
    if (PIN_Init(argc, argv)) {
        std::cerr << "PIN_Init failed\n";
        return 1;
    }

    trace_out.open(KnobOutputFile.Value().c_str(), std::ios::binary);
    map_out.open(KnobMapFile.Value().c_str());
    buffer.reserve(BUF_CAP);

    PIN_AddThreadStartFunction(start_thread, nullptr);
    IMG_AddInstrumentFunction(ImageLoad, nullptr);
    INS_AddInstrumentFunction(Instruction, nullptr);
    PIN_AddFiniFunction(Fini, nullptr);

    PIN_StartProgram();
    return 0;
}
