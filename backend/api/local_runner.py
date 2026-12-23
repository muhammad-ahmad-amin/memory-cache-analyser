"""Opt-in, local Linux preview. Only the trace directory is writable across runs."""
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

from fastapi import HTTPException

ROOT = Path(__file__).resolve().parents[1]
PIN = Path(os.getenv("PIN_ROOT", "/opt/pin")).resolve()
jobs = {}


def ready():
    return bool(shutil.which("bwrap") and shutil.which("prlimit") and
                (PIN / "pin").is_file() and (ROOT / "simulator/memprof_sim").is_file()
                and (ROOT / "pintool/obj-intel64/memprof_pin.so").is_file())


def create(key):
    jobs[key] = tempfile.TemporaryDirectory(prefix="memprof-")


def remove(key):
    job = jobs.pop(key, None)
    if job:
        job.cleanup()


def execute(key, data):
    args = [
        "prlimit", "--cpu=80", "--nproc=128", "--nofile=256", "--fsize=402653184",
        "--core=0", "--", "bwrap", "--unshare-all", "--die-with-parent", "--new-session",
        "--cap-drop", "ALL", "--clearenv", "--setenv", "PATH", "/usr/bin:/bin",
        "--setenv", "HOME", "/tmp", "--setenv", "LANG", "C.UTF-8",
        "--ro-bind", "/usr", "/usr", "--symlink", "usr/bin", "/bin",
        "--symlink", "usr/lib", "/lib", "--symlink", "usr/lib64", "/lib64",
        "--dev", "/dev", "--proc", "/proc", "--ro-bind", str(PIN), "/opt/pin",
        "--bind", jobs[key].name, "/tmp",
    ]
    for artifact in ("api/worker.py", "reporter/mapper.py", "simulator/memprof_sim",
                     "pintool/obj-intel64/memprof_pin.so"):
        args.extend(["--ro-bind", str(ROOT / artifact), "/app/" + artifact])
    resolver = ROOT / "reporter/memprof_resolve"
    if resolver.is_file():
        args.extend(["--ro-bind", str(resolver), "/app/reporter/memprof_resolve"])
    args.extend(["--chdir", "/app", "python3", "-B", "-m", "api.worker"])
    try:
        return subprocess.run(args, input=data, stdout=subprocess.PIPE,
                              check=True, timeout=90).stdout
    except subprocess.TimeoutExpired as exc:
        raise HTTPException(408, "Local job timed out") from exc
    except (OSError, subprocess.CalledProcessError) as exc:
        raise HTTPException(503, "Local sandbox failed") from exc
