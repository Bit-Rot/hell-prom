# Author dialogue

Open **Dialogue** in [Game Data Studio](https://bit-rot.github.io/hell-prom/editor.html)
to edit scenes, campsite conversations, and Combat Banter. Use **Run preview**
to test the current trigger with a simulated party and tags, or **Preview selected scene**
to read the scene you're editing. In **Scene order**, use the up and down
buttons to move ranked scenes. The editor saves valid drafts in this browser. A draft file can be imported on another device.

## Publish from the Studio

1. Follow the [contributor token setup](game-data-studio.md#publish) for
   **Bit-Rot/hell-prom**. Save the token in your password manager.
2. Paste the token into **GitHub access token** and choose **Connect GitHub**.
   Reloading or closing the tab ends the connection. You can also use
   **Disconnect** in the GitHub dialog.
3. After editing, choose **Publish live** and confirm **Publish to GitHub**.
   The Studio checks your draft against the latest source and commits the
   YAML and game catalogue together. A branch change during publishing
   keeps your draft available for review and retry.
4. The dialog shows a commit link and checks the deployed dialogue catalogue
   on GitHub Pages. It reports when that version is live.
   [GitHub Pages publishing](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Apply a legacy Dialogue Studio export from a checkout

Use **Import edits** in Game Data Studio to open a current Studio export.
The command below applies version 1 Dialogue Studio exports from a checkout.

```sh
npm ci
npm run apply:dialogue -- path/to/hell-prom-dialogue-edits.json
npm test
```

The apply command verifies the draft against the current source, updates the
YAML, and rebuilds the game catalogue. Review and commit those files to publish
the edits. Append `--check` to validate an export before writing files.

## Scene priority

Set a unique whole-number priority within a trigger (and within each encounter
for battle triggers). The game checks ranked scenes from largest to smallest
and plays the first one whose conditions all match. A lower-ranked scene can
provide a fallback. An unranked scene can provide a fallback for an opening,
battle, or victory trigger. Inside a branch, the game checks the rules from
top to bottom and takes the first match.

For example, create two **After victory** scenes. Give the scene for finishing
*Recover the Cloth* priority 20 and the general win scene priority 10. Add a
run-tag condition of `event-completed:parish-recover-the-cloth` to the first
scene. Give the general scene no conditions. In the preview, choose
**Recover the Cloth** under **Completed ? event** to make both scenes eligible.
The event scene wins until you swap their priorities.

| Game fact | When it is available |
| --- | --- |
| `won-this-run` run tag | At final victory, including during an **After victory** scene. |
| `won-a-run` permanent tag | From final victory onward, including on subsequent runs. |
| `event-completed:<event-id>` run tag | After a successful event action or victory in an event fight. Leaving or backing out leaves the tag unset. |

## YAML scenes

Keep each scripted scene in its own YAML file under [content/dialogue](../content/dialogue/).
Keep scene, beat, variant, and choice IDs stable across edits. A save keeps its
current beat, resolved path, and revealed history by scene and beat ID.

```yaml
id: check-the-handle
trigger: {on: camp, when: [{party: max}, {party: riley}]}
priority: 20
skippable: true
cast: {left: [max], right: [riley]}
beats:
  - id: hold
    type: line
    speaker: max
    segments:
      - text: Hold this a second.
      - text: " Did you hear that?"
        pause: 250
        sound: lantern-rattle
        expressions: {riley: surprised}
        focus: riley
  - id: heard
    type: grant
    tag: heard-lantern-rattle
```

Scenes open with every beat collapsed to a summary. Select a beat to open
its fields. Drag a beat by its handle to reorder it, or use Up and Down
while the handle has keyboard focus. Use **+** at the end of the list
to pick a beat type and append it. A line, narration, or grant can use
`next` to jump to a specific beat. The last beat falls through to the end.
An `end` beat provides an explicit jump target. Jumps must form an acyclic
path through the scene.

| Beat | Fields |
| --- | --- |
| `line` | A cast member as `speaker` and either `segments` or `variants`. |
| `narration` | Either `segments` or `variants`. |
| `branch` | Ordered `branches` with `when` and `to`. The first match wins. End with one unconditional branch. |
| `choice` | Ordered `options` with `id`, `text`, optional `when`, and `to`. Include at least one unconditional option. |
| `grant` | A `tag` written to the run scope. |
| `end` | Ends the scene. |

- Triggers are `opening`, `camp`, `battle`, and `victory`. A battle trigger also needs
  an `encounter` ID. Use `victory` for the end of a completed run. Unranked
  opening, battle, and victory scenes fall back to file order. Camp and
  battle triggers are checked on each entry.
- Use **+** at the end of the conditions list to choose a condition type.
  A `when` list requires every condition to match. `party` checks a character
  ID. `runTag` checks both GameplayTag scopes, `notRunTag` requires the tag to
  be absent from both scopes. `permanentTag` and `notPermanentTag` check only
  the permanent scope for presence or absence, respectively.
- Use **+** under a segment’s **Staging cues** to choose **Change expression**, **Sound**,
  **Focus**, or **Pause**. Add a change for each character who needs a new
  expression. Each segment can also have one sound, focus, and pause.
  Each segment adds its `text` exactly as written. Quote leading spaces
  between phrases. A segment can pause in milliseconds before applying its
  `expressions`, changing `focus`, or playing `sound`. Use `focus: null` to
  clear emphasis. Choose from `neutral`, `happy`, `angry`, and `surprised`.
  Expressions persist through the scene.
- List the cast under `left` and `right`, from the screen edge toward the
  center. The left side fits five characters, facing right. The right side
  fits two, facing left. Put two party members on opposite sides for a
  conversation, or put an enemy on the right using its enemy ID. Enemy
  portraits use their existing encounter art and support focus cues.
  Every playable character in the cast must be in the party for the scene
  to trigger. Use `cast: {}` for narration without portraits, as in the
  [small-party opening](../content/dialogue/small-party.yml).
- For a random line, give each variant an `id`, optional `when`, and
  `segments`. Include an unconditional variant. The dialogue stream chooses
  once among eligible variants and the run saves its choice.
- Scenes with choices require the player's response. Set `skippable: true`
  on a choice-free scene to allow skipping from the playtest CLI. Skipping
  bypasses later beats and their grants. The campfire grants the lantern
  tag at its last beat. Hurrying or restoring a saved line applies its
  final portrait cues silently.

## Campsite scenes

Every campsite scene appears under **Campsite** in the scene library and needs
its own priority. On entry, the highest-priority scene whose conditions all
match plays. Party member conditions gate who must be present. Run and
permanent tag conditions gate what must have happened.

Choose **Play once per run** to add a **Run tag absent** condition and a first
beat that grants the same `scene-completed:<scene-id>` tag. The scene becomes
ineligible as soon as it starts, even if the player skips the dialogue.
To try the next eligible scene in **Run preview**, add that tag to
**Simulated run → Run tags**.

The existing pair conversations use both cast members as party conditions
and each scene's own seen tag. To make an event callback take precedence,
give it a higher priority, add the event's completion tag, and use
**Play once per run** if it should only interrupt the other scenes once.
The same scene can use branches or choices based on additional conditions.

## Combat Banter

The YAML files under [content/combat-dialogue](../content/combat-dialogue/)
group opening remarks by act, encounter ID, and character ID. Each character
can have any number of distinct lines, including an empty list. Remarks need to stand
on their own and reflect what the speaker can see at the start of the fight.
Give bosses longer lines with room for the character's personal stakes.
Use the [character bios](characters/README.md) and the
[encounter catalogue](eldritch-encounters.md) as references.

On each entry into a normal, elite, or event fight, the dialogue stream picks
zero, one, or two speakers with chances of 20%, 40%, and 40% respectively.
Bosses pick up to two. The game draws distinct party members who have at
least one eligible line and picks one eligible alternative per speaker. These scenes stage the
speakers on the left and reveal the enemies once the fight begins. The save
keeps the selected lines so an in-progress fight can resume after a banter edit.

Write ordinary alternatives as strings. In **Requires teammates**, check each
character a line needs in addition to its speaker. For a line about all five,
check the other four. In YAML, use `text` and a list such as
`when: [{party: max}, {party: riley}]`. Both teammates must be present.
These conditions also apply to the callback.

To let a specific alternative recall
an earlier scene, give it `text`, `runTag`, and `taggedText` fields. The tagged
text takes the place of that alternative when the run has the tag. The highest
priority eligible battle scene plays first. The game rolls for banter only when
no authored scene matches. Candlewater requires Ryan and Mirlande. With both
present, Mirlande's lines branch on the lantern tag. Otherwise the game rolls
for ordinary banter.

Install development dependencies with `npm ci`. Run
`npm run build:dialogue` after editing YAML and commit the resulting
[dialogue-scenes.mjs](../dialogue-scenes.mjs). `npm test` checks the generated
module against the YAML and runs the rules tests. GitHub Pages serves the
generated module directly.

To preview an authored choice without adding it to the game, pass a YAML scene
through `--dialogue-fixture` in the [direct CLI](playtest.md). The
[choice fixture](../test/fixtures/dialogue-choice.yml) demonstrates both
outcomes and the unconditional fallback.

See the [YAML parser documentation](https://eemeli.org/yaml/) and
[Yarn Spinner's line-group pattern](https://docs.yarnspinner.dev/write-yarn-scripts/scripting-fundamentals/line-groups).
