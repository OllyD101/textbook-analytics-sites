"""Fantasy reminders are saved as the signed-in player, so nobody can sign a phone up for someone else's team."""
import re

import pytest
from conftest import DOCS

CALLS = """async ([signedIn]) => {
  const sent = []; const real = window.fetch;
  window.fetch = async (u, o) => { sent.push([String(u).split('/rpc/')[1], o.headers.Authorization || null]); return { ok: true }; };
  API.sb = signedIn ? { auth: { getSession: async () => ({ data: { session: { access_token: 'my-token' } } }) } } : null;
  await faRpc('push_set_prefs', {});
  window.fetch = real; return sent;
}"""


@pytest.mark.parametrize("signed_in,token", [(True, "Bearer my-token"), (False, None)])
def test_choices_go_with_the_players_own_sign_in(browser, site_url, signed_in, token):
    page = browser.new_page()
    page.goto(site_url.rsplit("/index.html", 1)[0].rstrip("/") + "/fantasy-demo.html")
    page.wait_for_selector(".start")
    page.evaluate("window.FANTASY_CONFIG = Object.assign({}, window.FANTASY_CONFIG, { supabaseUrl: 'https://x.supabase.co', supabaseAnonKey: 'k' })")
    assert page.evaluate(CALLS, [signed_in]) == [["push_set_prefs", token]]
    page.close()


def test_a_phone_that_already_has_reminders_is_tied_on_the_next_visit():
    code = (DOCS / "fantasy.html").read_text(encoding="utf-8")
    body = code[code.index("async function faReminderState"):code.index("async function faWorker")]
    assert re.search(r"S\.linked !== S\.session\.id", body) and "faPrefs(true)" in body
