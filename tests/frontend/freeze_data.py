"""Take a fresh snapshot of the site's data for the page tests.

The page tests run on a frozen copy of docs/*.json and docs/league/*.json (frozen-data.tar.xz, beside this file), so a
results update on a Saturday doesn't change what the tests see and break every open pull request. Run this only when
you mean the tests to see newer data, then refresh the baseline in the same pull request and say so:

    python3 tests/frontend/freeze_data.py
    UPDATE_BASELINE=1 python3 -m pytest tests/frontend/test_site_baseline.py -q
"""
import io
import lzma
import pathlib
import tarfile

HERE = pathlib.Path(__file__).resolve().parent
DOCS = HERE.parents[1] / "docs"
OUT = HERE / "frozen-data.tar.xz"


def files():
    return sorted(DOCS.glob("*.json")) + sorted((DOCS / "league").glob("*.json"))


def main():
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w") as tar:
        for f in files():
            info = tar.gettarinfo(str(f), arcname=str(f.relative_to(DOCS)))
            info.mtime, info.uid, info.gid, info.uname, info.gname = 0, 0, 0, "", ""   # the same data gives the same file
            with open(f, "rb") as fh:
                tar.addfile(info, fh)
    OUT.write_bytes(lzma.compress(buf.getvalue(), preset=9 | lzma.PRESET_EXTREME))
    print(f"Froze {len(files())} data files into {OUT.name} ({OUT.stat().st_size // 1024} KB).")


if __name__ == "__main__":
    main()
