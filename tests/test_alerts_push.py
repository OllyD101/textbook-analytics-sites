"""Result alerts (pipeline/notify.py) against a stand-in Supabase and push service on this machine:
- not set up -> nothing sent, no error
- --test sends the latest result, encrypted and signed, to each subscriber
- a subscriber the push service says is gone (410) is taken off the list

    python tests/test_alerts_push.py
"""
import base64
import json
import os
import subprocess
import sys
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
b64 = lambda x: base64.urlsafe_b64encode(x).rstrip(b"=").decode()
LOG = {"push": [], "deleted": []}


def keypair():
    k = ec.generate_private_key(ec.SECP256R1())
    return k, k.public_key().public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)


class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass

    def do_GET(self):
        port = self.server.server_address[1]
        _, p1 = keypair(); _, p2 = keypair()
        body = [{"endpoint": f"http://127.0.0.1:{port}/push/ok", "p256dh": b64(p1), "auth": b64(os.urandom(16))},
                {"endpoint": f"http://127.0.0.1:{port}/push/gone", "p256dh": b64(p2), "auth": b64(os.urandom(16))}]
        self.send_response(200); self.send_header("Content-Type", "application/json"); self.end_headers()
        self.wfile.write(json.dumps(body).encode())

    def do_POST(self):
        n = int(self.headers.get("Content-Length", 0)); self.rfile.read(n)
        LOG["push"].append((self.path, self.headers.get("Authorization", ""), self.headers.get("Content-Encoding", ""), self.headers.get("Urgency", "")))
        self.send_response(410 if self.path.endswith("gone") else 201); self.end_headers()

    def do_DELETE(self):
        LOG["deleted"].append(self.path); self.send_response(204); self.end_headers()


def run(env_extra, *args):
    env = dict(os.environ); env.update(env_extra)
    return subprocess.run([sys.executable, "-c", "import re, sys; sys.path.insert(0, 'pipeline'); import notify; "
                           "notify.PUSH_SERVICES = re.compile('http://127'); sys.argv = ['notify.py'] + sys.argv[1:]; notify.main()", *args], cwd=REPO, env=env, capture_output=True, text=True)


def main():
    srv = HTTPServer(("127.0.0.1", 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
    port = srv.server_address[1]
    ok = 0
    p = run({"SUPABASE_URL": "", "SUPABASE_SERVICE_KEY": "", "VAPID_PRIVATE_KEY": ""}, "--test")
    if p.returncode == 0 and "not set up yet" in p.stdout:
        print("PASS not set up -> nothing sent:", p.stdout.strip()); ok += 1
    else:
        print("FAIL not set up:", p.stdout, p.stderr)
    vk = ec.generate_private_key(ec.SECP256R1())
    priv = b64(vk.private_numbers().private_value.to_bytes(32, "big"))
    p = run({"SUPABASE_URL": f"http://127.0.0.1:{port}", "SUPABASE_SERVICE_KEY": "x", "VAPID_PRIVATE_KEY": priv, "SITE_URL": "https://example.org/"}, "--test")
    pushed = [x for x in LOG["push"]]
    good = (p.returncode == 0 and len(pushed) == 2 and all(a.startswith("vapid ") and e == "aes128gcm" and u == "high" for _, a, e, u in pushed)
            and len(LOG["deleted"]) == 1 and "gone" in LOG["deleted"][0] and "sent to 1 of 2" in p.stdout)
    print(("PASS" if good else "FAIL") + " test alert:", p.stdout.strip(), p.stderr.strip()[-300:])
    ok += good
    # test notifications follow people's choices: wickets are off by default, so nobody gets one unless sent to everyone
    env = {"SUPABASE_URL": f"http://127.0.0.1:{port}", "SUPABASE_SERVICE_KEY": "x", "VAPID_PRIVATE_KEY": priv, "SITE_URL": "https://example.org/"}
    n0 = len(LOG["push"]); p1 = run(env, "--test-kind", "wickets")
    n1 = len(LOG["push"]); p2 = run(env, "--test-kind", "wickets", "--everyone")
    n2 = len(LOG["push"]); p3 = run(env, "--test-kind", "milestones")
    n3 = len(LOG["push"])
    good2 = (n1 - n0 == 0 and "chose not to get this" in p1.stdout and n2 - n1 == 2 and n3 - n2 == 2)
    print(("PASS" if good2 else "FAIL") + " test notifications follow choices:", p1.stdout.strip()[:120], "|", p3.stdout.strip()[:120], p1.stderr[-300:])
    ok += good2
    try:
        os.remove(os.path.join(REPO, "pipeline", "new_results.json"))
    except OSError:
        pass
    print(f"{ok}/3 passed")
    return ok


def test_alerts_against_a_stand_in_service():
    assert main() == 3


if __name__ == "__main__":
    main()
