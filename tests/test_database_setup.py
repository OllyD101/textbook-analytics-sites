"""The database setup files match what the site and the automation call, and keep the tables locked down.

    python3 -m pytest tests/test_database_setup.py -q
"""
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parents[1]
SQL = {p.name: p.read_text() for p in list((ROOT / "alerts").glob("*.sql")) + list((ROOT / "fantasy").glob("*.sql"))}
ALL_SQL = "\n".join(SQL.values())


def _functions():
    """name -> (argument names, body) for every function the setup files create."""
    out = {}
    for m in re.finditer(r"create (?:or replace )?function public\.(\w+)\(([^)]*)\)(.*?)\$\$(.*?)\$\$", ALL_SQL, re.S | re.I):
        args = [a.strip().split()[0] for a in m.group(2).split(",") if a.strip()]
        out[m.group(1)] = (args, m.group(3), m.group(4))
    return out


def _site_calls():
    calls = []
    for f in list((ROOT / "frontend" / "src").glob("*.js")) + [ROOT / "docs" / "fantasy.html"]:
        for m in re.finditer(r"""(?:_alertsRpc|faRpc|rpc)\(\s*'(\w+)'\s*,\s*\{([^}]*)\}""", f.read_text()):
            calls.append((m.group(1), sorted(set(k for k in re.findall(r"(\w+)\s*:", m.group(2)) if k.startswith("p_")))))
    return calls


def test_every_call_the_site_makes_has_a_function_with_those_arguments():
    fns = _functions()
    calls = [c for c in _site_calls() if c[0].startswith("push_")]
    assert len(calls) >= 4
    for name, keys in calls:
        assert name in fns, name
        assert keys == sorted(fns[name][0]), (name, keys, fns[name][0])


def test_functions_run_with_fixed_rights():
    for name, (_, head, _) in _functions().items():
        if name.startswith(("push_", "fantasy_delete")):
            assert "security definer" in head and "search_path" in head, name


def test_the_tables_are_locked_down():
    push, live = SQL["push_setup.sql"], SQL["live_scores_setup.sql"]
    for sql, t in ((push, "push_subscriptions"), (live, "live_scores")):
        assert f"alter table public.{t} enable row level security" in sql
        assert f"revoke all on table public.{t} from anon, authenticated" in sql
    assert "grant select on table public.live_scores to anon, authenticated" in live
    assert not re.search(r"grant (insert|update|delete|all)[^;]*live_scores", live)
    assert not re.search(r"grant [^;]*on table public.push_subscriptions", push)
    assert "from public, anon" in SQL["fantasy_delete_account.sql"]


def test_every_setup_file_the_docs_name_exists():
    named = set()
    for f in [ROOT / "pipeline" / "README.md"] + list((ROOT / "pipeline").glob("*.py")):
        named |= set(re.findall(r"alerts/(\w+\.sql)", f.read_text()))
    assert named and all((ROOT / "alerts" / n).exists() for n in named), sorted(n for n in named if not (ROOT / "alerts" / n).exists())
