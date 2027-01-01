#!/usr/bin/env python3
"""Read only the official Codex app-server RPCs; emit sanitized aggregate JSON."""
import datetime as dt
import json
import os
import selectors
import select
import shutil
import signal
import subprocess
import sys
import time
from pathlib import Path

MAX_LINE = 8 * 1024 * 1024

class Failure(Exception):
    def __init__(self, code):
        self.code = code
        super().__init__(code)

def resolve_codex(override=''):
    if override:
        path = Path(override).expanduser()
        if not path.is_absolute() or not path.is_file() or not os.access(path, os.X_OK):
            raise Failure('invalid-path')
        return str(path)
    executable = shutil.which('codex')
    if executable:
        return executable
    home = Path.home()
    for path in (home / '.local/bin/codex', home / '.npm-global/bin/codex',
                 home / 'bin/codex', home / '.cargo/bin/codex',
                 Path('/usr/local/bin/codex'), Path('/usr/bin/codex')):
        if path.is_file() and os.access(path, os.X_OK):
            return str(path)
    raise Failure('codex-not-found')

class Rpc:
    def __init__(self, executable):
        self.process = subprocess.Popen(
            [executable, 'app-server'], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL, cwd=Path.home(), bufsize=0,
            start_new_session=True)
        os.set_blocking(self.process.stdin.fileno(), False)
        self.selector = selectors.DefaultSelector()
        self.selector.register(self.process.stdout, selectors.EVENT_READ)
        self.buffer = bytearray()
        self.next_id = 0

    def close(self):
        self.selector.close()
        if self.process.poll() is None:
            try:
                os.killpg(self.process.pid, signal.SIGTERM)
            except ProcessLookupError:
                pass
            try:
                self.process.wait(timeout=2)
            except subprocess.TimeoutExpired:
                try:
                    os.killpg(self.process.pid, signal.SIGKILL)
                except ProcessLookupError:
                    pass
                self.process.wait()
        self.process.stdin.close()
        self.process.stdout.close()

    def send(self, message, deadline=None):
        deadline = deadline if deadline is not None else time.monotonic() + 2
        payload = memoryview((json.dumps(message) + '\n').encode())
        fd = self.process.stdin.fileno()
        try:
            while payload:
                left = deadline - time.monotonic()
                if left <= 0 or not select.select([], [fd], [], left)[1]:
                    raise Failure('timeout')
                try:
                    written = os.write(fd, payload)
                except BlockingIOError:
                    continue
                if written == 0:
                    raise Failure('server-exited')
                payload = payload[written:]
        except OSError:
            raise Failure('server-exited') from None

    def read_message(self, deadline):
        while True:
            if time.monotonic() >= deadline:
                raise Failure('timeout')
            pos = self.buffer.find(b'\n')
            if pos >= 0:
                line = bytes(self.buffer[:pos])
                del self.buffer[:pos+1]
                if len(line) > MAX_LINE:
                    raise Failure('invalid-response')
                try:
                    msg = json.loads(line)
                except (ValueError, UnicodeError, RecursionError):
                    continue
                if isinstance(msg, dict):
                    return msg
                continue
            left = deadline - time.monotonic()
            if left <= 0 or not self.selector.select(left):
                raise Failure('timeout')
            chunk = os.read(self.process.stdout.fileno(), 65536)
            if not chunk:
                raise Failure('server-exited')
            self.buffer.extend(chunk)
            if len(self.buffer) > MAX_LINE and b'\n' not in self.buffer:
                raise Failure('invalid-response')

    def request(self, method, params=None, timeout=15):
        self.next_id += 1
        ident = self.next_id
        message = {'method': method, 'id': ident}
        if params is not None:
            message['params'] = params
        deadline = time.monotonic() + timeout
        self.send(message, deadline)
        while time.monotonic() < deadline:
            reply = self.read_message(deadline)
            # Never execute a server-initiated request or approval.
            if 'method' in reply and 'id' in reply:
                self.send({'id': reply['id'], 'error': {'code': -32601, 'message': 'Read-only client'}}, deadline)
                continue
            if reply.get('id') != ident:
                continue
            if 'error' in reply:
                error = reply['error']
                code = error.get('code') if isinstance(error, dict) else None
                if code == -32601:
                    raise Failure('unsupported')
                raise Failure('request-failed')
            result = reply.get('result')
            if not isinstance(result, dict):
                raise Failure('invalid-response')
            return result
        raise Failure('timeout')

