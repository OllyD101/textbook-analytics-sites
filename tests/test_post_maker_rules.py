"""fantasy/post_maker.sql on a real, throwaway Postgres: only the one person on the list can see or change the photos.

    python3 -m pytest tests/test_post_maker_rules.py -q
"""
import pathlib

import pytest

from test_database_rules import db, pytestmark  # noqa: F401 (the same database set-up)

ROOT = pathlib.Path(__file__).resolve().parents[1]
ME, ADMIN, ANYONE = (f"{i}0000000-0000-0000-0000-000000000000" for i in (7, 8, 9))
STORE = """create schema if not exists storage; create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id bigint generated always as identity primary key, bucket_id text, name text); alter table storage.objects enable row level security;
grant usage on schema storage to anon, authenticated; grant all on storage.objects to anon, authenticated;"""


@pytest.fixture(scope="module")
def maker(db):  # noqa: F811
    assert db(STORE) == ""
    assert db(f"insert into auth.users values ('{ME}', 'Me@Example.com'), ('{ADMIN}', 'admin@example.com'), ('{ANYONE}', 'any@example.com'); insert into fantasy_admins (user_id) values ('{ADMIN}')") == ""
    file = (ROOT / "fantasy/post_maker.sql").read_text(encoding="utf-8")
    assert "example.com" not in db(file)   # left as it is, it lets nobody in
    assert db("select count(*) from post_maker_people") == "0"
    for _ in range(2): assert "Me@Example.com" in db(file.replace("your.email@example.com", "me@example.com"))
    db("insert into post_photos (name, file, meta) values ('Test Player', 'test-player.webp', '{}'); insert into storage.objects (bucket_id, name) values ('post-photos', 'test-player.webp'), ('other', 'x')")
    return lambda who, q: db(f"set request.jwt.claim.sub = '{who}'; {q}", "authenticated")


def test_only_the_person_on_the_list(maker):
    assert maker(ME, "select post_maker_ok()") == "t" and maker(ME, "select name from post_photos") == "Test Player" and maker(ME, "select name from storage.objects") == "test-player.webp"
    for who in (ADMIN, ANYONE):   # a Fantasy admin isn't enough
        assert maker(who, "select post_maker_ok()") == "f"
        assert maker(who, "select count(*) from post_photos") == "0" and maker(who, "select count(*) from storage.objects") == "0"
        assert "row-level security" in maker(who, "insert into post_photos (name, file, meta) values ('Someone', 'a.webp', '{}')")
        assert "row-level security" in maker(who, "insert into storage.objects (bucket_id, name) values ('post-photos', 'a.webp')")
        assert "permission denied" in maker(who, f"insert into post_maker_people (user_id) values ('{who}')")
        maker(who, "delete from post_photos; delete from storage.objects")
    assert maker(ME, "select count(*) from post_photos") == "1" and maker(ME, "select count(*) from storage.objects") == "1"


def test_signed_out_gets_nothing(maker, db):  # noqa: F811
    for q in ("select * from post_photos", "select * from post_maker_people", "select post_maker_ok()"): assert "permission denied" in db(q, "anon"), q
    assert db("select count(*) from storage.objects", "anon") in ("0",) or "permission denied" in db("select count(*) from storage.objects", "anon")


def test_the_store_is_private_and_takes_only_pictures(maker, db):  # noqa: F811
    assert db("select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'post-photos'") == "f|8388608|{image/webp,image/png}"
    assert "violates check" in maker(ME, "insert into post_photos (name, file, meta) values ('Bad', '../x.webp', '{}')")
    assert maker(ME, "insert into post_photos (name, file, meta) values ('New One', 'new-one.png', '{}') on conflict (name) do update set meta = excluded.meta; delete from post_photos where name = 'New One'") == ""
