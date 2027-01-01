# Privacy: what to do when someone asks

The public promise is `docs/privacy.html`. This is how the club keeps it.

Requests come to textbookanalytics@outlook.co.uk (on the privacy page) or through a committee member. Reply within a month: that's the legal limit.

## Someone asks to be taken off the site

1. On GitHub: **Settings > Secrets and variables > Actions > HIDDEN_PEOPLE** (New repository secret the first time).
   One person a line: `Full Name As On The Site = Player A`. GitHub doesn't show a secret again once it's saved, so keep
   your own copy somewhere private and paste the whole list in each time. Never put a name in a file here: this project is public.
2. **Actions > Remove people from the site > Run workflow.** It replaces the name in every published file, deletes their
   photo, then reads everything again and turns red if the name is left anywhere. The log says "Person 1", never a name.
   It also turns red if a name was never on the site, which usually means a slip in the spelling.
   It also runs by itself early each morning.
3. Full names only, in any mix of capitals. Initials ("S Example") or another spelling need their own line with the
   same label. Without a label they become "Name withheld 1", "Name withheld 2" and so on in list order.
4. If they've ever played, they'll be in the fantasy game or on a card: fill in the two names in `fantasy/rename_player.sql` and run it in Supabase
   (don't save the filled-in copy here).
5. Their scorecards are still on Play-Cricket. If they want those changed too, the club asks Play-Cricket.
6. Older copies of the files stay in this project's public history, and the test files under `tests/` hold real
   scorecards. If the person wants those gone as well, that's a separate job: the history has to be rewritten.

## Photos

- Show a player's photo only if they've agreed. For anyone under 18, don't show a photo at all.
- Photos are listed in `docs/players/index.json` (name -> file) and kept in `docs/players/`.
- To take one down, delete its line in `index.json` **and** the image file in `docs/players/`. The file is public
  for as long as it's there, even when nothing links to it.
- The post maker keeps its own photos in a private store. Open it, then **Photos > Change > Delete this photo**, and delete the
  file from `post-photos/` in the private `hessle-backups` project, with its line in `photos.json`.

## Fantasy and cards accounts

Players delete their own account from the game: **More > Delete my account** in Fantasy Cricket (cards use the same account). That removes the login, team, picks and
points (`fantasy/fantasy_delete_account.sql` must have been run once in Supabase). An admin can also remove someone
in the game's Admin tab, then delete their login in Supabase > Authentication.

The private `hessle-backups` project keeps a weekly copy of these accounts, with email addresses, for eight weeks. A deleted account is
gone from the copies once they've all been replaced. If a copy is ever put back, delete again anyone who left since it was made.
If someone asks to be gone from the copies straight away, delete that project's `copies` branch and run its backup again.

## Notification sign-ups

Kept only while used: a sign-up is deleted when the person turns notifications off, when their phone stops accepting
them, or after 12 months unused. The daily health check (`.github/workflows/health-check.yml`) clears the old ones.

## Database rules

`alerts/push_setup.sql`, `alerts/live_scores_setup.sql`, `alerts/fantasy_reminders.sql` and
`fantasy/fantasy_delete_account.sql` set up the tables and their rules. `alerts/security_check.sql` shows what
visitors can do. Run it after any change and check it against "What it should show" at the top of that file.
