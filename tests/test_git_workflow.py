import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch

from scripts import gitea_pr


ROOT = Path(__file__).resolve().parents[1]


class MirrorTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.env = dict(os.environ, GIT_CONFIG_GLOBAL=str(self.root / "gitconfig"), GIT_CONFIG_NOSYSTEM="1",
                        GIT_ALLOW_PROTOCOL="file")
        for name in ("source", "public"):
            self.git("init", "--bare", "-b", "main", name)
        self.git("init", "-b", "main", "dev")
        self.git("config", "--global", "url." + str(self.root / "source") + ".insteadOf",
                 "ssh://git@gitea.fleet1.lan:30022/gitadmin/fvs-dashboard.git")
        self.git("config", "--global", "url." + str(self.root / "public") + ".insteadOf",
                 "git@github.com:jesseflorig/fvs-dashboard.git")
        (self.root / "dev" / "Makefile").write_bytes((ROOT / "Makefile").read_bytes())
        (self.root / "dev" / "scripts").mkdir()
        (self.root / "dev/scripts/mirror-main.sh").write_bytes((ROOT / "scripts/mirror-main.sh").read_bytes())
        # Record deploys instead of building. tests/test_deploy.py covers the real script.
        (self.root / "dev/scripts/deploy.sh").write_text('echo "$1" >> "$DEPLOY_LOG"\n')
        self.deploy_log = self.root / "deploy.log"
        self.env["DEPLOY_LOG"] = str(self.deploy_log)
        self.git("-C", "dev", "add", ".")
        self.commit("base")
        for dest in ("source", "public"):
            self.git("-C", "dev", "push", "../" + dest, "main")
        self.git("clone", "-o", "gitea", str(self.root / "source"), "worker")
        self.git("-C", "worker", "switch", "-c", "local-feature")

    def git(self, *args):
        return subprocess.check_output(["git", *args], cwd=self.root, env=self.env,
                                       stderr=subprocess.PIPE, text=True).strip()

    def commit(self, msg):
        self.git("-C", "dev", "-c", "user.name=Fixture", "-c", "user.email=test@example.invalid",
                 "commit", "--allow-empty", "-m", msg)

    def mirror(self, action):
        result = subprocess.run(["make", action], cwd=self.root / "worker", env=self.env,
                                capture_output=True, text=True)
        self.last_error = result.stderr
        return result.returncode

    def test_only_main_and_repeatable(self):
        self.commit("new")
        self.git("-C", "dev", "push", "../source", "main", "main:refs/heads/private", "main:refs/tags/test")
        self.assertNotEqual(self.mirror("mirror-check"), 0)
        self.assertEqual(self.git("-C", "worker", "branch", "--show-current"), "local-feature")
        self.assertEqual(self.mirror("sync"), 0, self.last_error)
        self.assertEqual(self.mirror("sync"), 0, self.last_error)
        self.assertEqual(self.mirror("mirror-check"), 0, self.last_error)
        self.assertEqual(self.deploy_log.read_text(), "publish\npublish\n")
        self.assertEqual(self.git("-C", "worker", "branch", "--show-current"), "main")
        self.assertEqual(self.git("-C", "public", "show-ref"),
                         self.git("-C", "source", "rev-parse", "main") + " refs/heads/main")

    def test_divergence_is_preserved(self):
        self.commit("public only")
        self.git("-C", "dev", "push", "../public", "main")
        before = self.git("-C", "public", "show-ref")
        self.git("-C", "dev", "switch", "-c", "other", "HEAD~1")
        self.commit("source only")
        self.git("-C", "dev", "push", "../source", "HEAD:main")
        self.assertNotEqual(self.mirror("sync"), 0)
        self.assertIn("Cannot prove a fast-forward", self.last_error)
        self.assertFalse(self.deploy_log.exists())
        self.assertEqual(self.git("-C", "public", "show-ref"), before)

    def test_retry_after_outage_and_protected_branch(self):
        self.commit("advance")
        self.git("-C", "dev", "push", "../source", "main")
        public = self.root / "public"
        offline = self.root / "offline"
        public.rename(offline)
        self.assertNotEqual(self.mirror("sync"), 0)
        self.assertIn("retry make sync", self.last_error)
        self.assertEqual(self.git("-C", "worker", "rev-parse", "HEAD"),
                         self.git("-C", "source", "rev-parse", "main"))
        offline.rename(public)
        hook = public / "hooks/pre-receive"
        hook.write_text("#!/bin/sh\nexit 1\n")
        hook.chmod(0o755)
        self.assertNotEqual(self.mirror("sync"), 0)
        self.assertIn("pre-receive hook declined", self.last_error)
        hook.rename(public / "hooks/pre-receive.fixture")
        self.assertEqual(self.mirror("sync"), 0, self.last_error)

    def test_dirty_or_ahead_checkout_stops_before_publish(self):
        before = self.git("-C", "public", "show-ref")
        dirty = self.root / "worker/untracked"
        dirty.touch()
        self.assertNotEqual(self.mirror("sync"), 0)
        self.assertIn("Clean the working tree", self.last_error)
        dirty.rename(self.root / "untracked")
        self.git("-C", "worker", "switch", "main")
        self.git("-C", "worker", "-c", "user.name=Fixture", "-c", "user.email=test@example.invalid",
                 "commit", "--allow-empty", "-m", "local only")
        self.assertNotEqual(self.mirror("sync"), 0)
        self.assertIn("independent commits", self.last_error)
        self.assertEqual(self.git("-C", "public", "show-ref"), before)


