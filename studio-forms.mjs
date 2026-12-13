import {tiers, startingBuffs, moveEffects} from './enemy-source.mjs';
import {acts, cardTypes, rarities} from './game-data-source.mjs';
import {eventActions} from './game.mjs';
import {iconIds} from './icons.mjs';
import {characterTraitTags} from './roster.mjs';
import {recordsIn, recordSections} from './studio-draft.mjs';

export const sectionGroups = {
  enemies:['enemies'], encounters:['encounters'], characters:['characters','pairs','party'],
  cards:['cards','relics','statuses','enemyEffects','playerDebuffs','obstructions'],
  events:['events','balance'],
};

export const labelOf = value => String(value).replace(/([a-z0-9])([A-Z])/g,'$1 $2').replaceAll('-',' ')
  .replace(/^./,letter => letter.toUpperCase()).replace(/\b(Hp|Xp|Id)\b/g,term => term.toUpperCase());

const newDrafts = {
  enemies:id => ({id,name:labelOf(id),hp:[10,10],moves:[{id:'move-1',label:'Attack',damage:3}]}),
  encounters:id => ({id,name:labelOf(id),act:1,tier:'easy',enemies:[]}),
  events:id => ({name:labelOf(id),text:'',options:[['Leave','','leave']]}),
};

export const newRecord = (section,id) => newDrafts[section](id);

function displayName(snapshot, section, id, record) {
  if (!record) return id;
  if (section === 'pairs') return record.ids.map(key => snapshot.gameData.characters[key].name).join(' & ');
  if (section === 'party') return 'Shared starting deck and relic pool';
  return record.name ?? (Array.isArray(record) ? record[0] : labelOf(id));
}

export function studioEntries(snapshot, group) {
  return sectionGroups[group].flatMap(section => Object.entries(recordsIn(snapshot,section)).map(([id,record]) => ({
    id,section,name:displayName(snapshot,section,id,record),category:recordSections[section],
    note:record.retired ? 'Retired · ' + id : id,
  })));
}

const encounterTiers = [...tiers,'event'];
export const encounterTierLabel = tier => tier === 'easy' ? 'Normal' : labelOf(tier);

export function encounterEntries(snapshot, showRemarks) {
  const enemies = recordsIn(snapshot,'enemies');
  return snapshot.enemyData.encounters.map(fight => ({
    id:fight.id, section:showRemarks ? undefined : 'encounters', name:fight.name,
    category:'Act ' + fight.act, tier:encounterTierLabel(fight.tier),
    order:encounterTiers.length * (fight.act - 1) + encounterTiers.indexOf(fight.tier),
    note:fight.retired ? 'Retired · ' + fight.id : showRemarks ?
      snapshot.combatDialogue[fight.id] ? fight.enemies.map(id => enemies[id]?.name ?? id).join(', ') :
        'Remarks off' : fight.id,
  })).sort((a,b) => a.order - b.order || a.name.localeCompare(b.name));
}