def window(value):
    if not isinstance(value, dict):
        return None
    used = value.get('usedPercent')
    if type(used) is not int or not 0 <= used <= 100:
        return None
    duration = value.get('windowDurationMins')
    reset = value.get('resetsAt')
    return {'used': used,
            'minutes': duration if type(duration) is int and duration > 0 else None,
            'reset': reset if type(reset) is int and 0 < reset < 253402300800 else None}

def limits(data):
    by_id = data.get('rateLimitsByLimitId')
    selected = by_id.get('codex') if isinstance(by_id, dict) else None
    if not isinstance(selected, dict):
        selected = data.get('rateLimits')
    if not isinstance(selected, dict):
        raise Failure('invalid-response')
    plan = selected.get('planType')
    return {'plan': plan if isinstance(plan, str) and plan in {'free', 'go', 'plus', 'pro', 'team', 'business', 'enterprise', 'edu'} else None,
            'windows': [w for w in (window(selected.get('primary')), window(selected.get('secondary'))) if w]}

def usage(data, today=None):
    # Day keys have no offset. Match them to UTC calendar dates, explicitly labelled in UI.
    today = today or dt.datetime.now(dt.timezone.utc).date()
    buckets = data.get('dailyUsageBuckets')
    valid = {}
    if isinstance(buckets, list):
        for row in buckets:
            if not isinstance(row, dict):
                continue
            try:
                day = dt.date.fromisoformat(row.get('startDate', ''))
            except (ValueError, TypeError):
                continue
            tokens = row.get('tokens')
            if type(tokens) is int and 0 <= tokens <= 2**53-1:
                valid[day] = tokens
    keys = [today - dt.timedelta(days=i) for i in range(7)]
    available = [valid[key] for key in keys if key in valid]
    total = sum(available)
    return {'today': valid.get(today), 'sevenDays': total if available and total <= 2**53-1 else None,
            'daysAvailable': len(available), 'date': today.isoformat()}

def fetch(executable):
    rpc = Rpc(executable)
    try:
        rpc.request('initialize', {'clientInfo': {'name': 'chatgpt_usage_gnome',
                                                  'title': 'ChatGPT Usage', 'version': '1.1.0'},
                                   'capabilities': {'experimentalApi': True}}, timeout=12)
        rpc.send({'method': 'initialized', 'params': {}})
        result = {'limits': None, 'activity': None, 'limitsError': None, 'activityError': None}
        for key, method, convert, error_key in (
            ('limits', 'account/rateLimits/read', limits, 'limitsError'),
            ('activity', 'account/usage/read', usage, 'activityError')):
            try:
                result[key] = convert(rpc.request(method, timeout=15))
            except Failure as exc:
                result[error_key] = exc.code
        result['fetchedAt'] = int(time.time())
        return result
    finally:
        rpc.close()

def stop(_signum, _frame):
    raise SystemExit(0)

def main():
    signal.signal(signal.SIGTERM, stop)
    try:
        override = sys.argv[1] if len(sys.argv) > 1 else ''
        result = fetch(resolve_codex(override))
    except Failure as exc:
        result = {'error': exc.code}
    except (OSError, ValueError, OverflowError):
        result = {'error': 'server-failed'}
    print(json.dumps(result, separators=(',', ':')))

if __name__ == '__main__':
    main()
