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
KNOB<std::string> KnobTargetImg(KNOB_MODE_WRITEONCE, "pintool",
    "img", "", "Only trace instructions in images matching substring (empty = main exec)");

static std::ofstream trace_out;
static std::ofstream map_out;
static std::mutex trace_lock;
static UINT64 ins_count = 0;
static ADDRINT main_low = 0;
static ADDRINT main_high = 0;

static constexpr size_t BUF_CAP = 4096;
static std::vector<TraceRecord> buffer;

static void flush_buffer() {
    if (!buffer.empty()) {
        trace_out.write(reinterpret_cast<const char*>(buffer.data()),
                        buffer.size() * sizeof(TraceRecord));
        buffer.clear();
    }
}

static inline void emit_record(ADDRINT ip, ADDRINT addr, UINT32 size, UINT16 flags, THREADID tid) {
    std::lock_guard<std::mutex> lk(trace_lock);
    if (KnobMaxIns.Value() > 0 && ins_count >= KnobMaxIns.Value()) {
        return;
    }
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

static VOID PIN_FAST_ANALYSIS_CALL record_ifetch(ADDRINT ip, UINT32 size, THREADID tid) {
    {
        std::lock_guard<std::mutex> lk(trace_lock);
        ++ins_count;
        if (KnobMaxIns.Value() > 0 && ins_count > KnobMaxIns.Value()) {
            flush_buffer();
            PIN_ExitApplication(0);
        }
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
    if (main_low != 0 && (ip < main_low || ip > main_high)) {
        return; // Focus on main executable so libc noise doesn't dominate
    }

    INS_InsertCall(ins, IPOINT_BEFORE, (AFUNPTR)record_ifetch,
                   IARG_FAST_ANALYSIS_CALL,
                   IARG_INST_PTR,
                   IARG_UINT32, static_cast<UINT32>(INS_Size(ins)),
                   IARG_THREAD_ID,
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

    IMG_AddInstrumentFunction(ImageLoad, nullptr);
    INS_AddInstrumentFunction(Instruction, nullptr);
    PIN_AddFiniFunction(Fini, nullptr);

    PIN_StartProgram();
    return 0;
}
