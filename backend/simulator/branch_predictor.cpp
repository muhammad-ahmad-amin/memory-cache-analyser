#include "branch_predictor.hpp"
#include <stdexcept>

namespace memprof {

BranchPredictor::BranchPredictor(const BranchConfig& cfg) : cfg_(cfg) {
    if (cfg_.table_size == 0 || (cfg_.table_size & (cfg_.table_size - 1)) != 0) {
        throw std::invalid_argument("Branch table_size must be a power of 2");
    }
    mask_ = cfg_.table_size - 1;
    ghr_mask_ = (cfg_.history_bits >= 32) ? 0xFFFFFFFFu : ((1u << cfg_.history_bits) - 1u);
    table_.assign(cfg_.table_size, 1); // Weakly not-taken
}

bool BranchPredictor::predict_and_update(uint64_t ip, bool actual_taken) {
    ++stats_.total;
    if (actual_taken) ++stats_.taken;
    else ++stats_.not_taken;

    uint32_t idx = static_cast<uint32_t>(ip >> 2) & mask_;
    if (cfg_.type == BranchPredictorType::GSHARE) {
        idx ^= (ghr_ & ghr_mask_);
        idx &= mask_;
    }

    uint8_t counter = table_[idx];
    bool predicted_taken = (counter >= 2);
    bool correct = (predicted_taken == actual_taken);
    if (!correct) {
        ++stats_.mispredicted;
    }

    if (actual_taken) {
        if (counter < 3) table_[idx] = counter + 1;
    } else {
        if (counter > 0) table_[idx] = counter - 1;
    }

    last_ = {idx, ghr_, counter, table_[idx]};
    ghr_ = ((ghr_ << 1) | (actual_taken ? 1u : 0u)) & ghr_mask_;
    return correct;
}

} // namespace memprof
