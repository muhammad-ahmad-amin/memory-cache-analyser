#include "simulator.hpp"
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <sstream>
#include <string>

using namespace memprof;

static ReplacementPolicy parse_policy(const std::string& s) {
    return (s == "fifo" || s == "FIFO") ? ReplacementPolicy::FIFO : ReplacementPolicy::LRU;
}

static BranchPredictorType parse_bp(const std::string& s) {
    return (s == "bimodal" || s == "BIMODAL") ? BranchPredictorType::BIMODAL : BranchPredictorType::GSHARE;
}

static void print_cache_json(std::ostream& os, const char* name, const CacheStats& st) {
    double hit_rate = st.accesses ? (100.0 * st.hits / st.accesses) : 0.0;
    double miss_rate = st.accesses ? (100.0 * st.misses / st.accesses) : 0.0;
    os << "\"" << name << "\": {"
       << "\"accesses\": " << st.accesses << ", "
       << "\"hits\": " << st.hits << ", "
       << "\"misses\": " << st.misses << ", "
       << "\"evictions\": " << st.evictions << ", "
       << "\"writebacks\": " << st.writebacks << ", "
       << "\"hit_rate\": " << std::fixed << std::setprecision(2) << hit_rate << ", "
       << "\"miss_rate\": " << std::fixed << std::setprecision(2) << miss_rate
       << "}";
}

