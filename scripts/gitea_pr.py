"""Create or merge a fvs-dashboard PR using the local Git credential helper."""
import argparse
import base64
import json
import subprocess
import time

READY_SECONDS = 30


def git(*args, **kwargs):
    return subprocess.check_output(["git", *args], text=True, **kwargs).strip()


def reason(body):
    """Gitea's own explanation, which it sends as JSON."""
    try:
        return " ".join(str(json.loads(body)["message"]).split())[:300] or "no reason given"
    except (ValueError, KeyError, TypeError):
        return "no reason given"


def api(path, payload=None):
    login = git("credential", "fill", input="protocol=https\nhost=gitea.fleet1.lan\n\n")
    fields = dict(line.split("=", 1) for line in login.splitlines() if "=" in line)
    auth = base64.b64encode(f"{fields['username']}:{fields['password']}".encode()).decode()
    url = "https://gitea.fleet1.lan/api/v1/repos/gitadmin/fvs-dashboard/pulls" + path
    cmd = ["curl", "-q", "-sS", "--max-time", "30", "--write-out", "\n%{http_code}", "--config", "-", url]
    if payload is not None:
        cmd.extend(["-H", "Content-Type: application/json", "--data", json.dumps(payload)])
    result = subprocess.run(cmd, text=True, capture_output=True,
                            input=f'header = "Authorization: Basic {auth}"\n')
    if result.returncode:
        raise SystemExit(f"Could not reach Gitea: {result.stderr.strip()}")
    # Without --fail, because curl can report an HTTP refusal as a broken connection (exit 56).
    body, _, status = result.stdout.rpartition("\n")
    if not status.startswith("2"):
        raise SystemExit(f"Gitea answered HTTP {status}: {reason(body)}")
    return json.loads(body or "null")


def wait_until_mergeable(pr):
    """Gitea checks each new PR for conflicts in the background and refuses merges until it is done."""
    number = pr["number"]
    deadline = time.monotonic() + READY_SECONDS
    while not pr["mergeable"]:
        if time.monotonic() >= deadline:
            raise SystemExit(f"PR {number} is still not mergeable after {READY_SECONDS} seconds. "
                             "Check it for conflicts with main, then run make merge again.")
        time.sleep(1)
        pr = api(f"/{number}")


def run(action):
    branch = git("symbolic-ref", "--short", "HEAD")
    if branch == "main":
        raise SystemExit("Select a feature branch")
    sha = git("rev-parse", "HEAD")
    if action == "create":
        pr = api("", {"head": branch, "base": "main", "title": git("log", "-1", "--format=%s"),
                      "body": git("log", "-1", "--format=%b")})
        print("Opened Gitea PR", pr["number"])
        return
    if git("status", "--porcelain"):
        raise SystemExit("Clean the working tree before merging")
    matches = [p for p in api("?state=open&limit=50")
               if p["head"]["ref"] == branch and p["base"]["ref"] == "main"
               and p["head"]["sha"] == sha and p["head"]["repo"]["id"] == p["base"]["repo"]["id"]]
    if len(matches) != 1:
        raise SystemExit("Expected one open Gitea PR matching this exact branch and commit")
    number = matches[0]["number"]
    wait_until_mergeable(matches[0])
    api(f"/{number}/merge", {"Do": "merge", "head_commit_id": sha, "delete_branch_after_merge": False})
    if not api(f"/{number}")["merged"]:
        raise SystemExit("Gitea has not confirmed the merge")
    print("Merged Gitea PR", number)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["create", "merge"])
    run(parser.parse_args().action)
