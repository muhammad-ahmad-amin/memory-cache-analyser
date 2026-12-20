import re
import subprocess
from collections import defaultdict
from typing import Any, Dict, List, Optional, Tuple


def parse_module_map(map_path: str) -> Tuple[int, int, int]:
    """Return (load_offset, low_addr, high_addr) for the main executable."""
    try:
        with open(map_path, "r", encoding="utf-8") as f:
            for line in f:
                parts = line.strip().split("|")
                if len(parts) == 5 and parts[4] == "1":
                    load_offset = int(parts[1], 16)
                    low_addr = int(parts[2], 16)
                    high_addr = int(parts[3], 16)
                    return load_offset, low_addr, high_addr
    except FileNotFoundError:
        pass
    return 0, 0, 0


def resolve_ips_with_addr2line(
    binary_path: str, ips: List[str], load_offset: int, source_filename: str = "program.cpp"
) -> Dict[str, Tuple[str, str, int]]:
    """Batch-resolve hex IPs to (function, file, line) using addr2line."""
    if not ips:
        return {}

    adjusted = []
    for ip_hex in ips:
        ip_val = int(ip_hex, 16)
        elf_addr = ip_val - load_offset if ip_val >= load_offset else ip_val
        adjusted.append(f"0x{elf_addr:x}")

    try:
        proc = subprocess.run(
            ["addr2line", "-e", binary_path, "-a", "-f", "-C", "-i"],
            input="\n".join(adjusted) + "\n",
            capture_output=True,
            text=True,
            timeout=10,
        )
    except Exception:
        return {}

    # -a delimits variable-length inline stacks. Prefer the first user frame.
    frames = defaultdict(list)
    address = None
    function = None
    for raw in proc.stdout.splitlines():
        line = raw.strip()
        if re.fullmatch(r"0x[0-9a-fA-F]+", line):
            address = int(line, 16)
            function = None
        elif function is None:
            function = line
        elif address is not None:
            path, _, location = line.rpartition(":")
            match = re.match(r"[0-9]+", location)
            frames[address].append((function, path, int(match[0]) if match else 0))
            function = None

    result = {}
    for ip, adjusted_ip in zip(ips, adjusted):
        stack = frames.get(int(adjusted_ip, 16))
        if stack:
            result[ip] = next((f for f in stack if f[2] and
                               f[1].rsplit("/", 1)[-1] == source_filename), stack[0])
    return result


def generate_hint(st: Dict[str, Any]) -> Optional[str]:
    l1d_total = st["l1d_hits"] + st["l1d_misses"]
    l1d_miss_rate = (st["l1d_misses"] / l1d_total * 100.0) if l1d_total else 0.0
    bp_total = st["branches"]
    bp_miss_rate = (st["branch_mispredicts"] / bp_total * 100.0) if bp_total else 0.0

    if st["dtlb_misses"] > 20 and l1d_miss_rate > 15:
        return (
            "High DTLB & L1D misses: data is scattered across many 4KB pages. "
            "Consider contiguous arrays (std::vector), struct packing, or loop blocking."
        )
    if l1d_miss_rate > 20 and st["l1d_misses"] > 50:
        return (
            "High L1D miss rate: likely strided or pointer-chasing access. "
            "Try loop tiling/blocking, transposing inner loops, or AoS-to-SoA layout."
        )
    if st["l2_misses"] > 30:
        return (
            "Frequent L2 misses hitting L3/DRAM: working set exceeds L2 capacity. "
            "Tile loops to fit the L2 cache."
        )
    if bp_miss_rate > 15 and bp_total > 50:
        return (
            "High branch misprediction rate: data-dependent branching. "
            "Consider sorting input, branchless arithmetic/cmov, or lookup tables."
        )
    return None


def map_source_attribution(
    binary_path: str,
    source_filename: str,
    map_path: str,
    sim_output: Dict[str, Any],
) -> Dict[str, Any]:
    ip_stats: Dict[str, Dict[str, int]] = sim_output.get("ip_stats", {})
    load_offset, _, _ = parse_module_map(map_path)
    ips = list(ip_stats.keys())
    resolved = resolve_ips_with_addr2line(binary_path, ips, load_offset, source_filename)

    line_agg: Dict[int, Dict[str, Any]] = defaultdict(
        lambda: {
            "line": 0,
            "function": "",
            "ifetch_hits": 0,
            "ifetch_misses": 0,
            "l1d_hits": 0,
            "l1d_misses": 0,
            "l2_misses": 0,
            "l3_misses": 0,
            "dtlb_misses": 0,
            "itlb_misses": 0,
            "branches": 0,
            "branch_taken": 0,
            "branch_mispredicts": 0,
            "stalls": 0,
        }
    )

    func_agg: Dict[str, Dict[str, Any]] = defaultdict(
        lambda: {
            "function": "",
            "l1d_hits": 0,
            "l1d_misses": 0,
            "l2_misses": 0,
            "l3_misses": 0,
            "dtlb_misses": 0,
            "branches": 0,
            "branch_mispredicts": 0,
            "stalls": 0,
        }
    )

    for ip_hex, st in ip_stats.items():
        func, fpath, lno = resolved.get(ip_hex, ("??", "??", 0))
        if func != "??" and func != "":
            fa = func_agg[func]
            fa["function"] = func
            for k in (
                "l1d_hits",
                "l1d_misses",
                "l2_misses",
                "l3_misses",
                "dtlb_misses",
                "branches",
                "branch_mispredicts",
                "stalls",
            ):
                fa[k] += st.get(k, 0)

        if lno > 0 and fpath.rsplit("/", 1)[-1] == source_filename:
            la = line_agg[lno]
            la["line"] = lno
            first = st.get("first_event", -1)
            if first >= 0:
                la["first_event"] = min(first, la.get("first_event", first))
            if not la["function"] and func != "??":
                la["function"] = func
            for k in (
                "ifetch_hits",
                "ifetch_misses",
                "l1d_hits",
                "l1d_misses",
                "l2_misses",
                "l3_misses",
                "dtlb_misses",
                "itlb_misses",
                "branches",
                "branch_taken",
                "branch_mispredicts",
                "stalls",
            ):
                la[k] += st.get(k, 0)

    line_list = sorted(line_agg.values(), key=lambda x: x["line"])
    for item in line_list:
        hint = generate_hint(item)
        if hint:
            item["hint"] = hint

    hotspots = sorted(func_agg.values(), key=lambda x: x["stalls"], reverse=True)[:10]

    # Map visual_events IPs to source line numbers for UI
    for ev in sim_output.get("visual_events", []):
        _, fpath, lno = resolved.get(ev["ip"], ("??", "??", 0))
        ev["line"] = lno if (lno > 0 and fpath.rsplit("/", 1)[-1] == source_filename) else None

    return {
        "line_stats": {str(item["line"]): item for item in line_list},
        "hotspots": hotspots,
    }
