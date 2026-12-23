"""Run from repository root with python3 -m backend.validate."""
import json
from pathlib import Path
import re
import struct
import subprocess as sp
import tempfile

from .cli import analyze, SimConfigModel
from .api.worker import SIM_BIN

LIMIT_PP = 0.5
BENCHMARKS = ("matmul_naive", "matmul_blocked", "linked_list", "bfs", "qsort")


def cachegrind(binary, out):
    sp.run(["valgrind", "--tool=cachegrind", "--cache-sim=yes", "--quiet",
            f"--cachegrind-out-file={out}", binary], check=True)
    fields = {}
    for line in out.read_text(errors="replace").splitlines():
        if line.startswith(("desc:", "events:", "summary:")):
            k, v = line.split(":",1)
            fields.setdefault(k, []).append(v.strip())
    counts = dict(zip(fields["events"][0].split(), map(int,fields["summary"][0].split()), strict=True))
    geometry = {}
    for desc in fields["desc"]:
        match = re.match(r"(D1|I1) cache:\s+(\d+) B, (\d+) B, (\d+)-way",desc)
        if match:
            name, size, block, ways = match.groups()
            if int(block) != 64:
                raise ValueError("Validation requires 64-byte L1 lines")
            prefix = {"I1":"l1i", "D1":"l1d"}[name]
            geometry[prefix+"_size"] = int(size)
            geometry[prefix+"_assoc"] = int(ways)
    if len(geometry) != 4:
        raise ValueError(fields["desc"])
    return counts, geometry, fields["desc"]


def run(tmp):
    trace = b"".join(struct.pack("<QQIHH",4096,a,4,2,0) for a in (0,4,64,0,128,64))
    l1 = json.loads(sp.check_output([SIM_BIN], input=trace))["caches"]["l1d"]
    if (l1["accesses"],l1["hits"],l1["misses"]) != (6,3,3):
        raise RuntimeError(l1)
    rows = {}
    for name in BENCHMARKS:
        print(name, flush=True)
        binary = tmp/name
        src = Path("backend/benchmarks")/(name+".cpp")
        sp.run(["g++","-std=c++17","-O2","-g",src,"-o",binary],check=True)
        standard = analyze(binary,[],SimConfigModel(),source=src.name)
        counts,geometry,desc = cachegrind(binary,tmp/"cg")
        # The host can have a non-power-of-two way count, e.g. 12 ways.
        cfg = SimConfigModel(max_ins=5000000, **geometry)
        whole = analyze(binary,[],cfg,source=src.name,libraries=True,extended=True)
        if standard["truncated"] or whole["truncated"]:
            raise RuntimeError(f"Truncated run for {name}")
        row = {"default":standard["summary"],"reference":counts,"geometry":desc,
               "matched":whole["summary"]}
        for key,refs,misses in (("l1d",counts["Dr"]+counts["Dw"],counts["D1mr"]+counts["D1mw"]),
                                ("l1i",counts["Ir"],counts["I1mr"])):
            obs = whole["summary"]["caches"][key]
            rate = 100*obs["misses"]/obs["accesses"]
            ref = 100*misses/refs
            row[key] = dict(memprof=rate,cachegrind=ref,error_pp=abs(rate-ref))
        print(row["l1d"],row["l1i"],flush=True)
        rows[name] = row
    return rows


def main():
    with tempfile.TemporaryDirectory() as folder:
        rows = run(Path(folder))
    dest = Path("docs")
    dest.mkdir(exist_ok=True)
    meta = dict(tolerance_pp=LIMIT_PP, compiler=sp.getoutput("g++ --version").splitlines()[0],
                valgrind=sp.getoutput("valgrind --version"), results=rows)
    (dest/"validation.json").write_text(json.dumps(meta,indent=2)+"\n")
    report = ["# Cache validation", "", meta["compiler"]+" / "+meta["valgrind"],
              "","Six reads at offsets 0, 4, 64, 0, 128 and 64 produced exactly three hits and three misses.",
              "", "The first column of rates uses the workspace defaults (main executable only). "
              "The other rates include libraries and use the host Cachegrind defaults. "
              "We compare L1 miss rates within 0.5 percentage points. Pin counts split accesses and "
              "read/write operands separately. Address layout and library paths can also differ.",
              "", *next(iter(rows.values()))["geometry"], "",
              "|Program|Default D1 %|Matched D1 %|CG D1 %|Gap pp|Matched I1 %|CG I1 %|Gap pp|Result|",
              "|---|---:|---:|---:|---:|---:|---:|---:|---|"]
    passed = True
    samples = {}
    for name,row in rows.items():
        default=row["default"]
        samples[name] = dict(hit=default["caches"]["l1d"]["hit_rate"],branch=default["branch"]["accuracy"])
        ok=max(row[k]["error_pp"] for k in ("l1i","l1d")) <= LIMIT_PP
        passed &= ok
        cells = [default["caches"]["l1d"]["miss_rate"]]
        for k in ("l1d","l1i"):
            cells.extend(row[k].values())
        report.append("|"+name+"|"+"|".join(f"{x:.3f}" for x in cells)+"|"+("Pass" if ok else "Fail")+"|")
    (dest/"validation.md").write_text("\n".join(report)+"\n")
    if not passed or 100-samples["matmul_blocked"]["hit"] >= (100-samples["matmul_naive"]["hit"])/2:
        raise SystemExit("Validation failed. See docs/validation.md")
    Path("docs/measured.json").write_text(json.dumps(samples,indent=2)+"\n")


if __name__ == "__main__":
    main()
