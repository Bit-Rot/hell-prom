import {removeLegacyCombatFallback} from './dialogue-conditions.mjs';
import {castLimits, dialogueSounds, expressions} from './dialogue.mjs';
import {encounters as publishedEncounters, foes as publishedFoes} from './encounters.mjs';
import {playableIds} from './roster.mjs';
import {validateDisplayNames,withSceneName} from './studio-names.mjs';

const idPattern = /^[a-z][a-z0-9-]*$/;
export const hasText = value => typeof value === 'string' && !!value.trim();
export const mapping = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const nonempty = value => Array.isArray(value) && value.length > 0;

export function validateScene(scene, source = 'scene', {
  encounters = publishedEncounters, foes = publishedFoes, events,
} = {}) {
  const require = (condition, message) => {
    if (!condition) throw new Error(source + ': ' + message);
  };
  const fields = (data, keys, label) => {
    require(mapping(data), label + ' must be a mapping');
    for (const key of Object.keys(data)) require(keys.includes(key), label + ' has unknown field ' + key);
  };
  const identifier = (id, label) => require(typeof id === 'string' && idPattern.test(id), 'invalid ' + label);
  const list = (items, label) => require(nonempty(items), label + ' must be a nonempty list');
  const ids = (items, label) => {
    list(items, label);
    const seen = new Set();
    for (const item of items) {
      identifier(item?.id, label + ' ID');
      require(!seen.has(item.id), 'duplicate ' + label + ' ID ' + item.id);
      seen.add(item.id);
    }
    return seen;
  };
  const conditions = when => {
    if (when === undefined) return;
    list(when, 'when');
    for (const condition of when) {
      fields(condition, ['party', 'runTag', 'notRunTag', 'permanentTag', 'notPermanentTag'], 'condition');
      require(Object.keys(condition).length === 1, 'condition needs exactly one test');
      if ('party' in condition) require(playableIds.includes(condition.party), 'unknown party member ' + condition.party);
      else {
        const tag = Object.values(condition)[0];
        require(hasText(tag), 'condition needs a tag');
        if (events && tag.startsWith('event-completed:')) {
          const id = tag.slice('event-completed:'.length);
          require(Object.hasOwn(events,id) && (scene.retired || !events[id].retired), 'unknown or disabled event ' + id);
        }
      }
    }
  };

  scene = withSceneName(removeLegacyCombatFallback(scene));
  fields(scene, ['id', 'name', 'trigger', 'skippable', 'priority', 'cast', 'beats', 'retired'], 'scene');
  identifier(scene.id, 'scene ID');
  require(hasText(scene.name), 'display name must be non-empty');
  require(scene.retired === undefined || scene.retired === true, 'retired must be true');
  fields(scene.trigger, ['on', 'encounter', 'when'], 'trigger');
  const {on, encounter, when} = scene.trigger;
  require(['opening', 'camp', 'battle', 'victory'].includes(on), 'unknown trigger ' + on);
  require(on === 'battle' ? Object.hasOwn(encounters, encounter) : encounter === undefined, 'invalid trigger encounter');
  if (on === 'battle') require(scene.retired || !encounters[encounter].retired, 'active scene references disabled encounter ' + encounter);
  conditions(when);
  require((scene.priority === undefined && on !== 'camp') || Number.isSafeInteger(scene.priority),
    'priority must be a whole number');
  require(scene.skippable === undefined || typeof scene.skippable === 'boolean', 'skippable must be a boolean');
  fields(scene.cast, Object.keys(castLimits), 'cast');
  for (const [side, members] of Object.entries(scene.cast)) {
    require(Array.isArray(members) && members.length <= castLimits[side],
      'cast ' + side + ' must list up to ' + castLimits[side] + ' characters outside to inside');
  }
  const cast = Object.values(scene.cast).flat();
  require(new Set(cast).size === cast.length &&
    cast.every(id => typeof id === 'string' && (playableIds.includes(id) || Object.hasOwn(foes, id))), 'invalid cast');
  require(scene.retired || cast.every(id => !foes[id]?.retired), 'active scene casts a disabled enemy');
  const beatIds = ids(scene.beats, 'beat');
  const edges = new Map();
  const target = (id, label) => require(beatIds.has(id), label + ' references unknown beat ' + id);

  function checkSegments(segments) {
    list(segments, 'segments');
    for (const segment of segments) {
      fields(segment, ['text', 'expressions', 'focus', 'pause', 'sound'], 'segment');
      require(hasText(segment.text), 'segment needs text');
      require(segment.focus === undefined || segment.focus === null || cast.includes(segment.focus), 'focus must be in the cast or null');
      require(segment.sound === undefined || Object.hasOwn(dialogueSounds, segment.sound), 'unknown sound ' + segment.sound);
      require(segment.pause === undefined || (Number.isInteger(segment.pause) &&
        segment.pause >= 0 && segment.pause <= 5000), 'pause must be between 0 and 5000 ms');
      if (segment.expressions !== undefined) {
        fields(segment.expressions, cast, 'expressions');
        for (const [id, expression] of Object.entries(segment.expressions)) {
          require(expressions.includes(expression), 'unknown expression ' + expression);
          require(playableIds.includes(id) || expression === 'neutral', id + ' uses its neutral encounter art');
        }
      }
    }
  }

  for (const [index, beat] of scene.beats.entries()) {
    const label = 'beat ' + beat.id;
    const next = beat.next ?? scene.beats[index + 1]?.id;
    const base = ['id', 'type'];
    if (beat.next !== undefined) target(beat.next, label);
    switch (beat.type) {
      case 'line':
      case 'narration':
        fields(beat, [...base, 'next', 'segments', 'variants', ...(beat.type === 'line' ? ['speaker'] : [])], label);
        if (beat.type === 'line') require(cast.includes(beat.speaker), label + ' speaker must be in the cast');
        if (beat.variants === undefined) checkSegments(beat.segments);
        else {
          require(beat.segments === undefined, label + ' needs segments or variants');
          ids(beat.variants, 'variant');
          for (const variant of beat.variants) {
            fields(variant, ['id', 'when', 'segments'], 'variant');
            conditions(variant.when);
            checkSegments(variant.segments);
          }
          require(beat.variants.some(variant => variant.when === undefined), label + ' needs an unconditional variant');
        }
        break;
      case 'branch':
        fields(beat, [...base, 'branches'], label);
        list(beat.branches, label + ' branches');
        for (const branch of beat.branches) {
          fields(branch, ['when', 'to'], 'branch');
          conditions(branch.when);
          target(branch.to, label);
        }
        require(beat.branches.at(-1).when === undefined &&
          beat.branches.slice(0, -1).every(branch => branch.when !== undefined), label + ' needs one final unconditional branch');
        break;
      case 'choice':
        fields(beat, [...base, 'options'], label);
        require(!scene.skippable, label + ' cannot be included in a skippable scene');
        ids(beat.options, 'choice');
        for (const option of beat.options) {
          fields(option, ['id', 'text', 'when', 'to'], 'option');
          require(hasText(option.text), 'option needs text');
          conditions(option.when);
          target(option.to, label);
        }
        require(beat.options.some(option => option.when === undefined), label + ' needs an unconditional choice');
        break;
      case 'grant':
        fields(beat, [...base, 'next', 'tag'], label);
        require(hasText(beat.tag), label + ' needs a run tag');
        break;
      case 'end':
        fields(beat, base, label);
        break;
      default: throw new Error(source + ': ' + label + ' has unknown type ' + beat.type);
    }
    edges.set(beat.id, (beat.options ?? beat.branches)?.map(option => option.to) ??
      (beat.type !== 'end' && next ? [next] : []));
  }
  const visited = new Set();
  function visit(id, path) {
    require(!path.has(id), 'cycle at beat ' + id);
    if (visited.has(id)) return;
    path.add(id);
    for (const next of edges.get(id)) visit(next, path);
    path.delete(id);
    visited.add(id);
  }
  visit(scene.beats[0].id, new Set());
  require(visited.size === beatIds.size, 'unreachable beats: ' + [...beatIds].filter(id => !visited.has(id)).join(', '));
  return scene;
}

