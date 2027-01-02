import os
from pathlib import Path
import subprocess
import tempfile
import unittest


ROOT = Path(__file__).resolve().parents[1]


class CheckTest(unittest.TestCase):
    """Runs the real Makefile with the test tools and the shared workflow replaced."""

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
        (self.root / "workflow.mk").write_text(
            "feature-push:\n\techo push >> $$LOG\npr: feature-push\nmerge:\n\techo merge >> $$LOG\n"
            "sync:\n\techo $(MIRROR) $(AFTER_SYNC) >> $$LOG\n")
        # Settings given to an outer make must not reach these runs.
        self.env = dict(os.environ, MAKEFLAGS="", REPO_TOOLS=str(self.root), PATH=f"{tools}:{os.environ['PATH']}", LOG=str(self.log))
        for name in ("npm", "python3", "git"):
            tool = tools / name
            tool.write_text(f"""#!/bin/sh
case "{name} $*" in
    "git status"*) printf '%s' "$CHANGES"; exit ;;
esac
echo "{name} $*" >> "$LOG"
test "{name} $*" != "$FAILS"
""")
            tool.chmod(0o755)

    def make(self, action, **env):
        result = subprocess.run(["make", action], cwd=self.repo, env=dict(self.env, **env), capture_output=True)
        return result.returncode, self.log.read_text().splitlines() if self.log.exists() else []

    def test_checks_run_before_a_push_or_merge(self):
        checks = ["npm run lint", "npm test", "npm run build", "python3 -m unittest tests.test_git_workflow tests.test_deploy tests.test_seal_token"]
        for action, step in (("pr", "push"), ("merge", "merge")):
            self.assertEqual(self.make(action), (0, checks + [step]))
            self.log.unlink()

    def test_sync_publishes_and_deploys(self):
        self.assertEqual(self.make("sync"), (0, ["public deploy"]))

    def test_missing_shared_workflow_stops_every_command(self):
        for action in ("feature-push", "pr", "merge", "sync", "mirror-check"):
            code, _ = self.make(action, REPO_TOOLS="missing")
            self.assertNotEqual(code, 0)

    def test_failed_check_stops_the_push_and_merge(self):
        for action in ("pr", "merge"):
            for failing, expected in (("npm run lint", ["npm run lint"]), ("npm test", ["npm run lint", "npm test"])):
                code, steps = self.make(action, FAILS=failing)
                self.assertNotEqual(code, 0)
                self.assertEqual(steps, expected)
                self.log.unlink()

    def test_uncommitted_changes_stop_the_check(self):
        code, steps = self.make("pr", CHANGES=" M src/App.tsx")
        self.assertNotEqual(code, 0)
        self.assertEqual(steps, [])
