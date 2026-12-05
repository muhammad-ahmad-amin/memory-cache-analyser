#include "../cache.hpp"
#include "../tlb.hpp"
#include "../branch_predictor.hpp"
#include "../simulator.hpp"
#include <cassert>
#include <iostream>

using namespace memprof;

void test_lru_vs_fifo() {
    // 2-way, 256B cache, 64B blocks => 2 sets (set 0 and set 1)
    CacheConfig lru_cfg{"L1D", 256, 64, 2, ReplacementPolicy::LRU};
    Cache lru(lru_cfg);

    // Addresses mapping to set 0: 0x000, 0x080, 0x100 (stride 128B)
    assert(!lru.access(0x000, false).hit); // miss -> way 0: 0x000
    assert(!lru.access(0x080, false).hit); // miss -> way 1: 0x080
    assert(lru.access(0x000, false).hit);  // hit  -> 0x000 becomes MRU
    assert(!lru.access(0x100, false).hit); // miss -> evicts 0x080 (LRU)
    assert(lru.access(0x000, false).hit);  // hit  -> 0x000 still present!

    CacheConfig fifo_cfg{"L1D", 256, 64, 2, ReplacementPolicy::FIFO};
    Cache fifo(fifo_cfg);
    assert(!fifo.access(0x000, false).hit); // inserted t=1
    assert(!fifo.access(0x080, false).hit); // inserted t=2
    assert(fifo.access(0x000, false).hit);  // hit does NOT refresh FIFO order
    assert(!fifo.access(0x100, false).hit); // evicts 0x000 (oldest inserted)
    assert(!fifo.access(0x000, false).hit); // miss!
}

void test_branch_predictor() {
    BranchConfig cfg{BranchPredictorType::BIMODAL, 64, 6};
    BranchPredictor bp(cfg);
    // Repeatedly taken branch warms up 2-bit counter (starts at 1: weakly not-taken)
    assert(!bp.predict_and_update(0x401000, true)); // pred NT, actual T -> miss (cnt->2)
    assert(bp.predict_and_update(0x401000, true));  // pred T,  actual T -> hit  (cnt->3)
    assert(bp.predict_and_update(0x401000, true));  // pred T,  actual T -> hit  (cnt->3)
}

void test_unaligned_split() {
    SimulatorConfig cfg;
    cfg.l1d = CacheConfig{"L1D", 1024, 64, 4, ReplacementPolicy::LRU};
    Simulator sim(cfg);

    // 8-byte read at 0x3C crosses 64B line boundary (0x00..0x3F and 0x40..0x7F)
    TraceRecord r{0x400500, 0x3C, 8, TRACE_MEM_READ, 0};
    sim.process(r);
    assert(sim.l1d().stats().accesses == 2);
    assert(sim.l1d().stats().misses == 2);
}

int main() {
    test_lru_vs_fifo();
    test_branch_predictor();
    test_unaligned_split();
    std::cout << "All simulator unit tests passed!\n";
    return 0;
}
