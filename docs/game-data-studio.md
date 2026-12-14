# Hell-Prom Game Data Studio

Open [Game Data Studio](https://bit-rot.github.io/hell-prom/editor.html).
Search the library by display name. Section and record links work with Back and
Forward, and you can middle-click them to open a new tab. Share the address
from the location bar to point someone to the same record. For example,
[Candlewater Combat Banter](https://bit-rot.github.io/hell-prom/editor.html?section=combat-banter&record=parish-candlewater)
opens the banter editor for that encounter. Drafts are stored in your browser,
and the person receiving the link sees the published record and their own draft. Encounters and Combat Banter are grouped by
act, then by Normal, Hard, Elite, Boss, and Event. Encounter forms link to their
enemies, events, scripted scenes, and Combat Banter. Formation cards show
enemy portraits and names in combat order. Select **Add enemy** or click a
portrait to choose an enemy. Drag a card by its handle to reorder it, or focus
the handle and use Left and Right. Each card has an **×** to remove it and a
link to the enemy page. Character
forms link to biographies and pair unlocks. The enemy editor shows what each
starting effect does while you choose it. Open **Game Settings** to edit
campaign balance, progression, rewards, and shop settings.

Use **Upload portrait** to choose an image from your device. The editor previews
it and saves it with the draft, including in exported edits. It converts the
image to a still WebP and scales it to at most 1024 pixels on its longest side.
Publishing commits the portrait with the enemy record.

## Drafts and records

The Studio saves edits across sections in one browser draft, including incomplete
edits. Use **Review changes** to compare each record with its original version.
Use **Export edits** to back up or share that draft. **Import edits** accepts both
Game Data Studio and Dialogue Studio exports. Existing Dialogue Studio drafts
carry over in the same browser.

Enter a display name when creating or duplicating an enemy, encounter, event,
or scene. Names are required and must be unique within each record type. You can
change a display name at any time. Studio assigns the permanent ID at creation,
so existing links and references continue to work after a rename. Move labels
are unique within an enemy. Dialogue branches still use beat IDs for routing.
Pair unlock labels come from the two character names, and Combat Banter uses the
encounter name.

**Disable** keeps the record available to old runs and takes it out of future selection.
Resolve references from enabled records before publishing. Use **Enable** to
bring the record back.

Under **Availability**, use **+** to add tag conditions. Every condition must
match before the encounter can be drawn or started from an event. Run-tag checks
also see permanent tags. Permanent-tag checks look only at the permanent scope.
Keep at least one enabled encounter without conditions in each Normal, Hard,
Elite, and Boss pool so the campaign can progress.

Under **Victory tags**, use **+** to add the run tags a win grants. Other
encounters and dialogue can use those tags immediately, including in final
victory dialogue.

**Story links** on encounters, events, dialogue scenes, and Combat Banter shows
a top-to-bottom graph of the current draft. Branches can rejoin at a single record. Follow a record link to
center the graph on it, or choose **Show more steps** to see more of its
connections. Expand a connection label to see the choice, outcome, or tag
behind it. A choice can start a fight directly. A tag can make another record
eligible for a later draw or block it while the tag is present.

An event's **Availability** conditions control whether the whole question-mark
event can be drawn. Use **Tags granted** within a choice to grant run tags when
it resolves. Choices that open a reward or deck picker grant tags after the
player confirms a selection. Fight choices grant tags on victory.

**Enable banter** starts an empty list for each character. Add or remove as
many lines as needed. Characters with empty lists sit out the banter draw.
Use the encounter node in **Story links** to return from Combat Banter to the
encounter. For scripted scenes, select a trigger and simulate
run tags, permanent tags, or a completed event. The scene order shows the
winning scene and the other matching candidates. See the [dialogue guide](dialogue.md)
for choices, branches, staging, and campsite priority and conditions.

## Publish

As a contributor, accept your GitHub invitation and make sure your account has
write access to `Bit-Rot/hell-prom`. Open **GitHub** in Studio to see the setup
steps.

1. Open GitHub’s [classic token form](https://github.com/settings/tokens/new).
   Name the token **Hell-Prom Studio** and choose an expiration, such as 30 days.
2. Under **Select scopes**, check only `public_repo`. That scope applies to the
   public repositories your account can access.
3. Choose **Generate token**. **Save the token in your password manager before
   leaving GitHub.** GitHub shows the value once.
4. Paste the token into **GitHub access token** in Studio and choose
   **Connect GitHub**.

The GitHub connection lasts until you reload or close the tab. Choose
**Publish live** when you’re ready. The editor loads the latest `main` and
merges records that other authors have left alone.
If both authors changed the same record, the publisher names the affected ID.
Review the latest record and reconcile those edits before retrying.

The publisher validates the combined catalogue and commits source and runtime
files together. It keeps your draft through validation errors and deployment
delays. When GitHub Pages serves the verified file contents, the editor shows
**Live** and clears the published changes. Use **Check live site** if Pages
takes longer to deploy.

## Source files and CLI

- `content/enemies.json` holds the enemy and encounter catalogue, including ordered
  moves, stable move IDs, and formations.
- `content/game-data.json` holds the character roster, card and relic catalogues,
  status displays, events, and progression, rewards, shop, and campaign tuning.
- `content/dialogue/` holds scene YAML. `content/combat-dialogue/` holds remark pools.
- The engine owns card and relic effects and event actions. The data build validates
  the supported actions and references.

After editing the source directly, run the same validation and generators as the
publisher.

```sh
npm ci
npm run build:data
npm run check:data
npm test
```

Run the Chromium workflow with a local Chromium and Playwright installation.

```sh
CHROME_BIN=/path/to/chromium PLAYWRIGHT_CORE=/path/to/playwright-core node test/studio-browser.mjs
```
