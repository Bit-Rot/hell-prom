# Hell-Prom Game Data Studio

Open [Game Data Studio](https://bit-rot.github.io/hell-prom/dialogue-editor.html).
Search the library by name or ID. Section and record links work with Back and
Forward, and you can middle-click them to open a new tab. Share the address
from the location bar to point someone to the same record. For example,
[Candlewater Combat Banter](https://bit-rot.github.io/hell-prom/dialogue-editor.html?section=combat-banter&record=parish-candlewater)
opens the banter editor for that encounter. Drafts are stored in your browser,
and the person receiving the link sees the published record and their own draft. Encounters and Combat Banter are grouped by
act, then by Normal, Hard, Elite, Boss, and Event. Encounter forms link to their
enemies, events, scripted scenes, and Combat Banter. Drag a formation slot by
its handle to set the combat order, or focus the handle and use Up and Down.
Each slot has an **×** to remove it and a link to the selected enemy. Character
forms link to biographies and pair unlocks. Image pickers list artwork committed
under `assets/`. The enemy editor shows what each starting effect does while you choose it.

## Drafts and records

The Studio saves edits across sections in one browser draft, including incomplete
edits. Use **Review changes** to compare each record with its original version.
Use **Export edits** to back up or share that draft. **Import edits** accepts both
Game Data Studio and Dialogue Studio exports. Existing Dialogue Studio drafts
carry over in the same browser.

Choose a permanent ID when creating or duplicating an enemy, encounter, event,
or standalone scene. Change its display name from the editor. **Disable** keeps
the ID available to old runs and takes the record out of future selection.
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

An encounter can be published with banter disabled. **Enable banter** creates three
slots for each party member. Fill all fifteen slots with distinct lines per
speaker before publishing. For scripted scenes, select a trigger and simulate
run tags, permanent tags, or a completed event. The scene order shows the
winning scene and the other matching candidates. See the [dialogue guide](dialogue.md)
for choices, branches, staging, and campsite priority and conditions.

## Publish

Open **GitHub** in Studio to see the token setup steps. Your account needs
write access to `Bit-Rot/hell-prom`.

1. Open GitHub’s [fine-grained token form](https://github.com/settings/personal-access-tokens/new?name=Hell-Prom+Game+Data+Studio&target_name=Bit-Rot&expires_in=30&contents=write).
   Review the name and set an expiration, such as 30 days.
2. Set **Resource owner** to **Bit-Rot**. Under **Repository access**, choose
   **Only select repositories** and select **hell-prom**.
3. Under **Permissions**, set the **Contents** repository permission to
   **Read and write**. Choose **Generate token**.
4. Copy the token into the **GitHub access token** field in Studio and choose
   **Connect GitHub**.

If you have write access as a collaborator and GitHub does not offer
**Bit-Rot** as the resource owner, create an expiring [classic token](https://github.com/settings/tokens/new)
with only the `public_repo` scope. That scope applies to the public repositories
your account can access. See [GitHub’s documentation on token types](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens#about-personal-access-tokens).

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
