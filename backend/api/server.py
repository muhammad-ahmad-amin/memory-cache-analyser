import json
import os
import subprocess
import threading
import time
import uuid
from collections import OrderedDict
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import Response
from tempfile import TemporaryDirectory
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, model_validator

BACKEND_DIR = Path(__file__).resolve().parent.parent
local_runner = None
if os.environ.get("MEMPROF_RUNNER") == "bubblewrap":
    from . import local_runner as linux_runner
    local_runner = linux_runner

IMAGE = os.environ.get("MEMPROF_IMAGE", "memprof-local:latest")
BENCHMARKS_DIR = BACKEND_DIR / "benchmarks"

@asynccontextmanager
async def lifespan(app):
    yield
    with lock:
        while TRACE_CACHE:
            remove(TRACE_CACHE.popitem()[0])


app = FastAPI(lifespan=lifespan, title="memprof API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("FRONTEND_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(","),
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# One sandbox per trace. Serialize lifecycle changes with replay to avoid
# evicting a running job. Docker expires even orphaned containers after 15 min.
lock = threading.Lock()
TRACE_CACHE: OrderedDict[str, tuple[float, int]] = OrderedDict()
MAX_CACHED_TRACES = 8
TTL = 900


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


    @model_validator(mode="after")
    def validate_geometry(self):
        for name, value in self.model_dump().items():
            if name in ("l1d_block","dtlb_entries","itlb_entries","bp_size") and value & (value - 1):
                raise ValueError(f"{name} must be a power of two")
        for level, limit in (("l1d", 65536), ("l1i", 131072),
                             ("l2", 2097152), ("l3", 16777216)):
            size = getattr(self, level + "_size")
            ways = getattr(self, level + "_assoc")
            block = self.l1d_block if level == "l1d" else 64
            sets, extra = divmod(size, ways * block)
            if ways > 16 or size > limit or not sets or extra or sets & (sets - 1):
                raise ValueError(f"Invalid {level} geometry")
        if self.l1d_block > 64 or self.bp_size > 65536 or max(self.itlb_entries, self.dtlb_entries) > 1024:
            raise ValueError("Block, predictor or TLB exceeds supported size")
        return self


class AnalyzeRequest(BaseModel):
    code: str = Field(..., min_length=1, max_length=100000)
    config: SimConfigModel = Field(default_factory=SimConfigModel)


class WhatIfRequest(BaseModel):
    trace_id: str = Field(pattern="^[0-9a-f]{32}$")
    offset: int = Field(0, ge=0, le=100000000)
    config: SimConfigModel


@app.get("/api/health")
def health():
    try:
        if local_runner:
            ready = local_runner.ready()
        else:
            docker("image", "inspect", IMAGE, timeout=5)
            ready = True
    except HTTPException:
        ready = False
    return {"status": "ok" if ready else "offline", "simulator_ready": ready, "pin_ready": ready}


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



def docker(*args, data=None, timeout=10):
    try:
        result = subprocess.run(["docker", *args], input=data, capture_output=True,
                                timeout=timeout, check=True)
        return result.stdout
    except subprocess.TimeoutExpired as exc:
        raise HTTPException(408, "Sandbox operation timed out") from exc
    except (OSError, subprocess.CalledProcessError) as exc:
        raise HTTPException(503, "Docker sandbox unavailable or job exceeded resource limits") from exc


def remove(key):
    if local_runner:
        return local_runner.remove(key)
    try:
        docker("rm", "-f", "memprof-" + key)
    except HTTPException:
        # --rm and the container lifetime provide an independent cleanup path.
        pass


def execute(key, req):
    if local_runner:
        raw = local_runner.execute(key, req.model_dump_json().encode())
    else:
        raw = docker("exec", "-i", "memprof-" + key, "python3", "-m", "api.worker",
                 data=req.model_dump_json().encode(), timeout=90)
    try:
        result = json.loads(raw)
    except ValueError as exc:
        raise HTTPException(502, "Invalid sandbox response") from exc
    if "error" in result:
        raise HTTPException(408 if result.get("status") == 408 else 400, result["error"])
    result["trace_id"] = key
    return result


def expire(key):
    with lock:
        if TRACE_CACHE.pop(key, None):
            remove(key)


@app.post("/api/analyze")
def analyze(req: AnalyzeRequest):
    key = uuid.uuid4().hex
    with lock:
        started = time.monotonic()
        try:
            if local_runner:
                local_runner.create(key)
            else:
                docker("run", "--detach", "--rm", "--pull=never", "--name", "memprof-" + key,
                   "--network=none", "--read-only", "--user=10001:10001",
                   "--cap-drop=ALL", "--security-opt=no-new-privileges",
                   "--memory=768m", "--memory-swap=768m", "--cpus=1", "--pids-limit=48",
                   "--ulimit", "fsize=402653184:402653184", "--ulimit", "nofile=256:256",
                   "--tmpfs", "/tmp:rw,exec,nosuid,nodev,size=448m,mode=1777",
                   "--env", "HOME=/tmp", IMAGE, "sleep", str(TTL))
            result = execute(key, req)
        except Exception:
            remove(key)
            raise
        TRACE_CACHE[key] = (started, req.config.max_ins)
        if local_runner:
            timer = threading.Timer(TTL, expire, args=(key,))
            timer.daemon = True
            timer.start()
        while len(TRACE_CACHE) > MAX_CACHED_TRACES:
            remove(TRACE_CACHE.popitem(last=False)[0])
        return result


report_lock = threading.Lock()


@app.post("/api/report")
def download_report(req: WhatIfRequest):
    from importlib import import_module
    reporter = import_module("backend.reporter.report" if __package__ == "backend.api" else "reporter.report")
    result = what_if(req)
    result.update(config=req.config.model_dump(), scope="Main executable", program="program.cpp", record_bytes=16)
    with report_lock, TemporaryDirectory() as td:
        path = Path(td) / "memprof.html"
        reporter.export(result, [path])
        return Response(path.read_bytes(), media_type="text/html", headers={
            "Content-Disposition": "attachment; filename=memprof.html",
            "Cache-Control": "no-store",
        })


@app.post("/api/what-if")
def what_if(req: WhatIfRequest):
    with lock:
        key = req.trace_id
        entry = TRACE_CACHE.get(key)
        if not entry or time.monotonic() - entry[0] >= TTL:
            if TRACE_CACHE.pop(key, None):
                remove(key)
            raise HTTPException(404, "Trace expired. Run analysis again.")
        if req.config.max_ins != entry[1]:
            raise HTTPException(400, "Changing the instruction limit requires a fresh capture.")
        try:
            return execute(key, req)
        except HTTPException as exc:
            if exc.status_code != 400:
                TRACE_CACHE.pop(key, None)
                remove(key)
            raise
