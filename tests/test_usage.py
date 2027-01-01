import datetime as dt
import json
import os
import pathlib
import sys
import tempfile
import time
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / 'extension'))
from usage import limits, usage, fetch, Failure, resolve_codex, window, Rpc

FAKE = """#!/usr/bin/env python3
import json, sys
ready = False
for line in sys.stdin:
    m = json.loads(line)
    method = m.get('method')
    if method == 'initialize':
        print(json.dumps({'id': m['id'], 'result': {}}), flush=True)
    elif method == 'initialized':
        ready = True
    elif method == 'account/rateLimits/read' and ready:
        print(json.dumps({'method': 'account/rateLimits/updated', 'params': {}}), flush=True)
        print(json.dumps({'id': m['id'], 'result': {'rateLimits': {'primary': {'usedPercent': 28, 'windowDurationMins': 300}, 'secondary': {'usedPercent': 52, 'windowDurationMins': 10080}, 'planType': 'plus'}}}), flush=True)
    elif method == 'account/usage/read' and ready:
        print(json.dumps({'id': m['id'], 'result': {'summary': {}, 'dailyUsageBuckets': None}}), flush=True)
    else:
        print(json.dumps({'id': m.get('id'), 'error': {'code': -32601}}), flush=True)
"""

class Tests(unittest.TestCase):
    def test_multibucket(self):
        data = {'rateLimits': {'primary': {'usedPercent': 99, 'windowDurationMins': 60}},
                'rateLimitsByLimitId': {'codex': {'primary': {'usedPercent': 0, 'windowDurationMins': 300, 'resetsAt': 2000000000}, 'secondary': {'usedPercent': 52, 'windowDurationMins': 10080}}}}
        result = limits(data)
        self.assertEqual([w['used'] for w in result['windows']], [0, 52])
        self.assertEqual(result['windows'][0]['reset'], 2000000000)

    def test_missing_and_invalid(self):
        self.assertEqual(limits({'rateLimits': {'primary': None}})['windows'], [])
        self.assertIsNone(window({'usedPercent': True}))
        self.assertIsNone(window({'usedPercent': 101}))
        self.assertEqual(window({'usedPercent': 12})['minutes'], None)
        with self.assertRaises(Failure):
            limits({})

    def test_today_partial_and_duplicate(self):
        day = dt.date(2026, 12, 30)
        result = usage({'dailyUsageBuckets': [
            {'startDate': '2026-12-30', 'tokens': 12},
            {'startDate': '2026-12-30', 'tokens': 20},
            {'startDate': '2026-12-29', 'tokens': 0},
            {'startDate': '2026-12-24', 'tokens': 10},
            {'startDate': '2026-12-23', 'tokens': 1000},
            {'startDate': '2026-12-31', 'tokens': 1000},
            {'startDate': 'garbage', 'tokens': 1000},
        ]}, day)
        self.assertEqual((result['today'], result['sevenDays'], result['daysAvailable']), (20, 30, 3))

    def test_no_activity(self):
        self.assertIsNone(usage({'dailyUsageBuckets': None})['today'])
        self.assertIsNone(usage({'dailyUsageBuckets': []})['sevenDays'])

    def test_explicit_path(self):
        with self.assertRaises(Failure):
            resolve_codex('nonexistent/relative')

    def test_read_only_protocol(self):
        with tempfile.TemporaryDirectory() as tmp:
            fake = pathlib.Path(tmp) / 'codex'
            fake.write_text(FAKE)
            fake.chmod(0o700)
            result = fetch(str(fake))
            self.assertEqual(result['limits']['plan'], 'plus')
            self.assertEqual(result['limits']['windows'][0]['used'], 28)
            self.assertIsNone(result['activity']['today'])
            self.assertIsNone(result['activityError'])

    def test_plan_does_not_pass_arbitrary_account_data(self):
        result = limits({'rateLimits': {'planType': 'private@example.test'}})
        self.assertIsNone(result['plan'])

    def test_timeout_with_continuous_invalid_lines(self):
        with tempfile.TemporaryDirectory() as tmp:
            fake = pathlib.Path(tmp) / 'codex'
            fake.write_text("#!/usr/bin/env python3\nimport sys\nwhile True: print('not JSON', flush=True)\n")
            fake.chmod(0o700)
            rpc = Rpc(str(fake))
            start = time.monotonic()
            try:
                with self.assertRaises(Failure) as error:
                    rpc.request('initialize', timeout=0.2)
                self.assertEqual(error.exception.code, 'timeout')
                self.assertLess(time.monotonic() - start, 2)
            finally:
                rpc.close()
            self.assertIsNotNone(rpc.process.returncode)

    def test_write_timeout_when_server_does_not_read(self):
        with tempfile.TemporaryDirectory() as tmp:
            fake = pathlib.Path(tmp) / 'codex'
            fake.write_text("#!/usr/bin/env python3\nimport time\ntime.sleep(30)\n")
            fake.chmod(0o700)
            rpc = Rpc(str(fake))
            try:
                with self.assertRaises(Failure) as error:
                    rpc.request('initialize', {'large': 'x' * 1000000}, timeout=0.2)
                self.assertEqual(error.exception.code, 'timeout')
            finally:
                rpc.close()
            self.assertIsNotNone(rpc.process.returncode)

    def test_old_cli_partial_success(self):
        with tempfile.TemporaryDirectory() as tmp:
            fake = pathlib.Path(tmp) / 'codex'
            fake.write_text(FAKE.replace("method == 'account/usage/read'", "method == 'unsupported'"))
            fake.chmod(0o700)
            result = fetch(str(fake))
            self.assertEqual(result['limits']['windows'][1]['used'], 52)
            self.assertEqual(result['activityError'], 'unsupported')

if __name__ == '__main__':
    unittest.main()
