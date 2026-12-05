import json
import os
import subprocess
import sys
import tempfile
import uuid
from collections import OrderedDict
from pathlib import Path
from typing import Any, Dict, Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR / "reporter"))
from mapper import map_source_attribution  # noqa: E402

SIM_BIN = BACKEND_DIR / "simulator" / "memprof_sim"
PIN_ROOT = Path(os.environ.get("PIN_ROOT", "/opt/pin"))
PIN_BIN = PIN_ROOT / "pin"
PINTOOL_SO = BACKEND_DIR / "pintool" / "obj-intel64" / "memprof_pin.so"
BENCHMARKS_DIR = BACKEND_DIR / "benchmarks"

app = FastAPI(title="memprof API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Keep last 8 traces in temp storage for instant What-If re-simulation
TRACE_CACHE: "OrderedDict[str, Dict[str, Any]]" = OrderedDict()
MAX_CACHED_TRACES = 8


class SimConfigModel(BaseModel):
    l1d_size: int = Field(32768, ge=256)
    l1d_assoc: int = Field(8, ge=1)
    l1d_block: int = Field(64, ge=16)
    l1i_size: int = Field(32768, ge=256)
    l1i_assoc: int = Field(8, ge=1)
    l2_size: int = Field(262144, ge=1024)
    l2_assoc: int = Field(8, ge=1)
    l3_size: int = Field(2097152, ge=4096)
    l3_assoc: int = Field(16, ge=1)
    policy: str = Field("lru", pattern="^(lru|fifo)$")
    dtlb_entries: int = Field(64, ge=4)
    itlb_entries: int = Field(64, ge=4)
    bp: str = Field("gshare", pattern="^(gshare|bimodal)$")
    bp_size: int = Field(4096, ge=16)
    max_ins: int = Field(1500000, ge=1000, le=5000000)


class AnalyzeRequest(BaseModel):
    code: str = Field(..., min_length=1, max_length=100000)
    config: SimConfigModel = Field(default_factory=SimConfigModel)


class WhatIfRequest(BaseModel):
    trace_id: str
    config: SimConfigModel


def build_sim_cmd(trace_path: str, cfg: SimConfigModel) -> list[str]:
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


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "simulator_ready": SIM_BIN.exists(),
        "pin_ready": PIN_BIN.exists() and PINTOOL_SO.exists(),
    }


@app.get("/api/benchmarks")
def get_benchmarks():
    items = []
    descriptions = {
        "matmul_naive": "Naive Matrix Multiply (strided column access, high L1D misses)",
        "matmul_blocked": "Blocked/Tiled Matrix Multiply (cache-friendly L1D reuse)",
        "linked_list": "Randomized Linked List (pointer chasing, high DTLB/L1D misses)",
        "bfs": "Breadth-First Search (irregular graph traversal)",
        "qsort": "Quicksort (data-dependent branch mispredictions)",
    }
    for name, desc in descriptions.items():
        path = BENCHMARKS_DIR / f"{name}.cpp"
        if path.exists():
            items.append({
                "id": name,
                "name": name.replace("_", " ").title(),
                "description": desc,
                "code": path.read_text(encoding="utf-8"),
            })
    return {"benchmarks": items}