export function makeStudioForms({
  snapshot, el, group, hint, button, field, select, structure, listButtons, navigate, nextId,
}) {
  const choices = values => values.map(value => [String(value),labelOf(value)]);
  const table = section => recordsIn(snapshot(),section);
  const name = (section,id) => displayName(snapshot(),section,id,table(section)[id]);
  const pick = (section,filter = () => true) => Object.entries(table(section)).filter(([,record]) =>
    !record.retired && filter(record)).map(([id,record]) => [id,displayName(snapshot(),section,id,record)])
    .sort((a,b) => a[1].localeCompare(b[1]));
  const labelLink = (section,id) => button(name(section,id),() => navigate(section,id));
  const pickValue = (label,value,options,update) => select(label,value,[
    ...(!options.some(([id]) => id === String(value)) && value ? [[String(value),labelOf(value) + ' (unavailable)']] : []),
    ...options,
  ],update);
  const empty = (label = 'Choose…') => [['',label]];
  const string = (owner,key,label = labelOf(key),textarea = false) => field(label,owner[key],value => { owner[key] = value; },{textarea});
  const optionalText = (owner,key,label = labelOf(key)) => field(label,owner[key],value => {
    if (value) owner[key] = value;
    else delete owner[key];
  },{textarea:true});
  const number = (owner,key,label = labelOf(key),optional = false) => field(label,owner[key],value => {
    if (optional && value === '') delete owner[key];
    else owner[key] = value === '' ? null : Number(value);
  },{type:'number',step:'any'});
  const option = (owner,key,values,label = labelOf(key)) => pickValue(label,owner[key],values,value => { owner[key] = value; });
  const block = (title,...children) => group('settings studio-block',el('h3',title),...children);
  const add = (label,action) => button(label,() => structure(action));
  const fileOptions = (prefix,filter) => snapshot().assets.filter(path => path.startsWith(prefix) && filter(path))
    .map(path => [path,path.slice(prefix.length)]);

  function ordered(label,values,makeControl,makeDefault) {
    return block(label,...values.map((value,index) => group('option-row',
      makeControl(value,index),listButtons(values,index,label.toLowerCase() + ' ' + (index+1),true))),
      add('Add ' + label.toLowerCase().replace(/s$/,''),() => values.push(makeDefault())));
  }

  function references(label,values,section,filter) {
    const options = pick(section,filter);
    return ordered(label,values,(value,index) => group('reference-row',
      pickValue(label + ' ' + (index+1),value,[...empty(),...options],id => structure(() => { values[index] = id; })),
      ...(value && table(section)[value] ? [labelLink(section,value)] : [])),() => options[0]?.[0] ?? '');
  }

  function related(root,title,links) {
    if (links.length) root.append(block(title,group('inline',...links)));
  }

  function enemy(enemy,root) {
    const pictures = fileOptions('assets/',path => /\.(webp|png|jpe?g|avif)$/i.test(path));
    const image = el('img');
    image.className = 'studio-portrait';
    image.alt = enemy.name;
    const portrait = enemy.portrait ?? 'assets/' + enemy.id + '.webp';
    if (snapshot().assets.includes(portrait)) image.src = './' + portrait;
    else image.hidden = true;
    image.addEventListener('error',() => { image.hidden = true; });
    const refs = pick('enemies').filter(([id]) => id !== enemy.id);
    const enemyRef = (key,label) => pickValue(label,enemy[key],[...empty('None'),...refs],value => {
      if (value) enemy[key] = value;
      else delete enemy[key];
    });
    root.append(block('Enemy',group('fields',string(enemy,'name'),
      pickValue('Portrait',enemy.portrait ?? 'assets/' + enemy.id + '.webp',[...empty(),...pictures],path => structure(() => {
        if (path) enemy.portrait = path;
        else delete enemy.portrait;
      })),image,number(enemy.hp,0,'Minimum HP'),number(enemy.hp,1,'Maximum HP'),
      enemyRef('leader','Leader'),enemyRef('phase','Next phase')),optionalText(enemy,'notes')));
    const enemyEffects = snapshot().gameData.enemyEffects;
    const buffName = key => enemyEffects[key]?.[0] ?? labelOf(key);
    const buffDescription = key => enemyEffects[key]?.[1] ?? '';
    const buffEntries = Object.entries(enemy.buffs ?? {});
    const available = startingBuffs.filter(key => !Object.hasOwn(enemy.buffs ?? {},key));
    const buffRows = buffEntries.map(([key]) => group('option-row',
      group('reference-row',number(enemy.buffs,key,buffName(key)),
        button('Remove',() => structure(() => {
          delete enemy.buffs[key];
          if (!Object.keys(enemy.buffs).length) delete enemy.buffs;
        }),'Remove ' + buffName(key))),
      hint(buffDescription(key))));
    if (available.length) {
      const description = hint(buffDescription(available[0]));
      description.id = 'selected-buff-description';
      const addBuff = pickValue('Buff to add',available[0],available.map(key => [key,buffName(key)]),key => {
        description.textContent = buffDescription(key);
      });
      const picker = addBuff.querySelector('select');
      picker.setAttribute('aria-describedby',description.id);
      const controls = group('reference-row',addBuff,add('Add buff',() => {
        (enemy.buffs ??= {})[picker.value] = 1;
      }));
      buffRows.push(group('option-row',controls,description));
    }
    root.append(block('Starting buffs',...buffRows));
    root.append(block('Moves',...enemy.moves.map((move,index) => {
      const status = pickValue('Status',move.status?.id,[...empty('None'),...pick('statuses')],id => structure(() => {
        if (id) move.status = {id,count:move.status?.count ?? 1};
        else delete move.status;
      }));
      const card = group('beat',group('card-heading',el('h4',move.id),listButtons(enemy.moves,index,move.id,true)),
        group('fields',string(move,'label'),...['damage','times','block','weak','strength'].map(key => number(move,key,undefined,true)),
          status,...(move.status ? [number(move.status,'count','Status count')] : [])),optionalText(move,'notes'));
      card.append(block('Effects',...(move.effects ?? []).map((effect,position) => group('option-row',
        group('fields',pickValue('Effect',effect[0],choices(moveEffects),type => {
          effect[0] = type;
          if (type === 'taint') effect[2] = 'draw';
          else effect.length = 2;
        }),number(effect,1,'Amount')),
        listButtons(move.effects,position,'effect ' + (position+1),false),
        add('Remove effect',() => {
          move.effects.splice(position,1);
          if (!move.effects.length) delete move.effects;
        }))),add('Add effect',() => { (move.effects ??= []).push(['allyBlock',1]); })));
      const summons = move.summon ?? [];
      card.append(block('Summons',...summons.map((id,position) => group('option-row',
        pickValue('Summoned enemy ' + (position+1),id,[...empty(),...pick('enemies')],value => { summons[position] = value; }),
        listButtons(summons,position,'summon ' + (position+1),false),add('Remove summon',() => {
          summons.splice(position,1);
          if (!summons.length) delete move.summon;
        }))),add('Add summon',() => { (move.summon ??= []).push(''); })));
      return card;
    }),add('Add move',() => enemy.moves.push({id:nextId('move',enemy.moves),label:'',damage:0}))));
    related(root,'Encounters',Object.values(table('encounters')).filter(fight => fight.enemies.includes(enemy.id))
      .map(fight => labelLink('encounters',fight.id)));
  }

  function encounter(fight,root) {
    root.append(block('Encounter',group('fields',string(fight,'name'),
      pickValue('Act',fight.act,choices(acts),value => structure(() => { fight.act = Number(value); })),
      pickValue('Tier',fight.tier,encounterTiers.map(tier => [tier,encounterTierLabel(tier)]),tier => structure(() => { fight.tier = tier; }))),optionalText(fight,'notes')),
      references('Formation slots',fight.enemies,'enemies'));
    const events = Object.entries(table('events')).filter(([,event]) =>
      event.options.some(option => option[2] === 'fight:' + fight.id));
    related(root,'Linked events',events.map(([id]) => labelLink('events',id)));
    related(root,'Dialogue',[
      button('Combat remarks',() => navigate('combat',fight.id)),
      ...snapshot().scenes.filter(scene => scene.trigger.encounter === fight.id).map(scene =>
        button(labelOf(scene.id),() => navigate('scenes',scene.id))),
    ]);
  }

  function event(record,root) {
    const possibleFights = pick('encounters',fight => fight.tier === 'event' && fight.act === record.act);
    const actions = [...choices(eventActions),['fight','Start an event encounter']];
    root.append(block('Event',group('fields',string(record,'name'),pickValue('Act',record.act,
      [...empty('Any act'),...choices(acts)],value => structure(() => {
        if (value) record.act = Number(value);
        else delete record.act;
      }))),string(record,'text','Event text',true)));
    root.append(ordered('Choices',record.options,(choice,index) => {
      const action = choice[2];
      const fight = action.startsWith('fight:');
      const id = fight ? action.slice(6) : '';
      return group('option-row',string(choice,0,'Choice ' + (index+1)),string(choice,1,'Choice detail',true),
        pickValue('Action',fight ? 'fight' : action,actions,value => structure(() => {
          choice[2] = value === 'fight' ? 'fight:' + (possibleFights[0]?.[0] ?? '') : value;
        })),...(fight ? [
          pickValue('Fight encounter',id,[...empty(),...possibleFights],value => structure(() => { choice[2] = 'fight:' + value; })),
          ...(table('encounters')[id] ? [labelLink('encounters',id)] : []),
        ] : []));
    },() => ['','','leave']));
  }

  const offered = card => rarities.includes(card.rarity);
  const nonBoss = relic => rarities.includes(relic.rarity);
  function character(record,root,id) {
    const reference = el('a','Character biography');
    reference.href = 'https://github.com/Bit-Rot/hell-prom/blob/main/docs/characters/' + id + '.md';
    reference.target = '_blank';
    reference.rel = 'noopener noreferrer';
    root.append(block('Character',group('fields',string(record,'name'),string(record,'archetype'),
      option(record,'traitTag',choices(characterTraitTags),'Trait tag'),option(record,'icon',choices(iconIds)),
      option(record,'starter',pick('cards'),'Starter card')),reference),
    references('Base cards',record.base,'cards',offered),references('Individual unlocks',record.unlocks,'cards',offered),
    references('Relics',record.relics,'relics',nonBoss));
    related(root,'Pair unlocks',Object.entries(table('pairs')).filter(([,pair]) => pair.ids.includes(id))
      .map(([key]) => labelLink('pairs',key)));
  }

  function checkbox(owner,key,label = labelOf(key)) {
    const check = el('input');
    check.type = 'checkbox';
    check.checked = Boolean(owner[key]);
    check.addEventListener('change',() => structure(() => {
      if (check.checked) owner[key] = true;
      else delete owner[key];
    }));
    const wrap = el('label',label,'check');
    wrap.prepend(check);
    return wrap;
  }

  function card(record,root,id) {
    const slot = (list,index) => string(list,index,'Requirement ' + (index+1));
    root.append(block('Card',group('fields',string(record,'name'),option(record,'rarity',choices(['basic',...rarities])),
      option(record,'type',choices(cardTypes)),option(record,'icon',choices(iconIds)),
      pickValue('Card art',record.art,[...empty('Use matching card art'),...fileOptions('assets/cards/',path => path.endsWith('.webp'))],value => {
        if (value) record.art = value;
        else delete record.art;
      })),
      string(record,'text','Rules text',true),string(record,'upgraded','Upgraded rules text',true),
      optionalText(record,'detail'),optionalText(record,'upgradedDetail'),
      group('inline',checkbox(record,'exert'),checkbox(record,'oncePerBattle')),
      ...['reusable','upgradedReusable'].map(key => field(labelOf(key),record[key],value => {
        if (!value) delete record[key];
        else record[key] = value === 'true' ? true : Number(value);
      },{placeholder:'Count or true'}))),
      ordered('Sockets',record.slots,(_,index) => slot(record.slots,index),() => '*'),
      ordered('Upgraded sockets',record.upgradedSlots,(_,index) => slot(record.upgradedSlots,index),() => '*'),
      hint('Use * for any die, O or E for odd or even, 4+ or 4- for a limit, (8) for a countdown, ** for two matching dice, and 6* for stackable sixes.'));
    related(root,'Characters',Object.entries(table('characters')).filter(([,character]) =>
      [character.starter,...character.base,...character.unlocks].includes(id)).map(([key]) => labelLink('characters',key)));
  }

  function tuning(record,root) {
    for (const [key,value] of Object.entries(record)) {
      const title = labelOf(key);
      if (Array.isArray(value)) {
        if (value.every(item => typeof item === 'number' || item === null)) {
          const steps = key === 'steps';
          root.append(steps ? ordered(title,value,(_,index) => number(value,index,title + ' ' + (index+1)),() => value.at(-1)+1) :
            block(title,group('fields',...value.map((_,index) => number(value,index,title + ' ' + (index+1))))));
        } else if (value.every(item => typeof item === 'boolean')) {
          root.append(hint('Available settings are Off and On.'));
        } else if (key === 'cardTypes') {
          root.append(ordered('Card types',value,(type,index) => option(value,index,choices(cardTypes),'Card type ' + (index+1)),() => 'attack'));
        } else {
          for (const [index,item] of value.entries()) {
            const panel = block(title + ' · Act ' + (index+1));
            tuning(item,panel);
            root.append(panel);
          }
        }
      } else if (value !== null && typeof value === 'object') {
        const panel = block(title);
        tuning(value,panel);
        root.append(panel);
      } else if (typeof value === 'number' || value === null) root.append(number(record,key));
      else if (typeof value === 'string') root.append(string(record,key));
    }
  }

  return {
    castList(label,cast,side,options) {
      const values = cast[side] ?? [];
      const panel = ordered(label,values,(value,index) => pickValue(label + ' ' + (index+1),value,
        [...empty(),...options],id => structure(() => { values[index] = id; })),() => {
          cast[side] = values;
          return options.find(([id]) => !values.includes(id))?.[0] ?? '';
        });
      return panel;
    },
    render(section,id,root) {
      const record = table(section)[id];
      if (!record) return;
      root.append(el('h2',name(section,id),'scene-title'),el('p',id + (record.retired ? ' · Retired' : ''),'meta'));
      switch (section) {
        case 'enemies': enemy(record,root); break;
        case 'encounters': encounter(record,root); break;
        case 'events': event(record,root); break;
        case 'characters': character(record,root,id); break;
        case 'party':
          root.append(references('Shared starting cards',record.sharedDeck,'cards'),
            references('Shared relics',record.sharedRelics,'relics',nonBoss)); break;
        case 'pairs': root.append(references('Pair unlocks',record.cards,'cards',offered)); break;
        case 'cards': card(record,root,id); break;
        case 'relics':
          root.append(block('Relic',group('fields',string(record,'name'),option(record,'icon',choices(iconIds)),
            ...(record.rarity === 'boss' ? [] : [option(record,'rarity',choices(rarities))])),string(record,'text','Description',true))); break;
        case 'statuses':
          root.append(block('Status',group('fields',string(record,'name'),string(record,'mark','Mark')),
            hint(record.target === 'die' ? 'Die status' : 'Card status'),string(record,'text','Description',true))); break;
        case 'balance': tuning(record,root); break;
        default:
          root.append(block('Display',string(record,0,'Name'),string(record,1,'Description',true)));
      }
    },
  };
}
