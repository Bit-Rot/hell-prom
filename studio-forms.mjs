import {
  tiers, startingEffectTypes, startingEffectIds, startingDebuffs, moveTypes, moveBuffs, moveDebuffs, moveObstructions,
} from './enemy-source.mjs';
import {normalizeSceneTag} from './dialogue-conditions.mjs';
import {enableBeatDrag} from './dialogue-beat-order.mjs';
import {acts, cardTypes, rarities} from './game-data-source.mjs';
import {eventActions} from './game.mjs';
import {iconIds} from './icons.mjs';
import {characterTraitTags} from './roster.mjs';
import {recordsIn, recordSections} from './studio-draft.mjs';
import {displayNameKey,labelOf,sceneTitleFromId} from './studio-names.mjs';
import {preparePortraitUpload, studioPortraitSource} from './studio-portraits.mjs';

export const sectionGroups = {
  enemies:['enemies'], encounters:['encounters'], characters:['characters','pairs','party'],
  cards:['cards','relics','statuses','enemyEffects','playerDebuffs','obstructions'],
  events:['events'], 'game-settings':['balance'],
};

const newDrafts = {
  enemies:(id,name) => ({id,name,hp:[10,10],moves:[{id:'move-1',label:'Attack',effects:[{type:'damage',amount:3}]}]}),
  encounters:(id,name) => ({id,name,act:1,tier:'easy',enemies:[]}),
  events:(_id,name) => ({name,text:'',options:[['Leave','','leave']]}),
};

export const newRecord = (section,id,name = labelOf(id)) => newDrafts[section](id,name);

export function displayName(snapshot, section, id, record = recordsIn(snapshot,section)[id]) {
  if (section === 'combat') return record?.name ?? snapshot.enemyData.encounters.find(fight => fight.id === id)?.name ?? labelOf(id);
  if (section === 'scenes') return record?.name ?? sceneTitleFromId(id);
  if (!record) return labelOf(id);
  if (section === 'pairs') return record.ids.map(key => snapshot.gameData.characters[key].name).join(' & ');
  if (section === 'party') return 'Shared starting deck and relic pool';
  return record.name ?? (Array.isArray(record) ? record[0] : labelOf(id));
}

