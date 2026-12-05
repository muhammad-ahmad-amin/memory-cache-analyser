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

## Deployment
- **Backend (Render):** Deploy using `render.yaml` / `backend/Dockerfile`.
- **Frontend (Vercel):** Set Root Directory to `frontend` and environment variable `VITE_API_URL` to your Render backend URL.

## Clean Uninstall (Leave Zero Trace)
```bash
docker compose down --rmi all --volumes
docker builder prune -f
```
Then delete this project folder.
