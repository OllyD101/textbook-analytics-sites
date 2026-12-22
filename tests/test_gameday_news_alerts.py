"""Match-day reminders and club news (pipeline/notify.py): what each person is sent, and what is refused.

    python3 -m pytest tests/test_gameday_news_alerts.py -q
"""
import os
import sys
from datetime import date

import pytest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), "pipeline"))
import fixtures  # noqa: E402
import notify  # noqa: E402

SITE = "https://textbookanalytics.co.uk/"
D = date(2027, 5, 8)
KNOWN = ["Kirk Ella", "Welton", "Swanland"]


def game(xi, opp, venue="H", time="", d=D):
    return {"date": d, "xi": xi, "opponent": opp, "venue": venue, "time": time}


def test_new_choices_are_on_unless_someone_turns_them_off():
    p = notify.prefs_of({})
    assert p["gameday"] is True and p["news"] is True
    assert notify.prefs_of({"prefs": {"gameday": False}})["gameday"] is False


def test_one_game_names_the_opponent_and_links_to_their_scouting_report():
    t, b, u = notify.compose_gameday([game("1st", "Kirkella CC", "H", "13:00")], SITE, KNOWN)
    assert t == "Match day: 1st XI v Kirkella CC"
    assert b == "Home, 1pm start. Tap for their scouting report."
    assert u == SITE + "?opponent=Kirk%20Ella"


def test_an_opponent_we_have_never_played_links_to_the_watch_page():
    t, b, u = notify.compose_gameday([game("2nd", "New Club CC", "A", "13:30")], SITE, KNOWN)
    assert b == "Away, 1:30pm start. Tap to follow it live."
    assert u == SITE + "?page=watch"


def test_several_games_are_one_notification_with_a_line_each():
    t, b, u = notify.compose_gameday([game("1st", "Kirkella CC", "H", "13:00"), game("2nd", "Welton CC", "A")], SITE, KNOWN)
    assert t == "Match day: 2 Hessle games today"
    assert b == "1st XI v Kirkella CC (home, 1pm)\n2nd XI v Welton CC (away)"
    assert u == SITE + "?page=watch"


def test_the_first_game_of_the_season_says_so():
    t, _, _ = notify.compose_gameday([game("1st", "Kirkella CC")], SITE, KNOWN, season_opener=True)
    assert t == "Season starts today: 1st XI v Kirkella CC"


def test_each_person_hears_only_about_the_teams_they_follow():
    games = [game("1st", "Kirkella CC"), game("3rd", "Swanland CC", "A")]
    only3 = notify.gameday_for(dict(notify.DEFAULT_PREFS, xis=["3rd"]), games, SITE, KNOWN)
    assert only3[0] == "Match day: 3rd XI v Swanland CC"
    assert notify.gameday_for(dict(notify.DEFAULT_PREFS, xis=["2nd"]), games, SITE, KNOWN) is None
    assert notify.gameday_for(dict(notify.DEFAULT_PREFS, gameday=False), games, SITE, KNOWN) is None


def test_fixtures_file_can_give_a_start_time(tmp_path):
    f = tmp_path / "fixtures.csv"
    f.write_text("Date,XI,Opponent,Home/Away,Time\n08/05/2027,1st,Kirkella CC,H,13:00\n09/05/2027,3rd,Welton CC,A,\n")
    games, problems = fixtures.load(str(f))
    assert not problems
    assert [g["time"] for g in games] == ["13:00", ""]


def test_news_links_must_stay_on_the_site():
    assert notify.news_message("2027 preview is up", "Every division", "?page=league", SITE) == (
        "2027 preview is up", "Every division", SITE + "?page=league")
    assert notify.news_message("Fixtures are out", "", "", SITE)[2] == SITE
    assert notify.news_message("x", "", SITE + "?page=watch", SITE)[2] == SITE + "?page=watch"
    with pytest.raises(ValueError):
        notify.news_message("Win a prize", "", "https://example.com/", SITE)


def test_news_needs_a_short_title_and_keeps_to_one_line():
    with pytest.raises(ValueError):
        notify.news_message("  ", "body", "", SITE)
    with pytest.raises(ValueError):
        notify.news_message("x" * 66, "", "", SITE)
    with pytest.raises(ValueError):
        notify.news_message("ok", "y" * 201, "", SITE)
    assert notify.news_message("Two\nlines", "", "", SITE)[0] == "Two lines"


def test_news_goes_only_to_people_who_want_it():
    msg = ("t", "b", SITE)
    assert notify.news_for(dict(notify.DEFAULT_PREFS), msg) == msg
    assert notify.news_for(dict(notify.DEFAULT_PREFS, news=False), msg) is None
