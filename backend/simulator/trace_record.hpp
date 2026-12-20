#pragma once
#include <cstdint>

namespace memprof {

enum TraceFlags : uint16_t {
    TRACE_RAW              = 1 << 5, // previous instruction wrote a register read here
    TRACE_IFETCH           = 1 << 0,
    TRACE_MEM_READ         = 1 << 1,
    TRACE_MEM_WRITE        = 1 << 2,
    TRACE_BRANCH_TAKEN     = 1 << 3,
    TRACE_BRANCH_NOT_TAKEN = 1 << 4,
};

#pragma pack(push, 1)
struct TraceRecord {
    uint64_t ip;     // Instruction pointer
    uint64_t addr;   // Data address or branch target
    uint32_t size;   // Access size in bytes (or instruction length)
    uint16_t flags;  // TraceFlags bitmask
    uint16_t tid;    // Thread ID
};
#pragma pack(pop)

static_assert(sizeof(TraceRecord) == 24, "TraceRecord must be 24 bytes");

} // namespace memprof