class CheckTest(unittest.TestCase):
    """Runs the real Makefile with the test tools, Git pushes and the PR script replaced."""

    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.log = self.root / "log"
        self.repo = self.root / "repo"
        tools = self.root / "tools"
        self.repo.mkdir()
        tools.mkdir()
        (self.repo / "Makefile").write_bytes((ROOT / "Makefile").read_bytes())
        self.env = dict(os.environ, PATH=f"{tools}:{os.environ['PATH']}", LOG=str(self.log))
        for name in ("npm", "python3", "bash", "git"):
            tool = tools / name
            tool.write_text(f"""#!/bin/sh
case "{name} $*" in
    "git status"*) printf '%s' "$CHANGES"; exit ;;
    "git symbolic-ref"*) echo feature; exit ;;
esac
echo "{name} $*" >> "$LOG"
test "{name} $*" != "$FAILS"
""")
            tool.chmod(0o755)

    def make(self, action, **env):
        result = subprocess.run(["make", action], cwd=self.repo, env=dict(self.env, **env), capture_output=True)
        return result.returncode, self.log.read_text().splitlines() if self.log.exists() else []

    def test_checks_run_before_a_push_or_merge(self):
        checks = ["npm test", "npm run build", "python3 -m unittest tests.test_git_workflow tests.test_deploy"]
        code, steps = self.make("pr")
        self.assertEqual((code, steps), (0, checks + ["git push -u gitea HEAD:refs/heads/feature",
                                                      "python3 scripts/gitea_pr.py create"]))
        self.log.unlink()
        code, steps = self.make("merge")
        self.assertEqual((code, steps[:4]), (0, checks + ["python3 scripts/gitea_pr.py merge"]))

    def test_failed_check_stops_the_push_and_merge(self):
        for action in ("pr", "merge"):
            code, steps = self.make(action, FAILS="npm test")
            self.assertNotEqual(code, 0)
            self.assertEqual(steps, ["npm test"])
            self.log.unlink()

    def test_uncommitted_changes_stop_the_check(self):
        code, steps = self.make("pr", CHANGES=" M src/App.tsx")
        self.assertNotEqual(code, 0)
        self.assertEqual(steps, [])