export function studioEntries(snapshot, group) {
  return sectionGroups[group].flatMap(section => Object.entries(recordsIn(snapshot,section)).map(([id,record]) => ({
    id,section,name:displayName(snapshot,section,id,record),category:recordSections[section],
    note:record.retired ? 'Disabled' : undefined,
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
    note:fight.retired ? 'Disabled' : showRemarks ?
      snapshot.combatDialogue[fight.id] ? fight.enemies.map(id => enemies[id]?.name ?? id).join(', ') :
        'Banter off' : undefined,
  })).sort((a,b) => a.order - b.order || a.name.localeCompare(b.name));
}

export function makeStudioForms({
  snapshot, el, group, hint, button, removeButton, addPlaceholder, field, select, structure, listButtons, recordLink, nextId, renderEditor, refreshRecordName, availabilityConditions,
}) {
  const selectedMoveByEnemy = new Map();
  const portraitUploads = new WeakMap();
  const choices = values => values.map(value => [String(value),labelOf(value)]);
  const table = section => recordsIn(snapshot(),section);
  const name = (section,id) => displayName(snapshot(),section,id,table(section)[id]);
  const pick = (section,filter = () => true) => Object.entries(table(section)).filter(([,record]) =>
    !record.retired && filter(record)).map(([id,record]) => [id,displayName(snapshot(),section,id,record)])
    .sort((a,b) => a[1].localeCompare(b[1]));
  const labelLink = (section,id) => recordLink(name(section,id),section,id);
  const pickValue = (label,value,options,update) => select(label,value,[
    ...(!options.some(([id]) => id === String(value)) && value ? [[String(value),labelOf(value) + ' (unavailable)']] : []),
    ...options,
  ],update);
  const empty = (label = 'Choose…') => [['',label]];
  const string = (owner,key,label = labelOf(key),textarea = false) => field(label,owner[key],value => { owner[key] = value; },{textarea});
  const nameField = (owner,key = 'name') => field('Display name',owner[key],value => {
    owner[key] = value.trim();
    refreshRecordName();
  },{required:true});
  const optionalText = (owner,key,label = labelOf(key)) => field(label,owner[key],value => {
    if (value) owner[key] = value;
    else delete owner[key];
  },{textarea:true});
  const number = (owner,key,label = labelOf(key)) => field(label,owner[key],value => {
    owner[key] = value === '' ? null : Number(value);
  },{type:'number',step:'any'});
  const option = (owner,key,values,label = labelOf(key)) => pickValue(label,owner[key],values,value => { owner[key] = value; });
  const block = (title,...children) => group('settings studio-block',el('h3',title),...children);
  const whole = (effect,key,label,min = 1,defaultValue) => field(label,effect[key] ?? defaultValue,value => {
    if (defaultValue !== undefined && (value === '' || Number(value) === defaultValue)) delete effect[key];
    else effect[key] = value === '' ? null : Number(value);
  },{type:'number',step:'1',min});
  const fileOptions = (prefix,filter) => snapshot().assets.filter(path => path.startsWith(prefix) && filter(path))
    .map(path => [path,path.slice(prefix.length)]);

  function ordered(label,values,makeControl,makeDefault) {
    return block(label,...values.map((value,index) => group('option-row',
      makeControl(value,index),listButtons(values,index,label.toLowerCase() + ' ' + (index+1),true))),
      addPlaceholder('Add ' + label.toLowerCase().replace(/s$/,''),() => structure(() => values.push(makeDefault()))));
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

  function portraitUpload(enemy) {
    const input = el('input');
    input.type = 'file';
    input.accept = 'image/*';
    const label = el('label','Upload portrait');
    label.append(input);
    const status = el('span',undefined,'hint');
    status.setAttribute('role','status');
    input.addEventListener('change',async () => {
      const file = input.files[0];
      if (!file) return;
      input.value = '';
      const upload = {};
      portraitUploads.set(enemy,upload);
      status.textContent = 'Preparing portrait…';
      try {
        const {path,content} = await preparePortraitUpload(file);
        if (portraitUploads.get(enemy) !== upload || !snapshot().enemyData.enemies.includes(enemy)) return;
        structure(() => {
          (snapshot().portraitImages ??= {})[path] = content;
          enemy.portrait = path;
        });
      } catch (error) {
        if (portraitUploads.get(enemy) === upload) status.textContent = error.message;
      }
    });
    return group('portrait-upload',label,status);
  }

  function enemyPortrait(enemy,classes,alt = '') {
    const image = el('img',undefined,classes);
    image.alt = alt;
    const portrait = enemy && (enemy.portrait ?? 'assets/' + enemy.id + '.webp');
    const data = snapshot();
    if (portrait && (data.portraitImages?.[portrait] || data.assets.includes(portrait))) {
      image.src = studioPortraitSource(data,portrait);
    } else image.hidden = true;
    image.addEventListener('error',() => { image.hidden = true; });
    return image;
  }

  function enemy(enemy,root) {
    const image = enemyPortrait(enemy,'studio-portrait',enemy.name);
    root.append(block('Enemy',group('fields',nameField(enemy),
      portraitUpload(enemy),image,number(enemy.hp,0,'Minimum HP'),number(enemy.hp,1,'Maximum HP')),
      checkbox(enemy,'minion'),optionalText(enemy,'notes')));
    root.append(startingEffects(enemy,root));
    renderMoves(enemy,root);
    related(root,'Encounters',Object.values(table('encounters')).filter(fight => fight.enemies.includes(enemy.id))
      .map(fight => labelLink('encounters',fight.id)));
  }

  const weak = ['Weak','Attacks deal 25% less damage.'];
  const targets = [['self','Self'],['allies','Allies']];
  const statusTarget = type => type === 'cardStatus' ? 'card' : 'die';
  const statusChoices = type => pick('statuses',status => status.target === statusTarget(type));
  const effectEntry = (type,id) => {
    const data = snapshot().gameData;
    if (type === 'buff') return data.enemyEffects[id] ?? [labelOf(id),
      id === 'strength' ? 'Adds damage to each attack hit.' : 'Adds Block when the enemy blocks.'];
    if (type === 'debuff') return id === 'weak' ? weak : data.playerDebuffs[id];
    if (type === 'obstruction') return data.obstructions[id];
    const status = data.statuses[id];
    return status && [status.name,status.text];
  };
  const effectName = (type,id) => effectEntry(type,id)?.[0] ?? (id ? labelOf(id) : moveTypes[type]);
  const enemyChoices = () => [...empty('Choose an enemy…'),...pick('enemies')];

  function startingEffects(enemy,root) {
    const effects = enemy.startingEffects ?? [];
    const available = (type,current) => startingEffectIds[type].filter(id =>
      id === current || !effects.some(effect => effect.id === id));
    const entry = ({type,id}) => type === 'debuff' ? startingDebuffs[id] : effectEntry(type,id);
    const focus = index => root.querySelector(index === undefined ? '.starting-effects .add-placeholder' :
      '.starting-effect:nth-child(' + (index + 1) + ') select')?.focus();
    const rows = effects.map((effect,index) => {
      const {type,id} = effect;
      const [label,help] = entry(effect) ?? [labelOf(id),''];
      const control = pickValue(startingEffectTypes[type] ?? 'Effect',id,
        (Object.hasOwn(startingEffectIds,type) ? available(type,id) : []).map(id => [id,entry({type,id})[0]]),
        value => {
          structure(() => { effect.id = value; });
          focus(index);
        });
      const description = hint(help);
      description.id = 'starting-effect-help-' + index;
      control.querySelector('select').setAttribute('aria-describedby',description.id);
      const remove = removeButton(label,() => {
        structure(() => {
          effects.splice(index,1);
          if (!effects.length) delete enemy.startingEffects;
        });
        focus(effects.length ? Math.min(index,effects.length - 1) : undefined);
      });
      return group('starting-effect option-row',group('effect-controls',
        group('fields',control,whole(effect,'stacks','Stacks')),remove),description);
    });
    const choices = Object.entries(startingEffectTypes).flatMap(([type,label]) => {
      const [id] = available(type);
      return id ? [[label,() => {
        structure(() => {
          enemy.startingEffects = effects;
          effects.push({type,id,stacks:1});
        });
        focus(effects.length - 1);
      }]] : [];
    });
    return group('settings studio-block starting-effects',el('h3','Starting effects'),
      ...(rows.length ? [group('starting-effect-rows',...rows)] : []),
      ...(choices.length ? [addPlaceholder('Add starting effect',choices,{menuLabel:'Starting effect type'})] : []));
  }

  function newEffect(type) {
    if (type === 'buff') return {type,id:'strength',amount:1};
    if (type === 'debuff') return {type,id:'weak',amount:1};
    if (['cardStatus','diceStatus'].includes(type)) return {type,id:statusChoices(type)[0]?.[0] ?? '',count:1};
    if (type === 'obstruction') return {type,id:'debris',count:1};
    if (type === 'summon') return {type,enemy:'',count:1};
    if (type === 'land') return {type};
    return {type,amount:1};
  }

  function summarize(effect) {
    const {type,id,amount,count,target} = effect;
    const ally = target === 'allies' ? ' to allies' : '';
    switch (type) {
      case 'damage': return (amount ?? '?') + ' damage' + (effect.hits > 1 ? ' × ' + effect.hits : '');
      case 'block': return (amount ?? '?') + ' Block' + ally;
      case 'buff':
      case 'debuff': return (amount ?? '?') + ' ' + effectName(type,id) + ally;
      case 'heal': return 'Heal ' + (amount ?? '?') + ' HP';
      case 'land': return 'Lose Soaring';
      case 'summon': {
        const names = [effect.enemy,...(effect.alternatives ?? [])].filter(Boolean).map(id => name('enemies',id));
        return 'Summon ' + (count ?? '?') + (names.length ? ' × ' + names.join(' or ') : '');
      }
      default: return effectName(type,id) + ' × ' + (count ?? '?');
    }
  }

  function effectRows(move,focusMove) {
    const effects = move.effects;
    const canAddDamage = !effects.some(effect => effect.type === 'damage');
    const availableTypes = type => Object.entries(moveTypes).filter(([key]) =>
      key !== 'damage' || type === 'damage' || canAddDamage);
    const focusType = index => focusMove('.move-effect:nth-child(' + (index + 1) + ') .move-effect-type select');
    const adder = addPlaceholder('Add effect',availableTypes().map(([type,label]) => [label,() => {
      structure(() => effects.push(newEffect(type)));
      focusType(effects.length - 1);
    }]),{menuLabel:'Effect type'});
    const rows = effects.map((effect,index) => {
      const {type} = effect;
      const keepFocus = (change,selector) => {
        structure(change);
        focusMove('.move-effect:nth-child(' + (index + 1) + ') ' + selector);
      };
      const typeControl = pickValue('Effect',type,availableTypes(type),next => {
        structure(() => { effects[index] = newEffect(next); });
        focusType(index);
      });
      typeControl.classList.add('move-effect-type');
      const parameters = group('fields',typeControl);
      const chooseEffect = (options,description) => {
        const control = pickValue(moveTypes[type],effect.id,options,id => keepFocus(() => {
          effect.id = id;
          if (type === 'buff' && id !== 'strength') delete effect.target;
        },'.move-effect-item select'));
        control.classList.add('move-effect-item');
        parameters.append(control);
        if (description) control.querySelector('select').setAttribute('aria-describedby',description.id);
      };
      const help = effectEntry(type,effect.id)?.[1] ?? (type === 'land' ? 'Removes Soaring from this enemy.' : '');
      const description = help ? hint(help) : null;
      if (description) description.id = 'move-effect-help-' + move.id + '-' + index;
      if (['damage','block','buff','debuff','heal'].includes(type)) {
        if (type === 'buff' || type === 'debuff') {
          const ids = type === 'buff' ? moveBuffs : moveDebuffs;
          chooseEffect(ids.map(id => [id,effectName(type,id)]),description);
        }
        parameters.append(whole(effect,'amount',type === 'heal' ? 'HP restored' : 'Amount',type === 'damage' ? 0 : 1));
        if (type === 'damage') parameters.append(whole(effect,'hits','Hits',1,1));
        if (type === 'block' || type === 'buff' && effect.id === 'strength') {
          parameters.append(pickValue('Target',effect.target ?? 'self',targets,value => {
            if (value === 'self') delete effect.target;
            else effect.target = value;
          }));
        }
      } else if (type === 'summon') {
        parameters.append(option(effect,'enemy',enemyChoices(),'Enemy to summon'),whole(effect,'count','Count'));
        for (const [position,id] of (effect.alternatives ?? []).entries()) {
          parameters.append(group('effect-controls',
            pickValue('Alternative enemy ' + (position + 1),id,enemyChoices(),value => { effect.alternatives[position] = value; }),
            removeButton('alternative enemy ' + (position + 1),() => keepFocus(() => {
              effect.alternatives.splice(position,1);
              if (!effect.alternatives.length) delete effect.alternatives;
            },'.move-effect-type select'))));
        }
      } else if (type !== 'land') {
        chooseEffect(type === 'obstruction' ? moveObstructions.map(id => [id,effectName(type,id)]) : statusChoices(type),description);
        parameters.append(whole(effect,'count','Count'));
      }
      const remove = removeButton('effect ' + (index + 1),() => {
        structure(() => effects.splice(index,1));
        if (effects.length) focusType(Math.min(index,effects.length - 1));
        else focusMove('.move-effects .add-placeholder');
      });
      return group('option-row move-effect',group('effect-controls',parameters,remove),...(description ? [description] : []));
    });
    return group('move-effects',el('h4','Effects'),...(rows.length ? [group('move-effect-rows',...rows)] : []),adder);
  }

  function renderMoves(enemy,root) {
    const active = selectedMoveByEnemy.get(enemy.id);
    const moreThanOne = enemy.moves.length > 1;
    const focus = (id,selector) => {
      const card = [...root.querySelectorAll('.enemy-move')].find(node => node.dataset.beatId === id);
      card?.querySelector(selector)?.focus();
      return card;
    };
    const cards = enemy.moves.map((move,index) => {
      const expanded = move.id === active;
      const label = move.label || 'Untitled move';
      const toggle = button('',() => {
        if (expanded) selectedMoveByEnemy.delete(enemy.id);
        else selectedMoveByEnemy.set(enemy.id,move.id);
        renderEditor();
        focus(move.id,'.beat-toggle');
      },label);
      toggle.className = 'beat-toggle';
      toggle.setAttribute('aria-expanded',String(expanded));
      toggle.setAttribute('aria-controls','move-fields-' + move.id);
      const text = el('span',undefined,'beat-label');
      text.append(el('span',label,'beat-label-text'));
      if (!expanded) {
        const summary = el('small',move.effects.map(summarize).join(' · ') || 'No effects','beat-summary');
        summary.id = 'move-summary-' + move.id;
        toggle.setAttribute('aria-describedby',summary.id);
        text.append(summary);
      }
      toggle.append(text);
      const title = el('h4',undefined,'beat-heading');
      title.append(toggle);
      const header = group('beat-header',title);
      if (moreThanOne) {
        const handle = el('button','⠿','beat-drag-handle');
        handle.type = 'button';
        handle.setAttribute('aria-label','Drag move ' + label);
        handle.title = 'Drag or use the Up and Down arrow keys to reorder.';
        handle.setAttribute('aria-keyshortcuts','ArrowUp ArrowDown');
        header.prepend(handle);
      }
      const fields = group('beat-fields');
      fields.id = 'move-fields-' + move.id;
      fields.hidden = !expanded;
      const card = group('beat scene-beat enemy-move',header,fields);
      card.dataset.beatId = move.id;
      card.toggleAttribute('data-beat-active',expanded);
      if (!expanded) return card;
      if (moreThanOne) header.append(removeButton('move ' + label,() => {
        selectedMoveByEnemy.delete(enemy.id);
        structure(() => enemy.moves.splice(index,1));
        root.querySelector('.move-order .add-placeholder').focus();
      }));
      fields.append(field('Label',move.label,value => { move.label = value.trim(); },{required:true}),effectRows(move,selector => focus(move.id,selector)),optionalText(move,'notes'));
      return card;
    });
    const list = group('beat-list',...cards);
    const adder = addPlaceholder('Add move',() => {
      const id = nextId('move',enemy.moves);
      const used = new Set(enemy.moves.map(move => displayNameKey(move.label)));
      let label = labelOf(id);
      for (let suffix = 2; used.has(displayNameKey(label)); suffix++) label = labelOf(id) + ' (' + suffix + ')';
      structure(() => enemy.moves.push({id,label,effects:[]}));
      focus(id,'.beat-toggle');
    });
    enableBeatDrag(list,adder,(from,to,dragged) => {
      const move = enemy.moves[from];
      structure(() => {
        enemy.moves.splice(from,1);
        enemy.moves.splice(to,0,move);
      });
      const card = focus(move.id,'.beat-drag-handle');
      if (dragged) card?.classList.add('beat-just-dropped');
    });
    root.append(block('Moves',group('move-order',list,adder)));
  }

  function formationSlots(fight,root) {
    const slots = fight.enemies;
    const options = pick('enemies');
    const enemies = table('enemies');
    const viewport = group('formation-order');
    viewport.setAttribute('role','region');
    viewport.setAttribute('aria-label','Formation order');
    viewport.tabIndex = 0;
    const focus = (index,selector) => root.querySelectorAll('.formation-slot')[index]?.querySelector(selector)?.focus();
    const dialog = el('dialog',undefined,'formation-picker');
    const heading = el('h3','Choose an enemy');
    heading.id = 'formation-picker-title';
    dialog.setAttribute('aria-labelledby',heading.id);
    const search = el('input');
    search.type = 'search';
    const searchLabel = el('label','Search enemies');
    searchLabel.append(search);
    const choices = group('formation-picker-options');
    const close = button('Cancel',() => dialog.close());
    dialog.append(group('formation-picker-header',heading,close),searchLabel,choices);
    let slotToEdit;
    function drawChoices() {
      const filter = search.value.trim().toLowerCase();
      const matches = options.filter(([,enemyName]) => enemyName.toLowerCase().includes(filter));
      choices.replaceChildren(...matches.map(([id,enemyName]) => {
        const pickEnemy = button('',() => {
          dialog.close();
          structure(() => { slots[slotToEdit] = id; });
          focus(slotToEdit,'.formation-change');
        });
        pickEnemy.className = 'formation-pick';
        const image = enemyPortrait(enemies[id],'formation-image');
        image.loading = 'lazy';
        pickEnemy.append(group('formation-portrait',image),el('span',enemyName));
        return pickEnemy;
      }));
      if (!matches.length) choices.append(hint('No enemies match this search.'));
      choices.scrollTop = 0;
    }
    search.addEventListener('input',drawChoices);
    function chooseEnemy(index) {
      slotToEdit = index;
      search.value = '';
      drawChoices();
      dialog.showModal();
      search.focus();
    }

    const cards = slots.map((id,index) => {
      const slot = index + 1;
      const enemy = enemies[id];
      const enemyName = enemy?.name || 'Choose an enemy';
      const change = button('',() => chooseEnemy(index),'Change ' + enemyName + ' in formation slot ' + slot);
      change.className = 'formation-change';
      change.title = 'Change this enemy';
      change.append(group('formation-portrait',enemyPortrait(enemy,'formation-image')),el('strong',enemyName));
      const remove = removeButton('formation slot ' + slot,() => {
        structure(() => slots.splice(index,1));
        if (slots.length) focus(Math.min(index,slots.length - 1),'.formation-change');
        else root.querySelector('.formation-add')?.focus();
      });
      const controls = group('formation-card-controls',remove);
      if (slots.length > 1) {
        const drag = el('button','⠿','beat-drag-handle');
        drag.type = 'button';
        drag.title = 'Drag or use the Left and Right arrow keys to reorder.';
        drag.setAttribute('aria-label','Drag formation slot ' + slot);
        drag.setAttribute('aria-keyshortcuts','ArrowLeft ArrowRight');
        controls.prepend(drag);
      }
      const card = group('formation-slot beat scene-beat',controls,change);
      if (enemy) {
        if (enemy.retired) card.append(el('small','Disabled','hint'));
        card.append(recordLink('Go to ' + enemyName + ' page','enemies',id,''));
      }
      card.dataset.beatId = String(index);
      card.dataset.enemyId = id;
      return card;
    });

    const list = group('formation-slot-list',...cards);
    const add = button('',() => chooseEnemy(slots.length),'Add formation slot',slots.length >= 4 || !options.length);
    add.className = 'formation-add';
    add.title = slots.length >= 4 ? 'Formation has four slots' : 'Add an enemy';
    add.append(el('span','+','formation-plus'),el('span','Add enemy'));
    const endTarget = group('formation-add-wrap',add);
    viewport.append(group('formation-track',list,endTarget));
    enableBeatDrag(list,endTarget,(from,to,dragged) => {
      const scroll = viewport.scrollLeft;
      structure(() => { const [id] = slots.splice(from,1); slots.splice(to,0,id); });
      root.querySelector('.formation-order').scrollLeft = scroll;
      focus(to,'.beat-drag-handle');
      if (dragged) root.querySelectorAll('.formation-slot')[to]?.classList.add('beat-just-dropped');
    },source => el('span',enemies[source.dataset.enemyId]?.name || 'Formation slot','beat-label'),viewport);
    return group('settings studio-block formation-slots',el('h3','Formation slots'),viewport,dialog);
  }

  function runTagFields(tags,root,selector,{title,help,add,remove,replace}) {
    const focus = index => {
      const container = root.querySelector(selector);
      const control = container?.querySelectorAll('input')[index] ??
        container?.querySelector('.add-placeholder');
      control?.focus();
    };
    const rows = tags.map((tag,index) => group('effect-controls',
      field('Run tag ' + (index + 1),tag,value => { tags[index] = normalizeSceneTag(value.trim()); },{list:'tag-suggestions'}),
      removeButton(remove + ' ' + (index + 1),() => {
        structure(() => {
          tags.splice(index,1);
          replace(tags);
        });
        focus(Math.min(index,tags.length - 1));
      })));
    return group('settings studio-block ' + selector.slice(1),el('h3',title),hint(help),
      ...rows,addPlaceholder(add,() => {
        structure(() => {
          tags.push('');
          replace(tags);
        });
        focus(tags.length - 1);
      }));
  }

  function victoryTags(fight,root) {
    return runTagFields(fight.grantRunTags ?? [],root,'.victory-tags',{
      title:'Victory tags',help:'Grant these run tags when the party wins this encounter.',
      add:'Add victory tag',remove:'victory tag',replace:tags => {
        if (tags.length) fight.grantRunTags = tags;
        else delete fight.grantRunTags;
      },
    });
  }

  function encounter(fight,root) {
    root.append(block('Encounter',group('fields',nameField(fight),
      pickValue('Act',fight.act,choices(acts),value => structure(() => { fight.act = Number(value); })),
      pickValue('Tier',fight.tier,encounterTiers.map(tier => [tier,encounterTierLabel(tier)]),tier => structure(() => { fight.tier = tier; }))),optionalText(fight,'notes')),
      formationSlots(fight,root),availabilityConditions(fight,'encounter'),victoryTags(fight,root));
    related(root,'Dialogue',[recordLink('Combat Banter','combat',fight.id)]);
  }

  function event(record,root) {
    const possibleFights = pick('encounters',fight => fight.tier === 'event' && fight.act === record.act);
    const actions = [...choices(eventActions),['fight','Start an event encounter']];
    root.append(block('Event',group('fields',nameField(record),pickValue('Act',record.act,
      [...empty('Any act'),...choices(acts)],value => structure(() => {
        if (value) record.act = Number(value);
        else delete record.act;
      }))),string(record,'text','Event text',true)),availabilityConditions(record,'event'));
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
        ] : []),runTagFields(choice[3]?.grantRunTags ?? [],root,'.choice-tags-' + index,{
          title:'Tags granted',help:fight ? 'Granted on victory.' : 'Granted when this choice resolves.',
          add:'Add choice tag',remove:'choice tag',replace:tags => {
            if (tags.length) choice[3] = {grantRunTags:tags};
            else choice.length = 3;
          },
        }));
    },() => ['','','leave']));
  }

  const offered = card => rarities.includes(card.rarity);
  const nonBoss = relic => rarities.includes(relic.rarity);
  function character(record,root,id) {
    const reference = el('a','Character biography');
    reference.href = 'https://github.com/Bit-Rot/hell-prom/blob/main/docs/characters/' + id + '.md';
    reference.target = '_blank';
    reference.rel = 'noopener noreferrer';
    root.append(block('Character',group('fields',nameField(record),string(record,'archetype'),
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
    root.append(block('Card',group('fields',nameField(record),option(record,'rarity',choices(['basic',...rarities])),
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
      root.append(el('h2',name(section,id) || 'Untitled','scene-title'));
      if (record.retired) root.append(el('p','Disabled','meta'));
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
          root.append(block('Relic',group('fields',nameField(record),option(record,'icon',choices(iconIds)),
            ...(record.rarity === 'boss' ? [] : [option(record,'rarity',choices(rarities))])),string(record,'text','Description',true))); break;
        case 'statuses':
          root.append(block('Status',group('fields',nameField(record),string(record,'mark','Mark')),
            hint(record.target === 'die' ? 'Die status' : 'Card status'),string(record,'text','Description',true))); break;
        case 'balance': tuning(record,root); break;
        default:
          root.append(block('Display',nameField(record,0),string(record,1,'Description',true)));
      }
    },
  };
}
