# Privacy: what to do when someone asks

The public promise is `docs/privacy.html`. This is how the club keeps it.

## Someone asks to be taken off the site

1. Add them to `pipeline/manual/hidden_people.json`:
   `{"name": "Full Name As On The Site", "show_as": "Player A"}`. `show_as` is optional. Without it they become
   "Name withheld 1", "Name withheld 2" and so on in list order, so add new people at the end.
2. Commit it. From the next update, their name is replaced in every file the site publishes: scorecards, records,
   match reports, the league files and live scores. Run **Update dashboard from Play-Cricket** by hand to do it now.
   Full names only, in any mix of capitals. Initials ("S Example") or another spelling need their own entry with the
   same `show_as`. Always give a `show_as` if you can: the numbered labels move if an entry is ever removed.
3. If they have a photo, take it down straight away (below).
4. Their scorecards are still on Play-Cricket. If they want those changed too, the club asks Play-Cricket.

## Photos

- Show a player's photo only if they've agreed. For anyone under 18, don't show a photo at all.
- Photos are listed in `docs/players/index.json` (name -> file) and kept in `docs/players/`.
- To take one down, delete its line in `index.json` **and** the image file in `docs/players/`. The file is public
  for as long as it's there, even when nothing links to it.

## Fantasy and cards accounts

Players delete their own account from the game: **More > Delete my account** in Fantasy Cricket (cards use the same account). That removes the login, team, picks and
points (`fantasy/fantasy_delete_account.sql` must have been run once in Supabase). An admin can also remove someone
in the game's Admin tab, then delete their login in Supabase > Authentication.

## Notification sign-ups

Kept only while used: a sign-up is deleted when the person turns notifications off, when their phone stops accepting
them, or after 12 months unused. The daily health check (`.github/workflows/health-check.yml`) clears the old ones.

## Database rules

`alerts/push_setup.sql`, `alerts/live_scores_setup.sql`, `alerts/fantasy_reminders.sql` and
`fantasy/fantasy_delete_account.sql` set up the tables and their rules. `alerts/security_check.sql` shows what
visitors can do. Run it after any change and check it against "What it should show" at the top of that file.
