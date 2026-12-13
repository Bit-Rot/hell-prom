# Author dialogue

Keep one YAML file per scene under [content/dialogue](../content/dialogue/).
Keep scene, beat, variant, and choice IDs stable across edits. A save keeps its
current beat, resolved path, and revealed history by scene and beat ID.

```yaml
id: check-the-handle
trigger: {on: camp, when: [{party: riley}]}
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

Order the beats as they should play. A line, narration, or grant can use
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

- Triggers are `opening`, `camp`, or `battle`. A battle trigger also needs
  an `encounter` ID. If several scenes match an entry, the first matching
  scene in filename order plays. Camp and battle triggers are checked on
  each entry.
- A `when` list requires every condition to match. `party` checks a character
  ID. `runTag` checks both GameplayTag scopes, and `permanentTag` checks the
  permanent scope.
- Each segment adds its `text` exactly as written. Quote leading spaces
  between phrases. A segment can pause in milliseconds before applying its
  `expressions`, changing `focus`, or playing `sound`. Use `focus: null` to
  clear emphasis. Choose from `neutral`, `happy`, `angry`, and `surprised`.
  Expressions persist through the scene.
- List the cast under `left` and `right`, from the screen edge toward the
  center. The left side fits five characters, facing right. The right side
  fits two, facing left. Put two party members on opposite sides for a
  conversation, or put an enemy on the right using its enemy ID. Enemy
  portraits use their existing encounter art and support focus cues.
- For a random line, give each variant an `id`, optional `when`, and
  `segments`. Include an unconditional variant. The dialogue stream chooses
  once among eligible variants and the run saves its choice.
- Scenes with choices require the player's response. Set `skippable: true`
  on a choice-free scene to allow skipping from the playtest CLI. Skipping
  bypasses later beats and their grants. The campfire grants the lantern
  tag at its last beat. Hurrying or restoring a saved line applies its
  final portrait cues silently.

## Combat remarks

The YAML files under [content/combat-dialogue](../content/combat-dialogue/)
group opening remarks by act, encounter ID, and character ID. Each of the
five characters has three alternatives per encounter. Remarks need to stand
on their own and reflect what the speaker can see at the start of the fight.
Give bosses longer lines with room for the character's personal stakes.
Use the [character bios](characters/README.md) and the
[encounter catalogue](eldritch-encounters.md) as references.

On each entry into a normal, elite, or event fight, the dialogue stream picks
zero, one, or two speakers with chances of 20%, 40%, and 40% respectively.
Bosses always pick two. The game draws distinct party members and picks one
alternative per speaker. These scenes stage the speakers on the left and
reveal the enemies once the fight begins. The save stores both picks at
entry. Keep the three alternatives in the same order when editing their wording.

Write ordinary alternatives as strings. To let a specific alternative recall
an earlier scene, give it `text`, `runTag`, and `taggedText` fields. The tagged
text takes the place of that alternative when the run has the tag. Authored
battle scenes take precedence unless marked `combatFallback: true`, which
keeps the scene available for older saves and replays.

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
