# memprof — Visual Cache, TLB & Branch Performance Analyzer

A lightweight Mini-Cachegrind that instruments C/C++ binaries using **Intel Pin**, replays traces through a configurable **C++17 Cache/TLB/Branch-Predictor Simulator**, maps misses to **exact source lines** via ELF/DWARF, and visualizes everything in an interactive **React** dashboard.

## Project Structure
- `backend/simulator/` — C++17 cache (L1I, L1D, L2, L3), ITLB/DTLB, and Bimodal/Gshare branch predictor + unit tests
- `backend/pintool/` — Intel Pin 3.x instrumentation with compact 16-byte and extended 24-byte streams
- `backend/reporter/` — elfutils, addr2line, ranked attribution, optimization suggestions and Matplotlib reports
- `backend/api/` — FastAPI server (`/api/analyze`, `/api/what-if`, `/api/benchmarks`)
- `backend/benchmarks/` — `matmul_naive`, `matmul_blocked`, `linked_list`, `bfs`, `qsort`
- `frontend/` — React + Vite visual dashboard (Vercel-ready)

## Local Testing (No C++ Compiler Needed on Host)
1. **Start Backend (Docker):**
   ```bash
   docker compose up --build
   ```
   *(Builds the C++17 simulator, runs unit tests, compiles the Pintool, and starts FastAPI on `http://localhost:8000`.)*

   If the Intel download is unavailable and you have already extracted the Linux
   Pin 3.30 SDK, use BuildKit with the directory that contains the pin executable.

   ```bash
   docker build --build-context pinsdk="$PIN_ROOT" -t memprof-local:latest backend
   docker compose up --no-build
   ```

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
node --test frontend/tests/*.test.js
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

## Profile a compiled executable on Linux x86-64

Use Ubuntu or WSL with Python 3.10+, a virtual environment, gcc/g++, make,
binutils, libdw-dev, libelf-dev, Valgrind and Intel Pin 3.30. Set PIN_ROOT
to your extracted Pin directory. Run from the repository root. Rebuild both
native components when changing the trace format. The CLI runs the supplied
executable as your current user. Only profile trusted programs.

```bash
python3 -m pip install -r backend/api/requirements.txt
export PIN_ROOT=/opt/pin
make -C backend/simulator all test
make -C backend/pintool obj-intel64/memprof_pin.so PIN_ROOT="$PIN_ROOT"
g++ -std=c++17 -O2 backend/reporter/resolve.cpp -ldw -lelf -o backend/reporter/memprof_resolve
chmod +x memprof
export PATH="$PWD:$PATH"
g++ -std=c++17 -O2 -g backend/benchmarks/matmul_naive.cpp -o /tmp/matrix
memprof /tmp/matrix --source matmul_naive.cpp
memprof /tmp/matrix --policy fifo --l1d-size 32768 -o fifo.html
g++ -std=c++17 -O2 -g backend/benchmarks/matmul_blocked.cpp -o /tmp/blocked
memprof /tmp/matrix --compare /tmp/blocked -o comparison.html
memprof --help
```

Use `memprof ./program arg1 arg2` for positional arguments or
`memprof ./program -- -v arg1` to pass flags. Default outputs are report.html,
report.md, report_charts/ and report.json in the current directory. Supply
`-o` to choose a single output. Existing report files are replaced.
Repeat --compare to rank variants by estimated stall savings. The CLI passes
the same arguments to each binary and rejects truncated comparisons. Verify
equivalent program results independently. See [a measured comparison](docs/example/comparison.html).
Use -g for line mappings. Without --source the CLI groups lines by file and
line number. Optimized inline code can map to header files. The browser
offers the self-contained HTML report from a retained trace through /api/report.

The default scope is instructions in the main executable. Use --libraries
for whole-process totals. Add --all-control to capture unconditional jumps,
calls and returns separately. Only executable addresses contribute source rows.
Pin captures memory operand reads and writes plus conditional branches with
fall-through. The predictor models direction, not indirect targets or returns.
The 16-byte little-endian format packs IP and address into the low 48 bits of
two words and size and flags into their high 16 bits. Out-of-range fields
fail explicitly. Use --extended for full addresses, 32-bit sizes and thread
IDs. The low-level simulator expects --compact for compact files and reads
extended files by default. Shared simulated hardware models the merged stream.

## Reproduce validation and demonstrate the project

```bash
python3 -m backend.validate
python3 -m unittest discover -s backend/tests -v
MEMPROF_RUNNER=bubblewrap MEMPROF_TEST_CLI=1 python3 -m unittest backend.tests.test_delivery -v
```

The last command needs Bubblewrap and prlimit. The validator builds five
programs, checks a synthetic trace, measures the default main-image run, and
repeats with libraries and the host Cachegrind L1 geometry. It requires
64-byte cache lines. It fails on truncation, an L1 rate gap above 0.5 percentage
points or a blocked miss rate at least half the naive rate. It updates the
[validation table](docs/validation.md), [counts](docs/validation.json) and
the reference rates in docs/measured.json. Raw counts can differ because the tools count
split operands and read-modify-write instructions differently. The test does
not validate lower levels, TLBs, prediction or wall time against Cachegrind.

Open [the project walkthrough](docs/project.html) locally. Choose Present and
use the arrow keys to move through the eight sections. Escape returns to
the report. The [final report](docs/final-report.pdf) and [slides](docs/slides.pdf)
are snapshots of the documented run. Open the [example HTML report](docs/example/report.html)
for a standalone demonstration. To demonstrate live, start the API and frontend,
run naive matrix multiplication, expand Full run statistics and inspect Top source lines, change the policy
and select What-If. Restore LRU before comparing blocked multiplication.
