#pragma once
#include <cstdint>

namespace memprof {

enum TraceFlags : uint16_t {
    TRACE_UNCONDITIONAL    = 1 << 6,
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

// x86-64 little-endian wire format. Only the extended format stores thread IDs.
struct CompactRecord {
    uint64_t ip_size, addr_flags;
    static constexpr uint64_t mask = (1ULL << 48) - 1;
    bool pack(const TraceRecord& r) {
        if (r.ip > mask || r.addr > mask || r.size > 65535) return false;
        ip_size = r.ip | (uint64_t(r.size) << 48);
        addr_flags = r.addr | (uint64_t(r.flags) << 48);
        return true;
    }
    TraceRecord expand() const {
        return {ip_size & mask, addr_flags & mask, uint32_t(ip_size >> 48),
                uint16_t(addr_flags >> 48), 0};
    }
};
static_assert(sizeof(CompactRecord) == 16, "Compact wire format");

} // namespace memprof
