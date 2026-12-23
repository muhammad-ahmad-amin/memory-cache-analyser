import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from backend.api import server


class Delivery(unittest.TestCase):
    def test_hardware_geometry(self):
        server.SimConfigModel(l1d_size=49152, l1d_assoc=12)
        with self.assertRaises(ValueError):
            server.SimConfigModel(l1d_size=49151, l1d_assoc=12)

    @unittest.skipUnless(os.environ.get("MEMPROF_RUNNER") == "bubblewrap", "Linux local runner")
    def test_capture_replay_report(self):
        result = server.analyze(server.AnalyzeRequest(code="int main(){volatile int x=3;return x-3;}"))
        key = result["trace_id"]
        try:
            self.assertIn("1",result["line_stats"])
            replay = server.WhatIfRequest(trace_id=key,config=server.SimConfigModel(policy="fifo"))
            html = server.download_report(replay).body
            self.assertIn(b"fifo",html)
            self.assertEqual(html.count(b"data:image/png;base64,"),3)
            self.assertIn(b"program.cpp:1",html)
        finally:
            server.expire(key)

    @unittest.skipUnless(os.environ.get("MEMPROF_TEST_CLI"), "Requires Pin and Matplotlib")
    def test_binary_and_arguments(self):
        with tempfile.TemporaryDirectory() as td:
            tmp=Path(td)
            (tmp/"arg.c").write_text("int main(int n,char** v){volatile int a=n;return a!=2 || v[1][0]!='-';}")
            subprocess.run(["gcc","-g","arg.c","-o","arg"],cwd=tmp,check=True)
            cmd=["python3",server.BACKEND_DIR.parent/"memprof","./arg"]
            subprocess.run(cmd+["--","-flag"],cwd=tmp,check=True)
            obj=json.loads((tmp/"report.json").read_text())
            self.assertEqual(obj["record_bytes"],16)
            self.assertTrue(obj["line_stats"])
            self.assertIn("report_charts/chart-3.png",(tmp/"report.md").read_text())
            self.assertIn("data:image/png",(tmp/"report.html").read_text())
            subprocess.run(cmd+["--extended","-o","extended.json","--","-flag"],cwd=tmp,check=True)
            alt=json.loads((tmp/"extended.json").read_text())
            self.assertEqual(alt["record_bytes"],24)
            self.assertEqual(obj["summary"]["total_records"],alt["summary"]["total_records"])
            subprocess.run(cmd+["--all-control","--compare","./arg","-o","pair.json","--","-flag"],
                           cwd=tmp,check=True)
            pair=json.loads((tmp/"pair.json").read_text())
            self.assertGreater(pair["transfers"],0)
            self.assertEqual(pair["summary"]["branch"],obj["summary"]["branch"])
            self.assertEqual(len(pair["comparisons"]),1)
            self.assertEqual(pair["comparisons"][0]["program"],"arg")

    @unittest.skipUnless(os.environ.get("MEMPROF_TEST_CLI"), "Requires Pin")
    def test_limit_and_incomplete_records(self):
        with tempfile.TemporaryDirectory() as td:
            tmp=Path(td)
            (tmp/"loop.c").write_text("int main(){for(volatile int i=0;i<10000;++i){}return 0;}")
            subprocess.run(["gcc","-g","loop.c","-o","loop"],cwd=tmp,check=True)
            cmd=["python3",server.BACKEND_DIR.parent/"memprof","./loop",
                 "--max-ins","1000","-o","limited.json"]
            subprocess.run(cmd,cwd=tmp,check=True)
            self.assertTrue(json.loads((tmp/"limited.json").read_text())["truncated"])
            result=subprocess.run(cmd+["--compare","./loop"],cwd=tmp,capture_output=True)
            self.assertNotEqual(result.returncode,0)
            self.assertIn(b"Baseline truncated",result.stderr)
            for mode in ([],["--compact"]):
                proc=subprocess.run([server.BACKEND_DIR/"simulator/memprof_sim",*mode],
                                    input=b"partial",capture_output=True)
                self.assertNotEqual(proc.returncode,0)
                self.assertIn(b"Incomplete trace",proc.stderr)