@app.post("/api/analyze")
def analyze(req: AnalyzeRequest):
    if not SIM_BIN.exists():
        raise HTTPException(status_code=500, detail="C++ simulator binary not built")
    if not (PIN_BIN.exists() and PINTOOL_SO.exists()):
        raise HTTPException(
            status_code=500,
            detail="Intel Pin / Pintool not found in container",
        )

    tmpdir = tempfile.mkdtemp(prefix="memprof_")
    src_path = os.path.join(tmpdir, "program.cpp")
    bin_path = os.path.join(tmpdir, "program")
    trace_path = os.path.join(tmpdir, "memprof.trace")
    map_path = os.path.join(tmpdir, "memprof.map")

    with open(src_path, "w", encoding="utf-8") as f:
        f.write(req.code)

    # 1. Compile C++ with DWARF debug info (-g)
    comp = subprocess.run(
        ["g++", "-std=c++17", "-O2", "-g", src_path, "-o", bin_path],
        capture_output=True,
        text=True,
        timeout=20,
    )
    if comp.returncode != 0:
        raise HTTPException(status_code=400, detail=f"Compilation failed:\n{comp.stderr}")

    # 2. Instrument & run under Intel Pin
    pin_cmd = [
        str(PIN_BIN),
        "-t", str(PINTOOL_SO),
        "-o", trace_path,
        "-m", map_path,
        "-n", str(req.config.max_ins),
        "--", bin_path,
    ]
    try:
        pin_run = subprocess.run(
            pin_cmd,
            capture_output=True,
            text=True,
            timeout=25,
        )
    except subprocess.TimeoutExpired:
        raise HTTPException(status_code=408, detail="Program execution timed out under Pin")

    if not os.path.exists(trace_path) or os.path.getsize(trace_path) == 0:
        raise HTTPException(
            status_code=500,
            detail=f"Pin failed to produce trace (rc={pin_run.returncode}): {pin_run.stderr}",
        )

    # 3. Run C++17 Simulator
    sim_run = subprocess.run(
        build_sim_cmd(trace_path, req.config),
        capture_output=True,
        text=True,
        timeout=25,
    )
    if sim_run.returncode != 0:
        raise HTTPException(status_code=500, detail=f"Simulator error: {sim_run.stderr}")

    sim_data = json.loads(sim_run.stdout)

    # 4. ELF/DWARF source attribution
    attribution = map_source_attribution(bin_path, "program.cpp", map_path, sim_data)

    trace_id = str(uuid.uuid4())[:8]
    TRACE_CACHE[trace_id] = {
        "tmpdir": tmpdir,
        "bin_path": bin_path,
        "trace_path": trace_path,
        "map_path": map_path,
    }
    if len(TRACE_CACHE) > MAX_CACHED_TRACES:
        TRACE_CACHE.popitem(last=False)

    return {
        "trace_id": trace_id,
        "program_stdout": pin_run.stdout[:2000],
        "summary": {
            "total_records": sim_data["total_records"],
            "stalls": sim_data["stalls"],
            "caches": sim_data["caches"],
            "branch": sim_data["branch"],
        },
        "l1d_set_misses": sim_data["l1d_set_misses"],
        "l1d_sets": sim_data["l1d_sets"],
        "visual_events": sim_data["visual_events"],
        "line_stats": attribution["line_stats"],
        "hotspots": attribution["hotspots"],
    }


@app.post("/api/what-if")
def what_if(req: WhatIfRequest):
    entry = TRACE_CACHE.get(req.trace_id)
    if not entry or not os.path.exists(entry["trace_path"]):
        raise HTTPException(status_code=404, detail="Trace expired; please re-run analysis")

    sim_run = subprocess.run(
        build_sim_cmd(entry["trace_path"], req.config),
        capture_output=True,
        text=True,
        timeout=25,
    )
    if sim_run.returncode != 0:
        raise HTTPException(status_code=500, detail=f"Simulator error: {sim_run.stderr}")

    sim_data = json.loads(sim_run.stdout)
    attribution = map_source_attribution(
        entry["bin_path"], "program.cpp", entry["map_path"], sim_data
    )

    return {
        "trace_id": req.trace_id,
        "summary": {
            "total_records": sim_data["total_records"],
            "stalls": sim_data["stalls"],
            "caches": sim_data["caches"],
            "branch": sim_data["branch"],
        },
        "l1d_set_misses": sim_data["l1d_set_misses"],
        "l1d_sets": sim_data["l1d_sets"],
        "visual_events": sim_data["visual_events"],
        "line_stats": attribution["line_stats"],
        "hotspots": attribution["hotspots"],
    }
