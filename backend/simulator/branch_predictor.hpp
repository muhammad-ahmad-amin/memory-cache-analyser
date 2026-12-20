#pragma once
#include <cstdint>
#include <vector>

namespace memprof {

enum class BranchPredictorType {
    BIMODAL,
    GSHARE
};

struct BranchConfig {
    BranchPredictorType type = BranchPredictorType::GSHARE;
    uint32_t table_size = 4096; // Power of 2
    uint32_t history_bits = 12; // Used for Gshare
};

struct BranchStats {
    uint64_t total = 0;
    uint64_t taken = 0;
    uint64_t not_taken = 0;
    uint64_t mispredicted = 0;
};

struct Prediction {
    uint32_t index, history;
    unsigned before, after;
};

class BranchPredictor {
public:
    explicit BranchPredictor(const BranchConfig& cfg);

    // Returns true if prediction was correct
    bool predict_and_update(uint64_t ip, bool actual_taken);

    Prediction last() const { return last_; }
    const BranchStats& stats() const { return stats_; }

private:
    BranchConfig cfg_;
    uint32_t mask_ = 0;
    uint32_t ghr_ = 0;
    uint32_t ghr_mask_ = 0;
    std::vector<uint8_t> table_; // 2-bit saturating counters (0..3)
    BranchStats stats_;
    Prediction last_{};
};

} // namespace memprof
