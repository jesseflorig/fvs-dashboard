import os
from pathlib import Path
import subprocess
import tempfile
import unittest


ROOT = Path(__file__).resolve().parents[1]
TOKEN = "header.payload.signature"
# Stands in for node1: records each command and what it receives, and answers the sealing one.
SSH = """#!/bin/sh
echo "$*" >> "$LOG"
case "$*" in *--format*) cat > "$LOG.in"; printf '%s\\n' "$REPLY" ;; esac
"""


class SealTokenTest(unittest.TestCase):
    def seal(self, settings, reply="kind: SealedSecret"):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        for folder in ("bin", "deploy"):
            (self.root / folder).mkdir()
        (self.root / "bin/ssh").write_text(SSH)
        (self.root / "bin/ssh").chmod(0o755)
        (self.root / ".env.local").write_text(settings)
        subprocess.run(["git", "init", "-q"], cwd=self.root, check=True)
        self.log = self.root / "log"
        env = dict(os.environ, PATH=f"{self.root / 'bin'}:{os.environ['PATH']}", LOG=str(self.log), REPLY=reply)
        result = subprocess.run(["bash", str(ROOT / "scripts/seal-token.sh")], cwd=self.root, env=env,
                                capture_output=True, text=True)
        self.assertNotIn(TOKEN, result.stdout + result.stderr)
        self.output = self.root / "deploy/gateway-secret.yaml"
        return result.returncode

    def test_writes_only_the_encrypted_secret(self):
        for settings in (f"# note\nHASS_TOKEN={TOKEN}\n", f'HASS_TOKEN="{TOKEN}"'):
            self.assertEqual(self.seal(settings), 0)
            self.assertEqual(self.output.read_text(), "kind: SealedSecret\n")
            self.assertNotIn(TOKEN, self.log.read_text())
            self.assertIn(TOKEN, Path(f"{self.log}.in").read_text())

    def test_writes_nothing_when_sealing_fails(self):
        for reply in ("", "kind: Secret", f"kind: SealedSecret {TOKEN}"):
            self.assertNotEqual(self.seal(f"HASS_TOKEN={TOKEN}", reply), 0)
            self.assertFalse(self.output.exists())

    def test_stops_before_connecting_without_a_token(self):
        for settings in ("", "HASS_TOKEN=", "HASS_TOKEN=not a token"):
            self.assertNotEqual(self.seal(settings), 0)
            self.assertFalse(self.log.exists())