int main(int argc, char** argv) {
    SimulatorConfig cfg;
    std::string trace_path = "-";
    bool compact = false;

    for (int i = 1; i < argc; ++i) {
        std::string arg = argv[i];
        auto next = [&]() -> std::string {
            return (i + 1 < argc) ? argv[++i] : "";
        };
        if (arg == "--trace") trace_path = next();
        else if (arg == "--compact") compact = true;
        else if (arg == "--offset") cfg.offset = std::stoull(next());
        else if (arg == "--l1d-size") cfg.l1d.size_bytes = std::stoull(next());
        else if (arg == "--l1d-assoc") cfg.l1d.associativity = std::stoul(next());
        else if (arg == "--l1d-block") cfg.l1d.block_size = std::stoul(next());
        else if (arg == "--l1i-size") cfg.l1i.size_bytes = std::stoull(next());
        else if (arg == "--l1i-assoc") cfg.l1i.associativity = std::stoul(next());
        else if (arg == "--l2-size") cfg.l2.size_bytes = std::stoull(next());
        else if (arg == "--l2-assoc") cfg.l2.associativity = std::stoul(next());
        else if (arg == "--l3-size") cfg.l3.size_bytes = std::stoull(next());
        else if (arg == "--l3-assoc") cfg.l3.associativity = std::stoul(next());
        else if (arg == "--policy") {
            auto p = parse_policy(next());
            cfg.l1i.policy = cfg.l1d.policy = cfg.l2.policy = cfg.l3.policy = p;
        }
        else if (arg == "--dtlb-entries") cfg.dtlb.entries = std::stoul(next());
        else if (arg == "--itlb-entries") cfg.itlb.entries = std::stoul(next());
        else if (arg == "--bp") cfg.branch.type = parse_bp(next());
        else if (arg == "--bp-size") cfg.branch.table_size = std::stoul(next());
    }

    Simulator sim(cfg);

    std::ifstream file_in;
    std::istream* in = &std::cin;
    if (trace_path != "-") {
        file_in.open(trace_path, std::ios::binary);
        if (!file_in) {
            std::cerr << "Failed to open trace: " << trace_path << "\n";
            return 1;
        }
        in = &file_in;
    }

    if (compact) {
        CompactRecord rec;
        while (in->read(reinterpret_cast<char*>(&rec), sizeof rec)) sim.process(rec.expand());
    } else {
        TraceRecord rec;
        while (in->read(reinterpret_cast<char*>(&rec), sizeof rec)) sim.process(rec);
    }
    if (in->gcount() || in->bad()) {
        std::cerr << "Incomplete trace record or read failure\n";
        return 1;
    }

    const auto& bp = sim.branch_predictor().stats();
    double bp_acc = bp.total ? (100.0 * (bp.total - bp.mispredicted) / bp.total) : 100.0;

    std::cout << "{\n";
    std::cout << "  \"total_records\": " << sim.total_records() << ",\n";
    std::cout << "  \"unconditional_transfers\": " << sim.transfers() << ",\n";
    std::cout << "  \"stalls\": {"
              << "\"cache\": " << sim.total_cache_stall_cycles() << ", "
              << "\"tlb\": " << sim.total_tlb_stall_cycles() << ", "
              << "\"branch\": " << sim.total_branch_stall_cycles()
              << "},\n";

    std::cout << "  \"caches\": {\n    ";
    print_cache_json(std::cout, "l1i", sim.l1i().stats()); std::cout << ",\n    ";
    print_cache_json(std::cout, "l1d", sim.l1d().stats()); std::cout << ",\n    ";
    print_cache_json(std::cout, "l2", sim.l2().stats());   std::cout << ",\n    ";
    print_cache_json(std::cout, "l3", sim.l3().stats());   std::cout << ",\n    ";
    print_cache_json(std::cout, "itlb", sim.itlb().stats()); std::cout << ",\n    ";
    print_cache_json(std::cout, "dtlb", sim.dtlb().stats()); std::cout << "\n  },\n";

    std::cout << "  \"branch\": {"
              << "\"total\": " << bp.total << ", "
              << "\"taken\": " << bp.taken << ", "
              << "\"not_taken\": " << bp.not_taken << ", "
              << "\"mispredicted\": " << bp.mispredicted << ", "
              << "\"accuracy\": " << std::fixed << std::setprecision(2) << bp_acc
              << "},\n";

    // L1D set miss distribution for cache heatmap
    std::cout << "  \"l1d_set_misses\": [";
    const auto& sm = sim.l1d().set_misses();
    for (size_t i = 0; i < sm.size(); ++i) {
        if (i > 0) std::cout << ",";
        std::cout << sm[i];
    }
    std::cout << "],\n";

    const auto& page = sim.playback();
    std::cout << "  \"playback\": {\"offset\":" << cfg.offset
              << ",\"page_size\":" << cfg.page_size << ",\"count\":" << page.count
              << ",\"first_miss\":" << page.first_miss << ",\"next_miss\":" << page.next_miss
              << ",\"previous_branch\":" << page.previous_branch
              << ",\"next_branch\":" << page.next_branch << ",\"misses\":[";
    for (size_t i = 0; i < page.misses.size(); ++i) {
        if (i) std::cout << ",";
        std::cout << page.misses[i];
    }
    std::cout << "]},\n  \"l1d_sets\": [\n";
    const auto& sets = page.sets;
    size_t max_sets = sets.size();
    for (size_t s = 0; s < max_sets; ++s) {
        std::cout << "    [";
        for (size_t w = 0; w < sets[s].size(); ++w) {
            const auto& line = sets[s][w];
            if (w > 0) std::cout << ",";
            std::cout << "{\"v\":" << (line.valid ? 1 : 0)
                      << ",\"d\":" << (line.dirty ? 1 : 0)
                      << ",\"t\":\"0x" << std::hex << line.tag << std::dec << "\"}";
        }
        std::cout << "]" << (s + 1 < max_sets ? "," : "") << "\n";
    }
    std::cout << "  ],\n";

    // Per-IP stats
    std::cout << "  \"ip_stats\": {\n";
    size_t count = 0;
    size_t total_ips = sim.ip_stats().size();
    for (const auto& [ip, st] : sim.ip_stats()) {
        std::cout << "    \"0x" << std::hex << ip << std::dec << "\": {"
                  << "\"first_event\":" << st.first_event
                  << ",\"ifetch_hits\":" << st.ifetch_hits
                  << ",\"ifetch_misses\":" << st.ifetch_misses
                  << ",\"l1d_hits\":" << st.l1d_hits
                  << ",\"l1d_misses\":" << st.l1d_misses
                  << ",\"l2_misses\":" << st.l2_misses
                  << ",\"l3_misses\":" << st.l3_misses
                  << ",\"dtlb_misses\":" << st.dtlb_misses
                  << ",\"itlb_misses\":" << st.itlb_misses
                  << ",\"branches\":" << st.branches
                  << ",\"branch_taken\":" << st.branch_taken
                  << ",\"branch_mispredicts\":" << st.branch_mispredicts
                  << ",\"stalls\":" << st.stall_cycles
                  << "}" << (++count < total_ips ? "," : "") << "\n";
    }
    std::cout << "  },\n";

    // Sampled visual events
    std::cout << "  \"visual_events\": [\n";
    const auto& evs = sim.visual_events();
    for (size_t i = 0; i < evs.size(); ++i) {
        const auto& e = evs[i];
        std::cout << "    {\"seq\":" << e.seq
                  << ",\"ip\":\"0x" << std::hex << e.ip << std::dec << "\""
                  << ",\"addr\":\"0x" << std::hex << e.addr << std::dec << "\""
                  << ",\"kind\":\"" << e.kind << "\""
                  << ",\"l1_hit\":" << (e.l1_hit ? "true" : "false")
                  << ",\"l2_hit\":" << (e.l2_hit ? "true" : "false")
                  << ",\"l3_hit\":" << (e.l3_hit ? "true" : "false")
                  << ",\"tlb_hit\":" << (e.tlb_hit ? "true" : "false")
                  << ",\"set\":" << e.set_index
                  << ",\"way\":" << e.way_index
                  << ",\"evicted\":" << (e.evicted ? "true" : "false")
                  << ",\"taken\":" << (e.branch_taken ? "true" : "false")
                  << ",\"bp_ok\":" << (e.branch_correct ? "true" : "false")
                  << ",\"ifetch_hit\":" << (e.ifetch_hit ? "true" : "false")
                  << ",\"itlb_hit\":" << (e.itlb_hit ? "true" : "false")
                  << ",\"stall_cycles\":" << e.stall_cycles
                  << ",\"dependency\":" << (e.dependency ? "true" : "false");
        if (e.kind == "BRANCH") {
            std::cout << ",\"index\":" << e.prediction.index
                      << ",\"history\":" << e.prediction.history
                      << ",\"before\":" << e.prediction.before
                      << ",\"after\":" << e.prediction.after;
        }
        std::cout << ",\"hazard\":\"" << e.hazard << "\""
                  << "}" << (i + 1 < evs.size() ? "," : "") << "\n";
    }
    std::cout << "  ]\n";
    std::cout << "}\n";
    return 0;
}
