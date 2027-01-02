import gzip
import os
from pathlib import Path
import socket
import subprocess
import tempfile
import time
import unittest
import urllib.error
import urllib.request


ROOT = Path(__file__).resolve().parents[1]
GITEA = "ssh://git@gitea.fleet1.lan:30022/gitadmin/fvs-dashboard.git"
# Stands in for npm: "run build" copies page.html, and test fails if the repository has a "broken" file.
NPM = """#!/bin/sh
case "$1" in
  test) test ! -e broken ;;
  run) mkdir -p dist/assets && cp page.html dist/index.html && cp app.js dist/assets/app-1.js ;;
esac
"""


class DeployTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name).resolve()
        self.env = dict(os.environ, GIT_CONFIG_GLOBAL=str(self.root / "gitconfig"), GIT_CONFIG_NOSYSTEM="1",
                        GIT_ALLOW_PROTOCOL="file", PATH=f"{self.root / 'bin'}:{os.environ['PATH']}")
        (self.root / "bin").mkdir()
        npm = self.root / "bin/npm"
        npm.write_text(NPM)
        npm.chmod(0o755)
        self.git("config", "--global", "user.name", "Fixture")
        self.git("config", "--global", "user.email", "test@example.invalid")
        self.git("config", "--global", f"url.{self.root / 'gitea'}.insteadOf", GITEA)
        self.git("init", "-q", "--bare", "-b", "main", "gitea")
        self.git("init", "-q", "-b", "main", "dev")
        self.dev = self.root / "dev"
        for folder in ("deploy", "scripts", "server"):
            (self.dev / folder).mkdir()
        for path in [*(ROOT / "deploy").iterdir(), *(ROOT / "server").iterdir(), ROOT / "scripts/deploy.sh"]:
            (self.dev / path.relative_to(ROOT)).write_bytes(path.read_bytes())
        (self.dev / "deploy/gateway-secret.yaml").write_text("kind: SealedSecret\n")
        (self.dev / "app.js").write_text("app")
        self.release("page.html", "one")

    def git(self, *args):
        return subprocess.check_output(["git", *args], cwd=self.root, env=self.env, text=True,
                                       stderr=subprocess.PIPE).strip()

    def release(self, name, text):
        (self.dev / name).write_text(text)
        self.git("-C", "dev", "add", ".")
        self.git("-C", "dev", "commit", "-q", "-m", name)
        self.git("-C", "dev", "push", "-q", "../gitea", "main")

    def deploy(self):
        self.result = subprocess.run(["bash", "scripts/deploy.sh", "publish"], cwd=self.dev, env=self.env,
                                     capture_output=True, text=True)
        return self.result.returncode

    def tip(self):
        return self.git("-C", "gitea", "for-each-ref", "--format=%(objectname)", "refs/heads/deploy")

    def test_publishes_built_site_and_manifests(self):
        # Uncommitted and unpushed work must not ship.
        (self.dev / "page.html").write_text("local edit")
        self.assertEqual(self.deploy(), 0, self.result.stderr)
        files = self.git("-C", "gitea", "ls-tree", "-r", "--name-only", "deploy").splitlines()
        self.assertEqual(files, ["assets/app-1.js.gz", "deployment.yaml", "gateway-secret.yaml",
                                 "gateway.yaml", "gateway/gateway.ts",
                                 "gateway/homeAssistant.ts", "gateway/lights.ts", "gateway/main.js", "gateway/node.js",
                                 "gateway/prometheus.ts",
                                 "ingressroute.yaml", "kustomization.yaml", "nginx.conf", "service.yaml",
                                 "site/index.html.gz"])
        page = subprocess.check_output(["git", "-C", "gitea", "show", "deploy:site/index.html.gz"],
                                       cwd=self.root, env=self.env)
        self.assertEqual(gzip.decompress(page), b"one")
        self.assertIn("- assets/app-1.js.gz", self.git("-C", "gitea", "show", "deploy:kustomization.yaml"))
        self.assertEqual((self.dev / "page.html").read_text(), "local edit")
        self.assertEqual(self.git("-C", "dev", "status", "--porcelain"), "M page.html")

    def test_published_gateway_runs_without_the_rest_of_the_project(self):
        self.assertEqual(self.deploy(), 0, self.result.stderr)
        self.git("clone", "-q", "-b", "deploy", "gitea", "live")
        with socket.socket() as probe:
            probe.bind(("127.0.0.1", 0))
            port = probe.getsockname()[1]
        gateway = subprocess.Popen(["node", "live/gateway/main.js"], cwd=self.root, stdout=subprocess.DEVNULL,
                                   stderr=subprocess.DEVNULL, env=dict(self.env, PORT=str(port), HASS_TOKEN=""))
        self.addCleanup(gateway.wait)
        self.addCleanup(gateway.kill)
        for _ in range(100):
            try:
                with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/events", timeout=5) as events:
                    self.assertIn(b'"refused"', events.readline())
                break
            except urllib.error.URLError:
                time.sleep(0.05)
        else:
            self.fail("The gateway did not start")

        # Empty commands reach validation (400) only for same-site dashboard requests.
        for host, origin, expected in [
            ("fleet1.lan", "https://fleet1.lan", 400),
            ("fleet1.cloud", "https://fleet1.cloud", 400),
            ("fleet1.lan", "https://fleet1.cloud", 403),
            ("fleet1.cloud", "https://fleet1.lan", 403),
            ("fleet1.cloud", "http://fleet1.cloud", 403),
            ("other.example", "https://other.example", 403),
        ]:
            with self.subTest(host=host, origin=origin):
                request = urllib.request.Request(
                    f"http://127.0.0.1:{port}/api/lights/test", data=b"{}",
                    headers={"Host": host, "Origin": origin, "Content-Type": "application/json"})
                with self.assertRaises(urllib.error.HTTPError) as error:
                    urllib.request.urlopen(request, timeout=5)
                self.assertEqual(error.exception.code, expected)

    def test_adds_a_commit_only_when_the_site_changes(self):
        self.assertEqual(self.deploy(), 0, self.result.stderr)
        first = self.tip()
        self.release("README.md", "docs only")
        self.assertEqual(self.deploy(), 0, self.result.stderr)
        self.assertIn("Nothing to deploy", self.result.stdout)
        self.assertEqual(self.tip(), first)
        self.release("page.html", "two")
        self.assertEqual(self.deploy(), 0, self.result.stderr)
        self.assertEqual(self.git("-C", "gitea", "rev-parse", "deploy^"), first)

    def test_needs_the_sealed_token(self):
        self.git("-C", "dev", "rm", "-q", "deploy/gateway-secret.yaml")
        self.release("page.html", "two")
        self.assertNotEqual(self.deploy(), 0)
        self.assertIn("seal-token.sh", self.result.stderr)
        self.assertEqual(self.tip(), "")

    def test_failures_leave_the_deployed_site_alone(self):
        self.assertEqual(self.deploy(), 0, self.result.stderr)
        first = self.tip()
        self.release("broken", "")
        self.assertNotEqual(self.deploy(), 0)
        self.assertEqual(self.tip(), first)
        self.git("-C", "dev", "rm", "-q", "broken")
        (self.dev / "app.js").write_bytes(os.urandom(800_000))
        self.release("page.html", "too big")
        self.assertNotEqual(self.deploy(), 0)
        self.assertIn("ConfigMap limit", self.result.stderr)
        self.assertEqual(self.tip(), first)
