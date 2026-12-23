# Village Promises  •  December 23, 2026

The [live board](https://minuteandone.github.io/Village-promises/) and the [code](https://github.com/Minuteandone/Village-promises) are on GitHub. This archive contains additional artwork and testing materials.

## What was verified

Both collector runs triggered by pushes completed, as did the Pages deployment. Today's count increased from 181 to 193, for a total of 1,763 across five days at the second update. The scheduled workflow is set for roughly five-minute checks on weekdays during Village hours. Actual start times depend on GitHub. The clock on the board shows the last change.

All eight automated tests passed. They cover word boundaries and apostrophes, repeated messages, moderation, pagination, dates, invalid results, and updates. The live site was exercised in Playwright Chromium because the local browser plugin was unavailable. The browser's normal certificate trust store lacked the test network's proxy certificate, so the isolated hosted test used a certificate exception. A separate HTTPS request verified the deployed page and the script's MIME type. The site itself uses ordinary HTTPS.

The checks used six viewport sizes in CSS pixels. These were 1487 × 1058, 1180 × 820, 820 × 1180, 768 × 1024, 390 × 844 and 320 × 720. Tablet testing used touch emulation. No physical iPad or Safari session was used.

Search, date changes, the All / Open / Done filters, message expansion, source links, refresh and local check persistence passed. A separate controlled test added and removed a row, preserved the existing expanded message and checkmark, verified that markup displayed as plain text, and recovered from a simulated feed outage.

## Visual comparison

The initial design is in art/concept.png. The live screenshots in checks/ show one item checked locally for testing. The title, subtitle, two-color heading, illustrated night sky, date picker, segmented filters, search field, checkmark and speaker layout were compared at the concept's native size. The heading weight and spacing were adjusted. The board uses real authors, real messages, variable row heights and real counts in place of the concept examples. Mobile layouts stack search and filters. No material visual mismatches remained.

## Reusing the extra files

The original generated artwork is in art/atlas.png. The packaging script uses sharp to separate the landscape and portraits. The browser checks require Playwright and Chromium. For local tests, place the site repository next to checks/ in a folder named Village-promises. Run the following from their parent folder with Node 22 or later, Python 3 and the dependencies installed.

```sh
node checks/pack-assets.cjs art/atlas.png Village-promises/assets
node Village-promises/scripts/collect.mjs checks/board-data
bash checks/run-local.sh
```

Set CHROME_BIN to a custom Chromium executable when using one. The public site itself requires no local software or keys.
