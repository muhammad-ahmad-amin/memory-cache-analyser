#include "cache.hpp"
#include <algorithm>
#include <stdexcept>

namespace memprof {

static uint32_t log2_u64(uint64_t val) {
    uint32_t bits = 0;
    while (val > 1) {
        val >>= 1;
        ++bits;
    }
    return bits;
}

Cache::Cache(const CacheConfig& cfg) : cfg_(cfg) {
    if (cfg_.block_size == 0 || (cfg_.block_size & (cfg_.block_size - 1)) != 0) {
        throw std::invalid_argument("block_size must be a power of 2");
    }
    if (cfg_.associativity == 0) {
        throw std::invalid_argument("associativity must be > 0");
    }
    uint64_t total_lines = cfg_.size_bytes / cfg_.block_size;
    if (total_lines < cfg_.associativity) {
        throw std::invalid_argument("cache size too small for associativity");
    }
    num_sets_ = static_cast<uint32_t>(total_lines / cfg_.associativity);
    if (num_sets_ == 0 || (num_sets_ & (num_sets_ - 1)) != 0) {
        throw std::invalid_argument("num_sets must be a power of 2");
    }
    offset_bits_ = log2_u64(cfg_.block_size);
    index_bits_ = log2_u64(num_sets_);

    sets_.assign(num_sets_, std::vector<CacheLine>(cfg_.associativity));
    set_misses_.assign(num_sets_, 0);
}

uint32_t Cache::select_victim(const std::vector<CacheLine>& set) const {
    for (uint32_t i = 0; i < set.size(); ++i) {
        if (!set[i].valid) return i;
    }
    uint32_t victim = 0;
    for (uint32_t i = 1; i < set.size(); ++i) {
        if (cfg_.policy == ReplacementPolicy::LRU) {
            if (set[i].last_used < set[victim].last_used) victim = i;
        } else {
            if (set[i].inserted_at < set[victim].inserted_at) victim = i;
        }
    }
    return victim;
}

AccessResult Cache::access(uint64_t addr, bool is_write) {
    ++tick_;
    ++stats_.accesses;

    uint64_t block_addr = addr >> offset_bits_;
    uint32_t set_idx = static_cast<uint32_t>(block_addr & (num_sets_ - 1));
    uint64_t tag = block_addr >> index_bits_;

    auto& set = sets_[set_idx];
    AccessResult res;
    res.set_index = set_idx;
    res.tag = tag;

    for (uint32_t w = 0; w < cfg_.associativity; ++w) {
        if (set[w].valid && set[w].tag == tag) {
            ++stats_.hits;
            set[w].last_used = tick_;
            if (is_write) set[w].dirty = true;
            res.hit = true;
            res.way_index = w;
            return res;
        }
    }

    ++stats_.misses;
    ++set_misses_[set_idx];
    res.hit = false;

    uint32_t victim = select_victim(set);
    res.way_index = victim;

    if (set[victim].valid) {
        ++stats_.evictions;
        res.evicted = true;
        res.evicted_addr = ((set[victim].tag << index_bits_) | set_idx) << offset_bits_;
        if (set[victim].dirty) {
            ++stats_.writebacks;
            res.writeback = true;
        }
    }

    set[victim].valid = true;
    set[victim].dirty = is_write;
    set[victim].tag = tag;
    set[victim].last_used = tick_;
    set[victim].inserted_at = tick_;
    return res;
}

} // namespace memprof
