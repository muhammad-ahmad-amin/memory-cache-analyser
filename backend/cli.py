"""Launch trusted Linux binaries and report simulator results."""
import argparse
import json
import os
from pathlib import Path
import subprocess
import tempfile

from .api.server import SimConfigModel
from .api.worker import PIN_BIN, PINTOOL_SO, build_sim_cmd
from .reporter.mapper import map_source_attribution


def analyze(binary, args, config, *, source=None, libraries=False, extended=False, all_control=False):
    binary = Path(binary).resolve(strict=True)
    if not binary.is_file() or not os.access(binary, os.X_OK):
        raise ValueError(f"Expected an executable file: {binary}")
    with tempfile.TemporaryDirectory(prefix="memprof-") as td:
        trace, mapping = Path(td)/"run.trace", Path(td)/"run.map"
        subprocess.run([PIN_BIN, "-t", PINTOOL_SO, "-o", trace, "-m", mapping,
                        "-n", str(config.max_ins), "-compact", str(int(not extended)),
                        "-all_images", str(int(libraries)), "-all_control", str(int(all_control)),
                        "--", binary, *args], check=True)
        if not trace.stat().st_size:
            raise ValueError("Empty trace")
        cmd = build_sim_cmd(str(trace), config)
        if not extended:
            cmd.append("--compact")
        sim = json.loads(subprocess.check_output(cmd))
        mapped = map_source_attribution(str(binary), source, str(mapping), sim)
        return dict(program=binary.name, config=config.model_dump(),
                    scope="All images" if libraries else "Main executable",
                    truncated="# truncated" in mapping.read_text(errors="replace").splitlines(),
                    record_bytes=24 if extended else 16,
                    transfers=sim["unconditional_transfers"] if all_control else None,
                    summary={k: sim[k] for k in ("total_records", "stalls", "caches", "branch")},
                    l1d_set_misses=sim["l1d_set_misses"], **mapped)


def main():
    import sys
    parser = argparse.ArgumentParser(prog="memprof", allow_abbrev=False,
        description="Profile a trusted Linux executable. Separate target flags with --.")
    parser.add_argument("program", type=Path)
    parser.add_argument("arguments", nargs="*")
    parser.add_argument("--source", help="Restrict line attribution to this source basename")
    parser.add_argument("--compare", type=Path, action="append", default=[],
                        help="Run another trusted binary with the same arguments and rank by stall savings")
    parser.add_argument("--libraries", action="store_true", help="Include library events in totals")
    parser.add_argument("--all-control", action="store_true", help="Count unconditional jumps, calls and returns separately")
    parser.add_argument("--extended", action="store_true", help="Use 24-byte records with thread IDs")
    parser.add_argument("-o", "--output", type=Path, help="Report path (.html, .md or .json)")
    for key, value in SimConfigModel().model_dump().items():
        parser.add_argument("--" + key.replace("_","-"), type=type(value), default=value)
    argv = sys.argv[1:]
    split = argv.index("--") if "--" in argv else len(argv)
    opts = parser.parse_intermixed_args(argv[:split])
    try:
        config = SimConfigModel(**{k: getattr(opts,k) for k in SimConfigModel.model_fields})
        paths = [opts.output] if opts.output else [Path("report."+ext) for ext in ("html","md","json")]
        for path in paths:
            targets = [opts.program, *opts.compare]
            if path.suffix not in (".html",".md",".json") or any(
                path.resolve() == target.resolve() for target in targets
            ):
                parser.error("Choose a separate .html, .md or .json report path")
        result = analyze(opts.program, opts.arguments + argv[split+1:], config,
                         source=Path(opts.source).name if opts.source else None,
                         libraries=opts.libraries, extended=opts.extended, all_control=opts.all_control)
        if opts.compare:
            if result["truncated"]:
                raise ValueError("Baseline truncated. Increase --max-ins before comparing.")
            baseline = sum(result["summary"]["stalls"].values())
            variants = []
            for candidate in opts.compare:
                other = analyze(candidate, opts.arguments + argv[split+1:], config,
                                libraries=opts.libraries, extended=opts.extended, all_control=opts.all_control)
                if other["truncated"]:
                    raise ValueError(f"{candidate} truncated. Increase --max-ins before comparing.")
                summary = other["summary"]
                stalls = sum(summary["stalls"].values())
                variants.append(dict(program=str(candidate), stalls=stalls, saved=baseline-stalls,
                                     miss_rate=summary["caches"]["l1d"]["miss_rate"]))
            result["comparisons"] = sorted(variants, key=lambda v: -v["saved"])
        from .reporter.report import export
        export(result, paths)
        if result["truncated"]:
            print("Instruction cap reached. Report covers a prefix only.", file=sys.stderr)
        print("Wrote", ", ".join(map(str, paths)))
    except (OSError, ValueError, subprocess.SubprocessError, ImportError) as exc:
        parser.exit(1, f"memprof: {exc}\n")
