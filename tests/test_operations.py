import datetime as dt
import json
import tempfile
import threading
import time
import unittest
from types import SimpleNamespace
from unittest.mock import patch

from nara import history, operations as ops, portable
from nara.store import Store
from tests import test_api
from tests.helpers import example_state


class OperationsTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.store = Store(temp.name)
        self.runtime = SimpleNamespace(running=False, active=example_state(),
                                       lock=threading.RLock(), shutdown=threading.Event())

    def test_timezone_and_weekly_catchup(self):
        now = dt.datetime(2026, 1, 5, tzinfo=dt.timezone.utc).timestamp()
        policy = dict(ops.DEFAULT, schedule="weekly")
        self.assertEqual(ops.slot(policy, now, "UTC"), "2025-12-29")
        self.assertEqual(ops.slot(policy, now, "Asia/Tehran"), "2026-01-05")
        self.assertEqual(ops.slot(dict(policy, schedule="daily"), now, "UTC"), "2026-01-04")
        self.assertEqual(ops.slot(ops.DEFAULT, now, "UTC"), "")

    def test_history_redacts_and_can_be_disabled(self):
        state = self.runtime.active
        self.store.commit_configuration(state, save=True)
        state["clients"][0].update(token="private-value", quota_bytes=99999, note="private-note")
        self.store.commit_configuration(state, save=True)
        rows = history.page(self.store, 30)["changes"]
        self.assertIn("token", json.dumps(rows))
        self.assertNotIn("private-", json.dumps(rows))
        self.assertNotIn("private-", json.dumps(history.details({}, {"config":{"private-key":1}})))
        self.assertEqual(history.details({"enabled":True},{"enabled":False}),
                         [{"field":"enabled","before":True,"after":False}])
        ops.save(self.store, dict(ops.DEFAULT, days=0))
        state["clients"][0]["note"] = "new"
        self.store.commit_configuration(state, save=True)
        self.assertFalse(history.page(self.store, 30)["changes"])

    def test_separate_rotation_and_failed_remote(self):
        manual = portable.snapshot(self.store)
        policy = dict(ops.DEFAULT, keep=1)
        ops.backup(self.store, self.runtime, policy)
        folder = ops.files(self.store)[0].parent
        unrelated = folder / "nara-other.json"
        unrelated.touch()
        with patch.object(ops, "remote_type", return_value="sftp"), \
             patch.object(ops.subprocess, "run", side_effect=OSError) as run, \
             patch.object(ops.notifications, "emit") as emit:
            result = ops.backup(self.store, self.runtime, dict(policy, remote=True), "2026-01-01")
            self.assertEqual(run.call_args.args[0][-1], "nara:"+result["name"])
            self.assertEqual(emit.call_args.args[1], "backup_failed")
        self.assertTrue(result["local"] and not result["remote"])
        self.assertEqual(self.store.get("backup_slot"), "2026-01-01")
        self.assertTrue(unrelated.exists())
        self.assertTrue((folder.parent/manual["filename"]).exists())
        self.assertEqual([p.name for p in ops.files(self.store)], [result["name"]])
        self.assertEqual(ops.files(self.store)[0].stat().st_mode & 0o777, 0o600)

    def test_worker_catches_up_once_when_restarted(self):
        ops.save(self.store, dict(ops.DEFAULT, schedule="daily"))
        self.store.set("backup_slot", "2000-01-01")
        for _ in range(2):
            with patch.object(self.runtime.shutdown, "wait", side_effect=[False, True]):
                ops.worker(self.store, self.runtime, "backup")
        self.assertEqual(len(ops.files(self.store)), 1)
        self.assertGreater(self.store.get("backup_slot"), "2000-01-01")

    def test_threshold_and_recovery(self):
        self.runtime.running = True
        with self.assertRaises(ValueError):
            ops.save(self.store, dict(ops.DEFAULT, monitor=True, targets=["unknown"]))
        ops.save(self.store, dict(ops.DEFAULT, monitor=True, targets=["direct"], threshold=2))
        policy = ops.settings(self.store)
        with patch.object(ops.probes, "check", side_effect=[{}, {}, {}, {"latency_ms":12,"error":"429"}]), \
             patch.object(ops.notifications, "emit") as emit:
            for i, status in enumerate(["retry","down","down","up"]):
                ops.monitor(self.store, self.runtime, policy, time.time()+i*4000)
                self.assertEqual(self.store.get("health")["rows"]["direct"]["status"], status)
            self.assertEqual([c.args[1] for c in emit.call_args_list], ["destination_down","destination_up"])
        self.assertEqual(self.store.get("health")["rows"]["direct"]["samples"], [None]*3+[12])


class OperationsAPI(unittest.TestCase):
    web_path = ""
    setUp = test_api.APITests.setUp
    tearDown = test_api.APITests.tearDown
    request = test_api.APITests.request
    login = test_api.APITests.login

    def test_admin_gate_stale_settings_and_download(self):
        self.assertNotEqual(self.request("/api/operations")[0], 200)
        self.login()
        auth = {"current":"test-password-123"}
        update = dict(auth, settings=dict(ops.DEFAULT, keep=4))
        self.assertNotEqual(self.request("/api/backup/run", {})[0], 200)
        self.assertEqual(self.request("/api/operations", update)[0], 200)
        self.assertNotEqual(self.request("/api/operations", update)[0], 200)
        self.assertEqual(self.request("/api/operations")[1]["settings"]["keep"], 4)
        self.assertTrue(self.request("/api/changes?offset=0")[1]["changes"])
        name = self.request("/api/backup/run", auth)[1]["name"]
        path = "/api/backup/download"
        self.assertNotEqual(self.request(path, dict(auth, filename="../"+name))[0], 200)
        self.assertIn("backup", self.request(path, dict(auth, filename=name))[1])
