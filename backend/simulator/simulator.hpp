#pragma once
#include "branch_predictor.hpp"
#include "cache.hpp"
#include "tlb.hpp"
#include "trace_record.hpp"
#include <cstdint>
#include <unordered_map>
#include <vector>

namespace memprof {

struct LatencyConfig {
    uint64_t l1_hit = 1;
    uint64_t l2_hit = 12;
    uint64_t l3_hit = 40;
    uint64_t dram = 200;
    uint64_t tlb_miss = 40;
    uint64_t branch_mispredict = 18;
};

struct SimulatorConfig {
    CacheConfig l1i{"L1I", 32 * 1024, 64, 8, ReplacementPolicy::LRU};
    CacheConfig l1d{"L1D", 32 * 1024, 64, 8, ReplacementPolicy::LRU};
    CacheConfig l2{"L2", 256 * 1024, 64, 8, ReplacementPolicy::LRU};
    CacheConfig l3{"L3", 2 * 1024 * 1024, 64, 16, ReplacementPolicy::LRU};
    TLBConfig itlb{"ITLB", 64, 4, 4096, ReplacementPolicy::LRU};
    TLBConfig dtlb{"DTLB", 64, 4, 4096, ReplacementPolicy::LRU};
    BranchConfig branch{BranchPredictorType::GSHARE, 4096, 12};
    LatencyConfig latency;
    uint64_t offset = 0;
    uint32_t page_size = 512;
};

struct IPStats {
    int64_t first_event = -1;
    uint64_t ifetch_hits = 0;
    uint64_t ifetch_misses = 0;
    uint64_t l1d_hits = 0;
    uint64_t l1d_misses = 0;
    uint64_t l2_misses = 0;
    uint64_t l3_misses = 0;
    uint64_t dtlb_misses = 0;
    uint64_t itlb_misses = 0;
    uint64_t branches = 0;
    uint64_t branch_taken = 0;
    uint64_t branch_mispredicts = 0;
    uint64_t stall_cycles = 0;
};

struct VisualEvent {
    uint64_t seq = 0;
    uint64_t ip = 0;
    uint64_t addr = 0;
    std::string kind; // "READ", "WRITE", "IFETCH", "BRANCH"
    bool l1_hit = false;
    bool l2_hit = false;
    bool l3_hit = false;
    bool tlb_hit = true;
    bool branch_taken = false;
    bool branch_correct = true;
    uint32_t set_index = 0;
    uint32_t way_index = 0;
    bool evicted = false;
    bool ifetch_hit = true;
    bool itlb_hit = true;
    uint64_t stall_cycles = 0;
    Prediction prediction{};
    bool dependency = false;
    std::string hazard = "NONE";
};

struct Playback {
    uint64_t count = 0;
    int64_t first_miss = -1, next_miss = -1;
    int64_t previous_branch = -1, next_branch = -1;
    std::vector<std::vector<CacheLine>> sets;
    std::vector<uint64_t> misses;
};

class Simulator {
public:
    explicit Simulator(const SimulatorConfig& cfg);

    void process(const TraceRecord& rec);

    const Playback& playback() const { return playback_; }
    const SimulatorConfig& config() const { return cfg_; }
    const Cache& l1i() const { return l1i_; }
    const Cache& l1d() const { return l1d_; }
    const Cache& l2() const { return l2_; }
    const Cache& l3() const { return l3_; }
    const TLB& itlb() const { return itlb_; }
    const TLB& dtlb() const { return dtlb_; }
    const BranchPredictor& branch_predictor() const { return bp_; }
    const std::unordered_map<uint64_t, IPStats>& ip_stats() const { return ip_stats_; }
    const std::vector<VisualEvent>& visual_events() const { return visual_events_; }

    uint64_t total_records() const { return total_records_; }
    uint64_t transfers() const { return transfers_; }
    uint64_t total_cache_stall_cycles() const { return cache_stalls_; }
    uint64_t total_tlb_stall_cycles() const { return tlb_stalls_; }
    uint64_t total_branch_stall_cycles() const { return branch_stalls_; }

private:
    SimulatorConfig cfg_;
    Cache l1i_;
    Cache l1d_;
    Cache l2_;
    Cache l3_;
    TLB itlb_;
    TLB dtlb_;
    BranchPredictor bp_;

    std::unordered_map<uint64_t, IPStats> ip_stats_;
    std::vector<VisualEvent> visual_events_;
    uint64_t total_records_ = 0;
    uint64_t transfers_ = 0;
    uint64_t cache_stalls_ = 0;
    uint64_t tlb_stalls_ = 0;
    uint64_t branch_stalls_ = 0;
    bool last_ifetch_hit_ = true;
    bool last_itlb_hit_ = true;
    Playback playback_;
    bool dependency_ = false;
    void snapshot();

    void handle_data_access(uint64_t ip, uint64_t addr, uint32_t size, bool is_write);
    void handle_ifetch(uint64_t ip, uint32_t size);
    void handle_branch(uint64_t ip, uint64_t target, bool taken);
    void record_visual_event(const VisualEvent& ev);
};

} // namespace memprof
