import {normalizeSceneTag} from './dialogue-conditions.mjs';
import {tagConditionTypes} from './gameplay-tags.mjs';
import {recordsIn} from './studio-draft.mjs';

const sections = ['events','encounters','scenes'];
const keyOf = (section,id) => section + '/' + id;
const isText = value => typeof value === 'string' && Boolean(value.trim());
const list = value => Array.isArray(value) ? value : [];

export function buildStoryLinks(snapshot) {
  const nodes = new Map();
  const grants = new Map();
  for (const section of sections) {
    for (const [id,record] of Object.entries(recordsIn(snapshot,section))) {
      const key = keyOf(section,id);
      nodes.set(key,{key,section,id,record,requires:[],grants:[],before:new Map(),after:new Map()});
    }
  }

  function connect(from,to,kind,reason) {
    if (from === to) return;
    const relation = {kind,reason};
    for (const [neighbors,key] of [[from.after,to.key],[to.before,from.key]]) {
      if (!neighbors.has(key)) neighbors.set(key,[]);
      const entries = neighbors.get(key);
      if (!entries.some(entry => entry.kind === kind && entry.reason === reason)) entries.push(relation);
    }
  }

  function read(node,conditions,context) {
    for (const condition of list(conditions)) {
      for (const [kind,tag] of Object.entries(condition ?? {})) {
        if (Object.hasOwn(tagConditionTypes,kind) && isText(tag)) {
          node.requires.push({kind,tag:normalizeSceneTag(tag),context,sources:[]});
        }
      }
    }
  }

  function grant(node,tags,context) {
    for (const value of tags ?? []) {
      if (!isText(value)) continue;
      const tag = normalizeSceneTag(value);
      const fact = {tag,context};
      node.grants.push(fact);
      if (!grants.has(tag)) grants.set(tag,[]);
      grants.get(tag).push({node,fact});
    }
  }

  for (const node of nodes.values()) {
    const {section,record,id} = node;
    if (section === 'events') {
      read(node,record.when,'Availability');
      const completed = 'event-completed:' + id;
      for (const [index,[name,,action,extra]] of record.options.entries()) {
        if (typeof action !== 'string') continue;
        const choice = isText(name) ? name.trim() : 'Choice ' + (index + 1);
        if (action.startsWith('fight:')) {
          const fight = nodes.get(keyOf('encounters',action.slice(6)));
          if (!fight) continue;
          const valid = fight.record.tier === 'event' && fight.record.act === record.act;
          connect(node,fight,valid ? 'Starts fight when chosen' : 'Unavailable fight link',choice);
          if (!valid) continue;
          const context = 'Victory via ' + (record.name || 'Untitled event') + ' · ' + choice;
          const tags = [completed,...(extra?.grantRunTags ?? [])];
          if (!record.retired) grant(fight,tags,context);
          if (!fight.record.retired) grant(node,tags,'Win the fight after choosing ' + choice);
        } else {
          grant(node,extra?.grantRunTags,choice);
          if (action !== 'leave') grant(node,[completed],choice);
        }
      }
    } else if (section === 'encounters') {
      read(node,record.when,'Availability');
      grant(node,record.grantRunTags,'Victory');
    } else {
      read(node,record.trigger.when,'Scene trigger');
      const fight = record.trigger.on === 'battle' && nodes.get(keyOf('encounters',record.trigger.encounter));
      if (fight) connect(fight,node,'Can play at battle start','Scene trigger');
      for (const [index,beat] of record.beats.entries()) {
        const position = 'Beat ' + (index + 1);
        if (beat.type === 'grant') grant(node,[beat.tag],position + ' · Grant');
        for (const entry of [...list(beat.branches),...list(beat.options),...list(beat.variants)]) {
          read(node,entry?.when,entry?.text ? position + ' · ' + entry.text : position);
        }
      }
    }
  }

  for (const node of nodes.values()) {
    for (const check of node.requires) {
      // Authored grants in these records are run-scoped.
      if (!['runTag','notRunTag'].includes(check.kind)) continue;
      for (const {node:source,fact} of grants.get(check.tag) ?? []) {
        check.sources.push(source.key);
        const kind = check.context.startsWith('Beat ') ? 'Checks during dialogue' :
          check.kind === 'runTag' ? 'Can appear later' : 'Blocked when tag is present';
        connect(source,node,kind,fact.context + ' grants ' + check.tag + ' · ' +
          check.context + ' · ' + tagConditionTypes[check.kind]);
      }
    }
  }
  return nodes;
}

export function renderStoryLinks(panel,nodes,section,id,{el,group,hint,recordLink,nameOf,contextOf}) {
  const current = nodes.get(keyOf(section,id));
  const expanded = new Set([...panel.querySelectorAll('details[open]')].map(node => node.dataset.connection));
  const name = node => nameOf(node.section,node.id,node.record) || 'Untitled';
  const label = node => [contextOf(node.section,node.record),node.record.retired && 'Disabled'].filter(Boolean).join(' · ');
  const link = node => recordLink(name(node),node.section,node.id,'');
  const ordered = neighbors => [...neighbors].sort(([a],[b]) => name(nodes.get(a)).localeCompare(name(nodes.get(b))));
  function describe(relations) {
    return group('story-reasons',...relations.map(({kind,reason}) => group('story-reason',
      el('strong',kind),el('span',reason))));
  }
  function side(title,neighbors,direction) {
    const column = group('story-column',el('h4',title));
    if (!neighbors.size) column.append(hint('No linked records.'));
    for (const [key,relations] of ordered(neighbors)) {
      const node = nodes.get(key);
      const card = group('story-card',link(node),el('small',label(node)),describe(relations));
      const connected = group('story-more');
      for (const [heading,links] of [['Before',node.before],['After',node.after]]) {
        for (const [related,reasons] of ordered(links)) {
          if (related === current.key) continue;
          connected.append(group('story-card',el('small',heading),link(nodes.get(related)),describe(reasons)));
        }
      }
      if (connected.childElementCount) {
        const details = el('details');
        details.dataset.connection = direction + key;
        details.open = expanded.has(details.dataset.connection);
        details.append(el('summary','More connections'),connected);
        card.append(details);
      }
      column.append(card);
    }
    return column;
  }
  const card = group('story-card story-current',el('strong',name(current)),el('small',label(current)));
  if (current.requires.length) {
    card.append(el('strong','Tag checks'));
    card.append(...current.requires.map(({kind,tag,context,sources}) =>
      el('small',tagConditionTypes[kind] + ' · ' + tag + ' · ' + context +
        (sources.length ? '' : ' · No linked grant'))));
  }
  if (current.grants.length) {
    card.append(el('strong','Run tags granted'));
    const facts = new Set(current.grants.map(({tag,context}) => context + ' grants ' + tag));
    card.append(...[...facts].map(fact => el('small',fact)));
  }
  panel.replaceChildren(el('h3','Story links'),group('story-layout',
    side('What can lead here',current.before,'before'),
    group('story-column',el('h4',section === 'events' ? 'This event' : 'This encounter'),card),
    side('What this can lead to',current.after,'after')));
}
