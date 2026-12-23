#include "simulator.hpp"
#include <algorithm>

namespace memprof {

Simulator::Simulator(const SimulatorConfig& cfg)
    : cfg_(cfg),
      l1i_(cfg.l1i),
      l1d_(cfg.l1d),
      l2_(cfg.l2),
      l3_(cfg.l3),
      itlb_(cfg.itlb),
      dtlb_(cfg.dtlb),
      bp_(cfg.branch) {}

void Simulator::record_visual_event(const VisualEvent& ev) {
    const auto i = playback_.count++;
    auto& first = ip_stats_[ev.ip].first_event;
    if (first < 0) first = i;
    const bool branch = ev.kind == "BRANCH";
    const bool miss = branch ? !ev.branch_correct : !ev.l1_hit;
    if (miss && playback_.first_miss < 0) playback_.first_miss = i;
    if (i < cfg_.offset) {
        if (branch) playback_.previous_branch = i;
    } else if (visual_events_.size() == cfg_.page_size) {
        if (branch && playback_.next_branch < 0) playback_.next_branch = i;
        if (miss && playback_.next_miss < 0) playback_.next_miss = i;
    } else {
        visual_events_.push_back(ev);
    }
}

// Checkpoint before the first event, including split accesses.
void Simulator::snapshot() {
    if (playback_.count == cfg_.offset) {
        playback_.sets = l1d_.sets();
        playback_.misses = l1d_.set_misses();
    }
}

void Simulator::handle_ifetch(uint64_t ip, uint32_t size) {
    uint32_t len = std::max<uint32_t>(1, size);
    uint64_t line_size = cfg_.l1i.block_size;
    uint64_t start_line = ip / line_size;
    uint64_t end_line = (ip + len - 1) / line_size;
    auto& st = ip_stats_[ip];

    bool itlb_hit = itlb_.access(ip);
    last_itlb_hit_ = itlb_hit;
    if (!itlb_hit) {
        ++st.itlb_misses;
        st.stall_cycles += cfg_.latency.tlb_miss;
        tlb_stalls_ += cfg_.latency.tlb_miss;
    }

    bool all_ifetch_hit = true;
    for (uint64_t line = start_line; line <= end_line; ++line) {
        uint64_t line_addr = line * line_size;
        AccessResult r1 = l1i_.access(line_addr, false);
        if (r1.hit) {
            ++st.ifetch_hits;
        } else {
            all_ifetch_hit = false;
            ++st.ifetch_misses;
            uint64_t penalty = cfg_.latency.l2_hit;
            AccessResult r2 = l2_.access(line_addr, false);
            if (!r2.hit) {
                ++st.l2_misses;
                AccessResult r3 = l3_.access(line_addr, false);
                if (!r3.hit) {
                    ++st.l3_misses;
                    penalty = cfg_.latency.dram;
                } else {
                    penalty = cfg_.latency.l3_hit;
                }
            }
            st.stall_cycles += penalty;
            cache_stalls_ += penalty;
        }
    }
    last_ifetch_hit_ = all_ifetch_hit;
}

void Simulator::handle_data_access(uint64_t ip, uint64_t addr, uint32_t size, bool is_write) {
    uint32_t len = std::max<uint32_t>(1, size);
    uint64_t line_size = cfg_.l1d.block_size;
    uint64_t start_line = addr / line_size;
    uint64_t end_line = (addr + len - 1) / line_size;
    auto& st = ip_stats_[ip];

    bool dtlb_hit = dtlb_.access(addr);
    uint64_t ev_stalls = 0;
    if (!dtlb_hit) {
        ++st.dtlb_misses;
        st.stall_cycles += cfg_.latency.tlb_miss;
        tlb_stalls_ += cfg_.latency.tlb_miss;
        ev_stalls += cfg_.latency.tlb_miss;
    }

    for (uint64_t line = start_line; line <= end_line; ++line) {
        uint64_t line_addr = line * line_size;
        snapshot();
        if (line != start_line) {
            ev_stalls = 0;
            dtlb_hit = true;
            if (line_addr % cfg_.dtlb.page_size == 0 && !(dtlb_hit = dtlb_.access(line_addr))) {
                ++st.dtlb_misses;
                ev_stalls = cfg_.latency.tlb_miss;
                st.stall_cycles += ev_stalls;
                tlb_stalls_ += ev_stalls;
            }
        }
        AccessResult r1 = l1d_.access(line_addr, is_write);
        bool l2_hit = true;
        bool l3_hit = true;
        if (r1.hit) {
            ++st.l1d_hits;
        } else {
            ++st.l1d_misses;
            uint64_t penalty = cfg_.latency.l2_hit;
            AccessResult r2 = l2_.access(line_addr, is_write);
            l2_hit = r2.hit;
            if (!r2.hit) {
                ++st.l2_misses;
                AccessResult r3 = l3_.access(line_addr, is_write);
                l3_hit = r3.hit;
                if (!r3.hit) {
                    ++st.l3_misses;
                    penalty = cfg_.latency.dram;
                } else {
                    penalty = cfg_.latency.l3_hit;
                }
            }
            st.stall_cycles += penalty;
            cache_stalls_ += penalty;
            ev_stalls += penalty;
        }

        {
            VisualEvent ev;
            ev.seq = total_records_;
            ev.ip = ip;
            ev.addr = line == start_line ? addr : line_addr;
            ev.kind = is_write ? "WRITE" : "READ";
            ev.l1_hit = r1.hit;
            ev.l2_hit = l2_hit;
            ev.l3_hit = l3_hit;
            ev.tlb_hit = dtlb_hit;
            ev.set_index = r1.set_index;
            ev.way_index = r1.way_index;
            ev.evicted = r1.evicted;
            ev.ifetch_hit = last_ifetch_hit_;
            ev.itlb_hit = last_itlb_hit_;
            ev.stall_cycles = ev_stalls;
            if (!r1.hit) {
                ev.hazard = "MEM_STALL";
            } else if (!dtlb_hit) {
                ev.hazard = "TLB_STALL";
            }
            ev.dependency = dependency_;
            record_visual_event(ev);
        }
    }
}

void Simulator::handle_branch(uint64_t ip, uint64_t target, bool taken) {
    auto& st = ip_stats_[ip];
    ++st.branches;
    if (taken) ++st.branch_taken;

    bool correct = bp_.predict_and_update(ip, taken);
    uint64_t ev_stalls = 0;
    if (!correct) {
        ++st.branch_mispredicts;
        st.stall_cycles += cfg_.latency.branch_mispredict;
        branch_stalls_ += cfg_.latency.branch_mispredict;
        ev_stalls = cfg_.latency.branch_mispredict;
    }

    VisualEvent ev;
    ev.seq = total_records_;
    ev.ip = ip;
    ev.addr = target;
    ev.kind = "BRANCH";
    ev.branch_taken = taken;
    ev.branch_correct = correct;
    ev.ifetch_hit = last_ifetch_hit_;
    ev.itlb_hit = last_itlb_hit_;
    ev.stall_cycles = ev_stalls;
    ev.hazard = correct ? "NONE" : "CONTROL_FLUSH";
    ev.prediction = bp_.last();
    ev.dependency = dependency_;
    snapshot();
    record_visual_event(ev);
}

void Simulator::process(const TraceRecord& rec) {
    if (rec.flags & TRACE_UNCONDITIONAL) ++transfers_;
    ++total_records_;
    dependency_ = (rec.flags & TRACE_RAW) != 0;
    if (rec.flags & TRACE_IFETCH) {
        handle_ifetch(rec.ip, rec.size);
    }
    if (rec.flags & TRACE_MEM_READ) {
        handle_data_access(rec.ip, rec.addr, rec.size, false);
    }
    if (rec.flags & TRACE_MEM_WRITE) {
        handle_data_access(rec.ip, rec.addr, rec.size, true);
    }
    if (rec.flags & (TRACE_BRANCH_TAKEN | TRACE_BRANCH_NOT_TAKEN)) {
        bool taken = (rec.flags & TRACE_BRANCH_TAKEN) != 0;
        handle_branch(rec.ip, rec.addr, taken);
    }
}

} // namespace memprof
