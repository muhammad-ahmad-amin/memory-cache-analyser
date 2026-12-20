# memprof — Visual Cache, TLB & Branch Performance Analyzer

A lightweight Mini-Cachegrind that instruments C/C++ binaries using **Intel Pin**, replays traces through a configurable **C++17 Cache/TLB/Branch-Predictor Simulator**, maps misses to **exact source lines** via ELF/DWARF, and visualizes everything in an interactive **React** dashboard.

## Project Structure
- `backend/simulator/` — C++17 cache (L1I, L1D, L2, L3), ITLB/DTLB, and Bimodal/Gshare branch predictor + unit tests
- `backend/pintool/` — Intel Pin 3.x Pintool emitting 24-byte `TraceRecord` streams
- `backend/reporter/` — `addr2line`/DWARF source attribution & optimization hint engine
- `backend/api/` — FastAPI server (`/api/analyze`, `/api/what-if`, `/api/benchmarks`)
- `backend/benchmarks/` — `matmul_naive`, `matmul_blocked`, `linked_list`, `bfs`, `qsort`
- `frontend/` — React + Vite visual dashboard (Vercel-ready)

## Local Testing (No C++ Compiler Needed on Host)
1. **Start Backend (Docker):**
   ```bash
   docker compose up --build
   ```
   *(Builds the C++17 simulator, runs unit tests, compiles the Pintool, and starts FastAPI on `http://localhost:8000`.)*

2. **Start Frontend:**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

## Running analyses safely

The local Compose controller listens on 127.0.0.1:8000. It needs a trusted Linux Docker
daemon and mounts its socket, which gives the controller administrative control of that
daemon. Use a dedicated disposable Docker environment. Keep this API private. The
single-container Render configuration cannot launch isolated jobs and will report offline
without a Docker worker host. Do not expose the socket to public clients.

Each analysis runs as a non-root user in a separate, networkless container with a
read-only root, resource limits and temporary storage. The controller keeps at most
eight completed traces for What-If and playback. Jobs expire 15 minutes after launch.
Editing the source or changing the capture limit requires a new analysis.
Set FRONTEND_ORIGINS to the comma-separated list of trusted frontend origins.

## Reading a trace

The simulator returns 512 events per page. What-If accepts a zero-based offset and
replays the trace to reconstruct that page. The cache grid shows state after the
selected event. Summary metrics cover the whole capture. Cross-line accesses produce
multiple events. Branch navigation shows the actual before and after counter values.
Forwarding highlights indicate possible dependencies between adjacent traced
general-purpose register accesses. Timing and pipeline diagrams are educational models.

## Checks

Run these commands from the repository root with the API dependencies, Node.js and
a C++17 compiler installed.

```sh
python -m unittest discover -s backend/tests -v
node --test frontend/tests/playback.test.js
npm --prefix frontend run build
```

Set MEMPROF_LIVE=1 after building the local Compose image to include the Docker and
Intel Pin integration test. The image build also runs the simulator unit tests.

## Local Linux preview

For a trusted local development session on Linux with Bubblewrap, prlimit,
a working user namespace, g++, binutils and Intel Pin, build the simulator
and Pintool first. With the API dependencies installed, run from backend/

```sh
make -C simulator all test
make -C pintool obj-intel64/memprof_pin.so PIN_ROOT="$PIN_ROOT"
MEMPROF_RUNNER=bubblewrap python3 -m uvicorn api.server:app --host 127.0.0.1 --port 8000
```

This optional mode starts a new network-isolated namespace for each job and
mounts only the job directory for persistent writes. It relies on host resources
and lacks Docker's memory quota. Use only with trusted local examples. Docker
remains the default. Playback starts after capture and uses slowed-down,
illustrative timing. Cycle counts come from the simulator.
