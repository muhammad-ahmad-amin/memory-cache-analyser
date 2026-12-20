import json
import os
import struct
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from backend.api import server
from backend.reporter import mapper


class Pipeline(unittest.TestCase):
    def test_real_cli(self):
        with tempfile.TemporaryDirectory() as tmp:
            exe = Path(tmp) / "sim.exe"
            src = server.BACKEND_DIR / "simulator"
            subprocess.run(["g++", "-std=c++17", "-Wall", "-Wextra", "-o", exe,
                            "cache.cpp", "branch_predictor.cpp", "simulator.cpp", "main.cpp"],
                           cwd=src, check=True)
            trace = Path(tmp) / "trace"

            def rec(flags, address=0x1fc0, size=4):
                return struct.pack("<QQIHH", 4096, address, size, flags, 0)

            trace.write_bytes(rec(4) + rec(2) * 510 + rec(8) + rec(8) +
                              rec(2 | 32, 4092, 8))
            def page(offset):
                return json.loads(subprocess.check_output([
                    exe, "--trace", trace, "--offset", str(offset),
                    "--l1d-assoc", "1", "--bp", "bimodal"]))

            first, second = page(0), page(512)
            self.assertEqual(first["playback"]["count"], 515)
            self.assertEqual(first["playback"]["next_branch"], 512)
            self.assertEqual(first["playback"]["next_miss"], 513)
            self.assertEqual(first["visual_events"][2]["hazard"], "NONE")
            self.assertEqual(second["playback"]["previous_branch"], 511)
            self.assertEqual(len(second["l1d_sets"]), 512)
            self.assertEqual(second["l1d_sets"][127][0]["d"], 1)
            self.assertEqual(second["playback"]["misses"][127], 1)
            branch, low, high = second["visual_events"]
            self.assertEqual((branch["before"], branch["after"]), (2, 3))
            self.assertTrue(low["dependency"])
            self.assertEqual(high["addr"], "0x1000")
            self.assertEqual(first["caches"], second["caches"])

    @patch.object(mapper.subprocess, "run")
    def test_inline_frames(self, run):
        run.return_value.stdout = (
            "0x0010\nheader\nvector:5\ncaller\n/tmp/program.cpp:9\n"
            "0x0020\nnext\n/tmp/program.cpp:20 (discriminator 2)\n")
        got = mapper.resolve_ips_with_addr2line("exe", ["0x110", "0x120"], 256)
        self.assertEqual(got["0x110"][2], 9)
        self.assertEqual(got["0x120"][2], 20)

    def test_invalid_geometry(self):
        for params in ({"bp_size": 17}, {"l1d_size": 256, "l1d_assoc": 16},
                       {"l2_size": 2**40}):
            with self.assertRaises(ValueError):
                server.SimConfigModel(**params)

    @patch.object(server, "docker")
    def test_job_lifecycle(self, docker):
        self.addCleanup(server.TRACE_CACHE.clear)
        req = server.AnalyzeRequest(code="int main(){}")
        docker.return_value = b"{}"
        with patch.object(server, "MAX_CACHED_TRACES", 1):
            key = server.analyze(req)["trace_id"]
            args = docker.call_args_list[0].args
            for flag in ("--network=none", "--read-only", "--cap-drop=ALL", "--user=10001:10001"):
                self.assertIn(flag, args)
            self.assertNotIn("--privileged", args)
            server.what_if(server.WhatIfRequest(trace_id=key, config=req.config, offset=512))
            self.assertEqual(json.loads(docker.call_args.kwargs["data"])["offset"], 512)
            server.analyze(req)
            docker.assert_called_with("rm", "-f", "memprof-" + key)
            self.assertNotIn(key, server.TRACE_CACHE)
            docker.return_value = b'{"error":"compile failed"}'
            with self.assertRaises(server.HTTPException):
                server.analyze(req)
            self.assertEqual(docker.call_args.args[:2], ("rm", "-f"))

    @patch.object(server, "docker", side_effect=server.HTTPException(503))
    def test_no_unsafe_fallback(self, docker):
        with self.assertRaises(server.HTTPException) as error:
            server.analyze(server.AnalyzeRequest(code="int main(){}"))
        self.assertEqual(error.exception.status_code, 503)
        self.assertEqual([c.args[0] for c in docker.call_args_list], ["run", "rm"])

    @unittest.skipUnless(os.getenv("MEMPROF_LIVE") == "1", "Requires local job image")
    def test_pin(self):
        req = server.AnalyzeRequest(code="int main(){volatile int n=0; for(int i=0;i<2000;i++) n+=i;}")
        result = server.analyze(req)
        key = result["trace_id"]
        try:
            self.assertIn("1", result["line_stats"])
            replay = server.what_if(server.WhatIfRequest(trace_id=key, config=req.config, offset=512))
            self.assertTrue(replay["visual_events"])
            self.assertEqual(replay["summary"], result["summary"])
        finally:
            server.TRACE_CACHE.pop(key, None)
            server.remove(key)