export function validateDialogueScenes(scenes, context) {
  const ids = new Set();
  const priorities = new Set();
  const names = [];
  for (const source of scenes) {
    const scene = validateScene(source, source?.id ?? 'scene',context);
    names.push(scene.name);
    const {id, trigger, priority} = scene;
    if (ids.has(id)) throw new Error('Duplicate scene ID ' + id);
    ids.add(id);
    if (priority === undefined || scene.retired) continue;
    const group = [trigger.on, trigger.encounter ?? '', priority].join('/');
    if (priorities.has(group)) throw new Error(id + ': priority ' + priority + ' is already used for this trigger');
    priorities.add(group);
  }
  validateDisplayNames(names,'Dialogue scenes');
}

export function validateCombatPool(pool, label) {
  if (!mapping(pool) || Object.keys(pool).length !== playableIds.length ||
      !playableIds.every(speaker => Object.hasOwn(pool, speaker))) {
    throw new Error(label + ' must list all five playable characters');
  }
  for (const [speaker, lines] of Object.entries(pool)) {
    if (!Array.isArray(lines)) throw new Error(label + ' needs a list of banter lines for ' + speaker);
    const texts = lines.map(line => {
      if (hasText(line)) return line;
      if (!mapping(line) || !Object.keys(line).every(key => ['text','when','runTag','taggedText'].includes(key))) return null;
      if (line.when !== undefined && (!nonempty(line.when) || !line.when.every(condition =>
          mapping(condition) && Object.keys(condition).length === 1 && playableIds.includes(condition.party)))) {
        throw new Error(label + ' needs valid party conditions for ' + speaker);
      }
      if ('runTag' in line || 'taggedText' in line) {
        if (!hasText(line.runTag) || !hasText(line.taggedText)) return null;
      }
      return line.text;
    });
    if (!texts.every(hasText) || new Set(texts).size !== texts.length) {
      throw new Error(label + ' needs distinct, non-empty lines for ' + speaker);
    }
  }
}
