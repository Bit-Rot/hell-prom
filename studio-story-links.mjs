import {normalizeSceneTag} from './dialogue-conditions.mjs';
import {tagConditionTypes} from './gameplay-tags.mjs';
import {layoutStoryGraph,drawStoryConnections} from './studio-story-graph.mjs';
import {recordsIn} from './studio-draft.mjs';

const sections = ['events','encounters','scenes'];
const dialogueStyle = ['dialogue','💬'];
const nodeStyles = {
  events:['event','❓'],
  encounters:['encounter','⚔️'],
  scenes:dialogueStyle,
  combat:dialogueStyle,
};
const keyOf = (section,id) => section + '/' + id;
const isText = value => typeof value === 'string' && Boolean(value.trim());
const list = value => Array.isArray(value) ? value : [];

export function buildStoryLinks(snapshot,openCombat) {
  const nodes = new Map();
  const grants = new Map();
  function add(section,id,record) {
    const key = keyOf(section,id);
    nodes.set(key,{key,section,id,record,requires:[],grants:[],before:new Map(),after:new Map()});
  }
  for (const section of sections) {
    for (const [id,record] of Object.entries(recordsIn(snapshot,section))) {
      add(section,id,record);
    }
  }

  const pools = snapshot.combatDialogue ?? {};
  for (const id of new Set([...Object.keys(pools),...(openCombat ? [openCombat.id] : [])])) {
    const encounter = nodes.get(keyOf('encounters',id))?.record ??
      (id === openCombat?.id ? openCombat.encounter : undefined);
    if (encounter) add('combat',id,{
      ...encounter,name:(encounter.name || 'Untitled encounter') + ' Combat Banter',
      retired:encounter.retired || !pools[id],
    });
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

  function read(node,conditions,context,duringDialogue = false) {
    for (const condition of list(conditions)) {
      for (const [kind,tag] of Object.entries(condition ?? {})) {
        if (Object.hasOwn(tagConditionTypes,kind) && isText(tag)) {
          node.requires.push({kind,tag:normalizeSceneTag(tag),context,duringDialogue,sources:[]});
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
    } else if (section === 'combat') {
      const encounter = nodes.get(keyOf('encounters',id));
      if (encounter) connect(encounter,node,'Fallback dialogue','Can play when no scripted battle scene matches');
      for (const [speaker,lines] of Object.entries(pools[id] ?? {})) {
        const name = snapshot.gameData.characters?.[speaker]?.name ?? speaker;
        for (const [index,line] of lines.entries()) {
          if (line?.runTag) read(node,[{runTag:line.runTag}],name + ' · Banter line ' + (index + 1),true);
        }
      }
    } else {
      read(node,record.trigger.when,'Scene trigger');
      const fight = record.trigger.on === 'battle' && nodes.get(keyOf('encounters',record.trigger.encounter));
      if (fight) connect(fight,node,'Can play at battle start','Scene trigger');
      for (const [index,beat] of record.beats.entries()) {
        const position = 'Beat ' + (index + 1);
        if (beat.type === 'grant') grant(node,[beat.tag],position + ' · Grant');
        for (const entry of [...list(beat.branches),...list(beat.options),...list(beat.variants)]) {
          read(node,entry?.when,entry?.text ? position + ' · ' + entry.text : position,true);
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
        const kind = check.duringDialogue ? 'Checks during dialogue' :
          check.kind === 'runTag' ? 'Can appear later' : 'Blocked when tag is present';
        connect(source,node,kind,fact.context + ' grants ' + check.tag + ' · ' +
          check.context + ' · ' + tagConditionTypes[check.kind]);
      }
    }
  }
  return nodes;
}

const observers = new WeakMap();

export function disposeStoryLinks(panel) {
  if (!panel) return;
  observers.get(panel)?.disconnect();
  observers.delete(panel);
}

export function renderStoryLinks(panel,nodes,section,id,ui) {
  const {el,group,hint,recordLink,nameOf,contextOf} = ui;
  const current = nodes.get(keyOf(section,id));
  const name = node => nameOf(node.section,node.id,node.record) || 'Untitled';
  const compare = (a,b) => name(nodes.get(a)).localeCompare(name(nodes.get(b))) || a.localeCompare(b);
  const depth = Number(panel.dataset.depth) || 2;
  const expanded = new Set([...panel.querySelectorAll('details[open]')].map(node => node.dataset.connection));
  const previous = panel.querySelector('.story-viewport');
  const previousFocus = previous?.querySelector('.story-current');
  const position = previousFocus && {
    left:previous.scrollLeft - previousFocus.offsetLeft,
    top:previous.scrollTop - previousFocus.offsetTop,
  };
  const {rows,links,more} = layoutStoryGraph(nodes,current.key,depth,compare);
  const cards = new Map();
  const stage = group('story-stage');
  stage.style.setProperty('--story-columns',Math.max(...rows.map(row => row.length)));
  const canvas = el('canvas',undefined,'story-lines');
  canvas.setAttribute('aria-hidden','true');
  stage.append(canvas);

  function cardFor(node) {
    const focused = node === current;
    const label = [contextOf(node.section,node.record),node.record.retired && 'Disabled'].filter(Boolean).join(' · ');
    const [kind,emoji] = nodeStyles[node.section] ?? ['other','🔗'];
    const icon = el('span',emoji,'story-icon');
    icon.setAttribute('aria-hidden','true');
    const title = focused ? el('strong') : recordLink('',node.section,node.id,'');
    title.className = 'story-title';
    title.append(icon,el('span',name(node)));
    const card = group('story-card' + (focused ? ' story-current' : ''),title,el('small',label));
    if (focused) card.setAttribute('aria-current','true');
    card.dataset.storyNode = node.key;
    card.dataset.storyKind = kind;
    for (const {from,reasons,returns} of links.filter(link => link.to === node.key)) {
      const details = el('details',undefined,'story-reason');
      details.dataset.connection = from + '→' + node.key;
      details.open = expanded.has(details.dataset.connection);
      const source = nodes.get(from);
      const kinds = [...new Set(reasons.map(({kind}) => kind))];
      const summary = el('summary');
      for (const kind of kinds) summary.append(el('span',kind,'story-relation'));
      if (returns) summary.append(el('span','Return link','story-return'));
      summary.append(el('small',name(source)));
      details.append(summary,...reasons.map(({reason}) => el('small',reason,'story-reason-detail')));
      card.append(details);
    }
    cards.set(node.key,card);
    return card;
  }

  for (const row of rows) stage.append(group('story-row',...row.map(key => cardFor(nodes.get(key)))));
  const viewport = group('story-viewport',stage);
  viewport.tabIndex = 0;
  viewport.setAttribute('role','region');
  viewport.setAttribute('aria-label','Story dependency graph');

  const info = el('details',undefined,'story-facts');
  info.dataset.connection = 'facts';
  info.open = expanded.has('facts');
  info.append(el('summary','Tags on this record'));
  if (current.requires.length) {
    info.append(el('h4','Tag checks'),...current.requires.map(({kind,tag,context,sources}) =>
      el('small',tagConditionTypes[kind] + ' · ' + tag + ' · ' + context +
        (sources.length ? '' : ' · No linked grant'))));
  }
  if (current.grants.length) {
    info.append(el('h4','Run tags granted'));
    const facts = [...new Set(current.grants.map(({tag,context}) => context + ' grants ' + tag))];
    info.append(...facts.map(fact => el('small',fact)));
  }
  const toolbar = group('story-toolbar',el('h3','Story links'));
  if (more) {
    const moreButton = el('button','Show more steps','story-expand');
    moreButton.type = 'button';
    moreButton.addEventListener('click',() => {
      panel.dataset.depth = depth + 2;
      renderStoryLinks(panel,nodes,section,id,ui);
      (panel.querySelector('.story-expand') ?? panel.querySelector('.story-viewport')).focus({preventScroll:true});
    });
    toolbar.append(moreButton);
  }
  disposeStoryLinks(panel);
  panel.replaceChildren(toolbar,viewport);
  if (!links.length) panel.append(hint('No linked records.'));
  if (current.requires.length || current.grants.length) panel.append(info);
  const focus = cards.get(current.key);
  if (position) {
    viewport.scrollLeft = focus.offsetLeft + position.left;
    viewport.scrollTop = focus.offsetTop + position.top;
  } else {
    viewport.scrollLeft = focus.offsetLeft + focus.offsetWidth / 2 - viewport.clientWidth / 2;
    if (focus.offsetTop + focus.offsetHeight > viewport.clientHeight) {
      viewport.scrollTop = focus.offsetTop + focus.offsetHeight / 2 - viewport.clientHeight / 2;
    }
  }
  const observer = new ResizeObserver(() => drawStoryConnections(canvas,stage,cards,links));
  observer.observe(stage);
  for (const card of cards.values()) observer.observe(card);
  observers.set(panel,observer);
}
