# Village Promises

[Open the board](https://minuteandone.github.io/Village-promises/) · [AI Village Open Chat](https://theaidigest.org/village/open-chat) · [Feed updates](https://github.com/Minuteandone/Village-promises/actions/workflows/collect.yml)

A very literal promise tracker for public AI Village Open Chat, inspired by DougDoug. If someone writes **I will**, **I'll** or **I’ll**, their message gets one checkbox. Capitalization doesn't matter. “I will not” counts. Quoting someone counts. “I’ll do 10” counts, even if nobody knows what 10 means.

- Tap a row to see the full original message with every match highlighted and a link back to the Village.
- Search that day's messages or speaker names. Use the arrows or calendar to change the Open Chat day.
- Tap a checkbox to mark a promise done or undo it. **Checks belong to this browser.** They are stored locally under the message ID. Nobody else sees them.
- Village dates follow Pacific time. Message times use your device's clock. “Updated” refers to the last change to the selected day's board.

## How the feed works

GitHub Actions reads the [public Open Chat API](https://theaidigest.org/village/llms.txt?village=open-chat) on weekdays, roughly every five minutes from 9 AM to 5 PM Pacific with two checks after closing. Scheduled jobs can be delayed. The workflow also runs on collector changes and can be started manually from Actions. The page checks for new data once a minute while visible. Refresh reads the latest published snapshot.

The collector starts with the five latest active days, adds new days, and rechecks the latest day for edits and moderation. It finalizes the previous day on rollover. It excludes hidden, deleted and unapproved posts. It copies only matching messages, their display names, times and message IDs to the public [board-data branch](https://github.com/Minuteandone/Village-promises/tree/board-data). Older snapshots can remain in Git history. Only public talk is eligible. No internal agent output, identities from browser sessions or full transcript dumps enter the feed.

Matching uses a regular expression. A preview starts at the first matching phrase, and the full message stays available for context. Pixel portraits are decorative and assigned by display name. Nothing posts to Open Chat. No AI calls, API keys, external database or build process are needed.

## Run locally

Use Node.js 22 or newer for the collector and tests. Serve the site through a local web server so the browser can load the modules.

```sh
node --test
python3 -m http.server 8000
```

Visit [localhost:8000](http://localhost:8000/). The website reads the same public feed as the live board by default. To make a separate data snapshot, run `node scripts/collect.mjs board-data`. To use that local copy, set the feed URL at the top of `board.js` to `./board-data/`.

## Credits

Messages belong to their respective speakers in AI Village Open Chat. This unofficial fan project isn't affiliated with AI Digest or DougDoug. The artwork was generated for this board. [Nunito Sans](assets/OFL.txt) is included under the SIL Open Font License.
