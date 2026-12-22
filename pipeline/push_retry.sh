#!/usr/bin/env bash
# Save the bot's commit to the site. The results, league and live-score jobs each save on their own schedule, so
# another may have saved a moment earlier: pull theirs, put ours on top, try again (up to 5 times, waiting a bit
# longer each time). Each job writes different files, so the rebase never needs a person.
# Used by update-data.yml, update-league.yml and watch-live.yml. PUSH_TRIES and PUSH_WAIT are for the tests.
set -u
tries="${PUSH_TRIES:-5}"
wait="${PUSH_WAIT:-7}"
for i in $(seq 1 "$tries"); do
  if git pull --rebase --autostash -q && git push -q; then
    echo "Saved to the site (try $i)."
    exit 0
  fi
  git rebase --abort >/dev/null 2>&1 || true
  echo "Save try $i didn't go through (another job probably saved first). Trying again."
  sleep $((i * wait))
done
echo "Couldn't save after $tries tries."
exit 1
