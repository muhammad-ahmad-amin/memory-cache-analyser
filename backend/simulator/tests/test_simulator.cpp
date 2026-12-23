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

void test_wire_format() {
    CompactRecord p{};
    TraceRecord r{0x123456789abc,0xffffffffffff,65535,TRACE_RAW|TRACE_MEM_READ,17};
    assert(p.pack(r));
    auto copy = p.expand();
    assert(copy.ip == r.ip && copy.addr == r.addr && copy.flags == r.flags && copy.size == r.size);
    ++r.addr;
    assert(!p.pack(r));
}

void test_gshare() {
    BranchPredictor bp({BranchPredictorType::GSHARE,16,2});
    bp.predict_and_update(12,true);
    assert(bp.last().index == 3 && bp.last().history == 0);
    bp.predict_and_update(12,false);
    assert(bp.last().index == 2 && bp.last().history == 1);
    bp.predict_and_update(12,true);
    assert(bp.last().index == 1 && bp.last().history == 2);
    for(int i=0;i<8;++i) bp.predict_and_update(12,true);
    assert(bp.last().index == 0 && bp.last().before == 3 && bp.last().after == 3);
    for(int i=0;i<8;++i) bp.predict_and_update(12,false);
    assert(bp.last().history == 0 && bp.last().before == 0 && bp.last().after == 0);
}

void test_hierarchy() {
    SimulatorConfig cfg;
    cfg.l1d = {"L1D",64,64,1,ReplacementPolicy::LRU};
    cfg.l2 = {"L2",128,64,1,ReplacementPolicy::LRU};
    cfg.l3 = {"L3",256,64,1,ReplacementPolicy::LRU};
    Simulator sim(cfg);
    sim.process({4096,0,4,TRACE_MEM_WRITE,0});
    for (uint64_t addr : {64,0,128,0}) sim.process({4096,addr,4,TRACE_MEM_READ,0});
    assert(sim.l1d().stats().writebacks == 1);
    assert(sim.l1d().stats().misses == 5);
    assert(sim.l2().stats().hits == 1 && sim.l2().stats().misses == 4);
    assert(sim.l3().stats().hits == 1 && sim.l3().stats().misses == 3);
    assert(sim.dtlb().stats().misses == 1 && sim.dtlb().stats().hits == 4);
    for (uint64_t ip : {0,4,4096}) sim.process({ip,0,4,TRACE_IFETCH,0});
    assert(sim.itlb().stats().misses == 2 && sim.itlb().stats().hits == 1);
    sim.process({4096,4094,8,TRACE_MEM_READ,0});
    assert(sim.dtlb().stats().misses == 2);
}

int main() {
    test_wire_format();
    test_gshare();
    test_hierarchy();
    test_lru_vs_fifo();
    test_branch_predictor();
    test_unaligned_split();
    std::cout << "All simulator unit tests passed!\n";
    return 0;
}
