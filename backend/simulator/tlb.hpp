#pragma once
#include "cache.hpp"
#include <cstdint>

namespace memprof {

struct TLBConfig {
    std::string name = "DTLB";
    uint32_t entries = 64;
    uint32_t associativity = 4;
    uint32_t page_size = 4096;
    ReplacementPolicy policy = ReplacementPolicy::LRU;
};

class TLB {
public:
    explicit TLB(const TLBConfig& cfg)
        : cache_(CacheConfig{
              cfg.name,
              static_cast<uint64_t>(cfg.entries) * cfg.page_size,
              cfg.page_size,
              cfg.associativity,
              cfg.policy}) {}

    bool access(uint64_t addr) {
        return cache_.access(addr, false).hit;
    }

    const CacheStats& stats() const { return cache_.stats(); }

private:
    Cache cache_;
};

} // namespace memprof
