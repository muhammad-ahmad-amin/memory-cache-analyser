#pragma once
#include <cstdint>
#include <string>
#include <vector>

namespace memprof {

enum class ReplacementPolicy {
    LRU,
    FIFO
};

struct CacheConfig {
    std::string name = "L1D";
    uint64_t size_bytes = 32 * 1024;
    uint32_t block_size = 64;
    uint32_t associativity = 8;
    ReplacementPolicy policy = ReplacementPolicy::LRU;
};

struct CacheLine {
    bool valid = false;
    bool dirty = false;
    uint64_t tag = 0;
    uint64_t last_used = 0;
    uint64_t inserted_at = 0;
};

struct CacheStats {
    uint64_t accesses = 0;
    uint64_t hits = 0;
    uint64_t misses = 0;
    uint64_t evictions = 0;
    uint64_t writebacks = 0;
};

struct AccessResult {
    bool hit = false;
    bool evicted = false;
    bool writeback = false;
    uint64_t evicted_addr = 0;
    uint32_t set_index = 0;
    uint32_t way_index = 0;
    uint64_t tag = 0;
};

class Cache {
public:
    explicit Cache(const CacheConfig& cfg);

    AccessResult access(uint64_t addr, bool is_write);

    const CacheConfig& config() const { return cfg_; }
    const CacheStats& stats() const { return stats_; }
    uint32_t num_sets() const { return num_sets_; }
    const std::vector<std::vector<CacheLine>>& sets() const { return sets_; }
    const std::vector<uint64_t>& set_misses() const { return set_misses_; }

private:
    CacheConfig cfg_;
    uint32_t num_sets_ = 0;
    uint32_t offset_bits_ = 0;
    uint32_t index_bits_ = 0;
    uint64_t tick_ = 0;
    CacheStats stats_;
    std::vector<std::vector<CacheLine>> sets_;
    std::vector<uint64_t> set_misses_;

    uint32_t select_victim(const std::vector<CacheLine>& set) const;
};

} // namespace memprof
