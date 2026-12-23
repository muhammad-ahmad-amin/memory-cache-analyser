"""Runs only inside a disposable, networkless job container."""
import json
import os
import subprocess
import sys
from pathlib import Path
from types import SimpleNamespace

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR / "reporter"))
from mapper import map_source_attribution  # noqa: E402

SIM_BIN = BACKEND_DIR / "simulator" / "memprof_sim"
PIN_ROOT = Path(os.environ.get("PIN_ROOT", "/opt/pin"))
PIN_BIN = PIN_ROOT / "pin"
PINTOOL_SO = BACKEND_DIR / "pintool" / "obj-intel64" / "memprof_pin.so"


def build_sim_cmd(trace_path: str, cfg) -> list[str]:
    return [
        str(SIM_BIN),
        "--trace", trace_path,
        "--l1d-size", str(cfg.l1d_size),
        "--l1d-assoc", str(cfg.l1d_assoc),
        "--l1d-block", str(cfg.l1d_block),
        "--l1i-size", str(cfg.l1i_size),
        "--l1i-assoc", str(cfg.l1i_assoc),
        "--l2-size", str(cfg.l2_size),
        "--l2-assoc", str(cfg.l2_assoc),
        "--l3-size", str(cfg.l3_size),
        "--l3-assoc", str(cfg.l3_assoc),
        "--policy", cfg.policy,
        "--dtlb-entries", str(cfg.dtlb_entries),
        "--itlb-entries", str(cfg.itlb_entries),
        "--bp", cfg.bp,
        "--bp-size", str(cfg.bp_size),
    ]



def checked(cmd, timeout, label):
    # Avoid buffering arbitrary program output in RAM. The container also caps
    # total tmpfs space, individual files, memory, process count and lifetime.
    with open("/tmp/output", "w+b") as out, open("/tmp/errors", "w+b") as err:
        proc = subprocess.run(cmd, stdin=subprocess.DEVNULL, stdout=out, stderr=err,
                              timeout=timeout, cwd="/tmp")
        if proc.returncode:
            err.seek(0)
            raise ValueError(f"{label} failed (exit {proc.returncode})\n" +
                             err.read(8192).decode(errors="replace"))
        out.seek(0)
        return out.read(2000).decode(errors="replace")


def run(data):
    cfg = SimpleNamespace(**data["config"])
    binary = "/tmp/program"
    trace = "/tmp/memprof.trace"
    mapping = "/tmp/memprof.map"
    response = {}
    if "code" in data:
        Path("/tmp/program.cpp").write_text(data["code"], encoding="utf-8")
        checked(["g++", "-std=c++17", "-O2", "-g", "/tmp/program.cpp", "-o", binary],
                20, "Compilation")
        response["program_stdout"] = checked([
            str(PIN_BIN), "-t", str(PINTOOL_SO), "-o", trace, "-m", mapping,
            "-n", str(cfg.max_ins), "-compact", "1", "--", binary], 25, "Intel Pin")
        if not Path(trace).stat().st_size:
            raise ValueError("Intel Pin produced an empty trace")

    response["truncated"] = "# truncated" in Path(mapping).read_text(errors="replace").splitlines()
    cmd = build_sim_cmd(trace, cfg) + ["--compact", "--offset", str(data.get("offset", 0))]
    sim = json.loads(subprocess.check_output(cmd, timeout=25))
    response.update(map_source_attribution(binary, "program.cpp", mapping, sim))
    response["summary"] = {k: sim[k] for k in ("total_records", "stalls", "caches", "branch")}
    for key in ("l1d_set_misses", "l1d_sets", "visual_events", "playback"):
        response[key] = sim[key]
    return response


if __name__ == "__main__":
    try:
        print(json.dumps(run(json.load(sys.stdin))))
    except subprocess.TimeoutExpired:
        print(json.dumps({"error": "Job exceeded its time limit", "status": 408}))
    except (ValueError, OSError, subprocess.CalledProcessError) as exc:
        print(json.dumps({"error": str(exc), "status": 400}))