READY_PR = {"number": 1, "mergeable": True, "head": {"ref": "feature", "sha": "tip", "repo": {"id": 1}},
            "base": {"ref": "main", "repo": {"id": 1}}}
CHECKING_PR = dict(READY_PR, mergeable=False)


class PullRequestTest(unittest.TestCase):
    @patch.object(gitea_pr, "api")
    @patch.object(gitea_pr, "git", side_effect=["feature", "tip", ""])
    def test_merge_pins_reviewed_commit(self, git, api):
        api.side_effect = [[READY_PR], None, {"merged": True}]
        gitea_pr.run("merge")
        api.assert_any_call("/1/merge", {"Do": "merge", "head_commit_id": "tip",
                                         "delete_branch_after_merge": False})
        api.assert_called_with("/1")

    @patch.object(gitea_pr, "api")
    @patch.object(gitea_pr, "git", side_effect=["feature", "tip", ""])
    def test_stale_head_cannot_merge(self, git, api):
        api.return_value = [{"head": {"ref": "feature", "sha": "old"}, "base": {"ref": "main"}}]
        with self.assertRaises(SystemExit):
            gitea_pr.run("merge")
        api.assert_called_once_with("?state=open&limit=50")

    @patch.object(gitea_pr, "api")
    @patch.object(gitea_pr, "git", return_value="main")
    def test_no_pr_from_main(self, git, api):
        with self.assertRaises(SystemExit):
            gitea_pr.run("create")
        api.assert_not_called()

    @patch.object(gitea_pr.time, "sleep")
    @patch.object(gitea_pr, "api")
    @patch.object(gitea_pr, "git", side_effect=["feature", "tip", ""])
    def test_merge_waits_for_the_conflict_check(self, git, api, sleep):
        api.side_effect = [[CHECKING_PR], CHECKING_PR, READY_PR, None, {"merged": True}]
        gitea_pr.run("merge")
        self.assertEqual([call.args[0] for call in api.call_args_list],
                         ["?state=open&limit=50", "/1", "/1", "/1/merge", "/1"])

    @patch.object(gitea_pr.time, "sleep")
    @patch.object(gitea_pr.time, "monotonic", side_effect=[0, 10, 31])
    @patch.object(gitea_pr, "api")
    @patch.object(gitea_pr, "git", side_effect=["feature", "tip", ""])
    def test_never_mergeable_is_not_merged(self, git, api, monotonic, sleep):
        api.side_effect = [[CHECKING_PR], CHECKING_PR]
        with self.assertRaisesRegex(SystemExit, "still not mergeable"):
            gitea_pr.run("merge")
        self.assertNotIn("/1/merge", [call.args[0] for call in api.call_args_list])


class ApiTest(unittest.TestCase):
    """Runs the real request code with curl replaced."""

    def call(self, stdout="", stderr="", code=0):
        done = subprocess.CompletedProcess([], code, stdout, stderr)
        with patch.object(gitea_pr, "git", return_value="username=user\npassword=hunter2"), \
                patch.object(gitea_pr.subprocess, "run", return_value=done):
            return gitea_pr.api("/1")

    def test_reads_the_body_and_accepts_an_empty_one(self):
        self.assertEqual(self.call('{"number": 1}\n200'), {"number": 1})
        self.assertIsNone(self.call("\n200"))

    def test_refusal_shows_status_and_reason(self):
        with self.assertRaises(SystemExit) as error:
            self.call('{"message": "Please try again later"}\n\n405')
        self.assertEqual(str(error.exception), "Gitea answered HTTP 405: Please try again later")
        with self.assertRaisesRegex(SystemExit, "HTTP 502: no reason given"):
            self.call("<html>Bad gateway</html>\n502")

    def test_connection_failure_is_reported_as_one(self):
        with self.assertRaises(SystemExit) as error:
            self.call("\n000", "curl: (7) Failed to connect", 7)
        self.assertEqual(str(error.exception), "Could not reach Gitea: curl: (7) Failed to connect")
