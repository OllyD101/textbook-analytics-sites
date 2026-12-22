"""pipeline/push_retry.sh: a job that saves to the site after another job saved first pulls, rebases and tries again.

    python3 -m pytest tests/test_push_retry.py -q
"""
import os
import subprocess

SCRIPT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "pipeline", "push_retry.sh")


def _git(cwd, *a):
    return subprocess.run(["git", *a], cwd=cwd, check=True, capture_output=True, text=True).stdout


def _clone(remote, path):
    subprocess.run(["git", "clone", "-q", remote, path], check=True)
    _git(path, "config", "user.email", "bot@example.com")
    _git(path, "config", "user.name", "bot")


def test_a_save_after_another_job_saved_first_goes_through(tmp_path):
    remote = str(tmp_path / "remote.git")
    subprocess.run(["git", "init", "-q", "--bare", "-b", "main", remote], check=True)
    a, b = str(tmp_path / "a"), str(tmp_path / "b")
    _clone(remote, a)
    open(os.path.join(a, "start.txt"), "w").write("x")
    _git(a, "add", "."); _git(a, "commit", "-qm", "start"); _git(a, "push", "-q", "origin", "HEAD:main")
    _clone(remote, b)
    open(os.path.join(a, "league.json"), "w").write("league")          # job A saves first
    _git(a, "add", "."); _git(a, "commit", "-qm", "league"); _git(a, "push", "-q")
    open(os.path.join(b, "data.json"), "w").write("data")              # job B, a step behind
    _git(b, "add", "."); _git(b, "commit", "-qm", "data")
    out = subprocess.run(["bash", SCRIPT], cwd=b, capture_output=True, text=True, env={**os.environ, "PUSH_WAIT": "0"})
    assert out.returncode == 0, out.stdout + out.stderr
    files = _git(remote, "ls-tree", "--name-only", "main").split()
    assert {"league.json", "data.json", "start.txt"} <= set(files)


def test_it_gives_up_loudly_when_it_cannot_save(tmp_path):
    repo = str(tmp_path / "solo")
    subprocess.run(["git", "init", "-q", "-b", "main", repo], check=True)
    _git(repo, "config", "user.email", "bot@example.com"); _git(repo, "config", "user.name", "bot")
    open(os.path.join(repo, "f"), "w").write("x"); _git(repo, "add", "."); _git(repo, "commit", "-qm", "x")
    out = subprocess.run(["bash", SCRIPT], cwd=repo, capture_output=True, text=True, env={**os.environ, "PUSH_WAIT": "0", "PUSH_TRIES": "2"})
    assert out.returncode != 0 and "Couldn't save" in out.stdout
