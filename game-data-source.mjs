import {gameData as published} from './game-data.mjs';
import {eventActions} from './game.mjs';
import {iconIds} from './icons.mjs';
import {characterTraitTags, playableIds} from './roster.mjs';
import {tagConditionTypes} from './gameplay-tags.mjs';
import {normalizeSceneTag} from './dialogue-conditions.mjs';
import {legacySlotRules} from './save-compat.mjs';

export const acts = [1,2,3];
export const rarities = ['common','uncommon','rare'];
export const cardTypes = ['attack','skill','power'];
export const validId = /^[a-z][a-zA-Z0-9]*(?:-[a-z0-9]+)*$/;
export const slotPattern = /^(?:\*{1,3}|[OE]|[1-6][+*-]?|\([1-9][0-9]{0,2}\))$/;
export const plain = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = value => typeof value === 'string' && value.trim().length > 0;
const integer = (value,min = 0,max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(value) && value >= min && value <= max;
const distinct = values => new Set(values).size === values.length;

function need(condition,path,message) {
  if (!condition) throw new Error(path + ': ' + message);
}

function fields(value,path,required,optional = []) {
  need(plain(value),path,'expected an object');
  need(required.every(key => Object.hasOwn(value,key)),path,'missing ' + required.filter(key => !Object.hasOwn(value,key)).join(', '));
  for (const key of Object.keys(value)) need(required.includes(key) || optional.includes(key),path,'unknown field ' + key);
}

function records(value,path,visit,fixed) {
  need(plain(value),path,'expected records');
  if (fixed) need(fixed.length === Object.keys(value).length && fixed.every(key => Object.hasOwn(value,key)),path,'the original record IDs are required');
  for (const [key,record] of Object.entries(value)) {
    need(validId.test(key) && key !== 'constructor',path,'invalid ID ' + key);
    visit(record,path + '.' + key,key);
  }
}

function refs(values,target,path,{min = 0,repeats = false,test = () => true} = {}) {
  need(Array.isArray(values) && values.length >= min,path,'expected at least ' + min + ' selections');
  need(repeats || distinct(values),path,'duplicate selections');
  for (const id of values) need(Object.hasOwn(target,id) && test(target[id]),path,'invalid reference ' + id);
}

function checkCard(card,path,id) {
  fields(card,path,['name','rarity','type','slots','text','upgraded','icon','upgradedSlots'],
    ['detail','upgradedDetail','art','oncePerBattle','exert','upgradedReusable','reusable']);
  for (const key of ['name','text','upgraded','detail','upgradedDetail']) {
    if (key in card) need(text(card[key]),path + '.' + key,'expected text');
  }
  need([...rarities,'basic'].includes(card.rarity),path,'unknown rarity');
  need(cardTypes.includes(card.type),path,'unknown card type');
  need(iconIds.includes(card.icon),path,'unknown icon');
  for (const [index,key] of ['slots','upgradedSlots'].entries()) {
    const rules = card[key];
    const original = legacySlotRules[id][index];
    need(Array.isArray(rules) && rules.length <= 6 &&
      rules.every(rule => typeof rule === 'string' && slotPattern.test(rule)),path + '.' + key,'invalid socket requirement');
    need(!rules.some(rule => /^\*{2,3}$/.test(rule)) || rules.length === 1,path + '.' + key,'matching dice must be the only requirement');
    const regular = rule => rule && !rule.startsWith('(');
    const needsInput = original.some(regular);
    need(!needsInput || regular(rules[0]),path + '.' + key,'the card effect requires a die in the first socket');
    if (['locksmiths-brace','sine-wave'].includes(id)) {
      need(regular(rules[1]) || ['**','***'].includes(rules[0]),path + '.' + key,'the card effect requires a die in the second socket');
    }
    if (id === 'whirlwind') need(/^[1-6]\*$/.test(rules[0]),path + '.' + key,'Whirlwind requires a stackable socket');
  }
  for (const key of ['exert','oncePerBattle']) if (key in card) need(typeof card[key] === 'boolean',path + '.' + key,'expected true or false');
  for (const key of ['reusable','upgradedReusable']) {
    if (key in card) need(card[key] === true || integer(card[key],0,99),path + '.' + key,'expected true or a reuse count');
  }
}

function checkBalance(balance) {
  const label = 'balance';
  const p = balance?.progression;
  const c = balance?.campaign;
  const r = balance?.rewards;
  const s = balance?.shop;
  fields(balance,label,['progression','campaign','rewards','shop']);
  function amounts(values,names,path,min = 0,max) {
    fields(values,path,names);
    for (const key of names) need(integer(values[key],min,max),path + '.' + key,'invalid amount');
  }
  function tuple(values,length,min,max,path,{strict = false,ascending = true} = {}) {
    need(Array.isArray(values) && values.length === length && values.every(value => integer(value,min,max)),path,'invalid values');
    if (ascending) need(values.every((value,index) => !index || (strict ? value > values[index-1] : value >= values[index-1])),path,'enter values in increasing order');
  }
  fields(p,'balance.progression',['options','fightXp','levelGrowth','baseXp','xpGrowthScale','skipXpPercent']);
  need(typeof p.levelGrowth === 'number' && p.levelGrowth > 1 && p.levelGrowth <= 1.5,'progression.levelGrowth','must be above 1 and at most 1.5');
  need(integer(p.baseXp,1) && integer(p.xpGrowthScale,1) && integer(p.skipXpPercent,0,100),'progression','invalid XP settings');
  need(Array.isArray(p.fightXp) && p.fightXp.length === 3,'progression.fightXp','expected XP for three acts');
  p.fightXp.forEach((xp,index) => amounts(xp,['normal','elite','boss'],'progression.fightXp act ' + (index+1),0,10000));
  records(p.options,'progression.options',(option,path,key) => {
    fields(option,path,['label','steps'],['unit','checkbox']);
    need(text(option.label) && (!('unit' in option) || typeof option.unit === 'string'),path,'invalid label or unit');
    if (key === 'infiniteSkips') {
      need(option.checkbox === true && JSON.stringify(option.steps) === '[false,true]',path,'expected a switch with off and on settings');
    } else {
      need(!option.checkbox && Array.isArray(option.steps) && option.steps.length > 0 && option.steps[0] === 0,path,'steps must start at zero');
      tuple(option.steps,option.steps.length,0,1000,path,{strict:true});
    }
  },Object.keys(published.balance.progression.options));

  fields(c,'balance.campaign',['radius','bossTurns','chestTurns','mountains','openingEvents','earlyDistance',
    'earlyCamps','earlyShops','earlyElites','camps','shops','elites','events','chestDistance','chestsPerWave',
    'baseHp','openingDice','baseHandSize','easyFights','campHealPercent']);
  need(integer(c.radius,3,12) && integer(c.baseHp,1,500) && integer(c.openingDice,1,12) &&
    integer(c.baseHandSize,1,12) && integer(c.easyFights,0,99) && integer(c.campHealPercent,0,100),'campaign','invalid board or party settings');
  tuple(c.bossTurns,3,2,3*c.radius*(c.radius+1),'campaign.bossTurns',{strict:true});
  tuple(c.chestTurns,3,1,c.bossTurns[2]-1,'campaign.chestTurns',{strict:true});
  need(c.chestTurns.every(turn => !c.bossTurns.includes(turn)),'campaign.chestTurns','treasure waves cannot coincide with bosses');
  tuple(c.openingEvents,2,0,6,'campaign.openingEvents');
  tuple(c.chestDistance,2,1,c.radius * 2,'campaign.chestDistance');
  need(integer(c.earlyDistance,2,c.radius) && integer(c.chestsPerWave,0,12) &&
    integer(c.mountains,0,3*c.radius*(c.radius-1)-6),'campaign','invalid placement settings');
  for (const key of ['camps','shops','elites','events','earlyCamps','earlyShops','earlyElites']) {
    need(integer(c[key],0,3*c.radius*(c.radius+1)),'campaign.' + key,'invalid tile count');
  }
  need(c.events >= c.openingEvents[1] && c.camps >= c.earlyCamps && c.shops >= c.earlyShops && c.elites >= c.earlyElites,
    'campaign','opening or early placements exceed their totals');
  need(c.camps+c.shops+c.elites+c.events+c.mountains <= 3*c.radius*(c.radius+1)-6+c.openingEvents[0] &&
    c.bossTurns[2]-3 <= 3*c.radius*(c.radius+1)-c.mountains,
    'campaign','the board does not have enough room for the configured tiles and boss turns');
  need(c.earlyCamps+c.earlyShops+c.earlyElites <= 3*c.earlyDistance*(c.earlyDistance+1)-6-c.mountains,
    'campaign','too many early placements for the configured distance');

  fields(r,'balance.rewards',['openingGold','cardOdds','gold','relicOdds','treasureCommon','cardChoices','rareOffset','rareOffsetCap']);
  const fightKinds = ['normal','elite','event'];
  fields(r.cardOdds,'rewards.cardOdds',fightKinds);
  fields(r.gold,'rewards.gold',fightKinds);
  for (const key of fightKinds) {
    tuple(r.cardOdds[key],2,0,100,'rewards.cardOdds.' + key,{ascending:false});
    need(r.cardOdds[key][0] + r.cardOdds[key][1] <= 100,'rewards.cardOdds.' + key,'weights exceed 100%');
    tuple(r.gold[key],2,0,10000,'rewards.gold.' + key);
  }
  fields(r.relicOdds,'rewards.relicOdds',['elite','shop']);
  for (const key of ['elite','shop']) tuple(r.relicOdds[key],2,0,100,'rewards.relicOdds.' + key);
  tuple(r.treasureCommon,3,0,100,'rewards.treasureCommon',{ascending:false});
  need(integer(r.openingGold,0,10000) && integer(r.cardChoices,1,12) &&
    integer(r.rareOffset,-100,100) && integer(r.rareOffsetCap,r.rareOffset,100),'rewards','invalid reward settings');

  fields(s,'balance.shop',['cardPrices','relicPrices','cardTypes','cardVariance','relicVariance','salePercent','relicCount','removalPrice','removalIncrease']);
  amounts(s.cardPrices,rarities,'shop.cardPrices',0,10000);
  amounts(s.relicPrices,rarities,'shop.relicPrices',0,10000);
  need(Array.isArray(s.cardTypes) && s.cardTypes.length >= 1 && s.cardTypes.length <= 12 &&
    s.cardTypes.every(type => cardTypes.includes(type)),'shop.cardTypes','expected 1–12 card types');
  need(['cardVariance','relicVariance','salePercent'].every(key => integer(s[key],0,100)) &&
    integer(s.relicCount,0,12) && integer(s.removalPrice,0,10000) && integer(s.removalIncrease,0,10000),
    'shop','invalid prices or stock settings');
}

export function validateGameData(data, encounters, assets) {
  fields(data,'game data',['schemaVersion','cards','relics','statuses','enemyEffects','playerDebuffs','obstructions',
    'characters','pairs','party','legacyCharacters','events','balance']);
  need(data.schemaVersion === 1,'game data','expected version 1');
  const {cards,relics,statuses,characters,party,events} = data;
  records(cards,'cards',(card,path,id) => {
    checkCard(card,path,id);
    if (card.art !== undefined) need(typeof card.art === 'string' && /^assets\/cards\/[a-z0-9-]+\.webp$/.test(card.art) &&
      assets?.has(card.art),path,'missing card art ' + card.art);
  },Object.keys(legacySlotRules));
  records(relics,'relics',(relic,path,id) => {
    fields(relic,path,['name','icon','rarity','text']);
    need(text(relic.name) && text(relic.text) && iconIds.includes(relic.icon),path,'invalid display fields');
    need(['emberCore','forgeCore'].includes(id) ? relic.rarity === 'boss' : rarities.includes(relic.rarity),path,'invalid relic rarity');
  },Object.keys(published.relics));
  records(statuses,'statuses',(status,path,id) => {
    fields(status,path,['name','target','mark','text']);
    need(text(status.name) && text(status.mark) && text(status.text),path,'invalid display fields');
    need(status.target === (['cursed','cardBurn','stunned'].includes(id) ? 'card' : 'die'),path,'the status target is fixed by the engine');
  },Object.keys(published.statuses));
  for (const group of ['enemyEffects','playerDebuffs','obstructions']) {
    records(data[group],group,(description,path) => need(Array.isArray(description) &&
      (description.length === 2 || description.length === 3 && ['hex','ward','buff','harm','poison'].includes(description[2])) &&
      text(description[0]) && text(description[1]),path,'expected a name, description, and optional icon'),Object.keys(published[group]));
  }
  const offer = card => rarities.includes(card.rarity);
  const drop = relic => rarities.includes(relic.rarity);
  records(characters,'characters',(character,path) => {
    fields(character,path,['name','archetype','traitTag','icon','starter','relics','base','unlocks']);
    need(text(character.name) && text(character.archetype) && characterTraitTags.includes(character.traitTag) &&
      iconIds.includes(character.icon),path,'invalid character display fields or trait');
    refs([character.starter],cards,path + '.starter');
    refs(character.base,cards,path + '.base',{test:offer});
    refs(character.unlocks,cards,path + '.unlocks',{test:offer});
    refs(character.relics,relics,path + '.relics',{test:drop});
  },playableIds);
  const fixedPairs = playableIds.flatMap((left,index) => playableIds.slice(index+1).map(right => left + '-' + right));
  records(data.pairs,'pairs',(pair,path,id) => {
    fields(pair,path,['ids','cards']);
    need(Array.isArray(pair.ids) && pair.ids.join('-') === id,path,'the fixed pair must keep its original members');
    refs(pair.cards,cards,path + '.cards',{test:offer});
  },fixedPairs);
  fields(party,'party',['sharedDeck','sharedRelics']);
  refs(party.sharedDeck,cards,'party.sharedDeck',{min:1,repeats:true});
  refs(party.sharedRelics,relics,'party.sharedRelics',{test:drop});
  need(new Set(Object.values(characters).flatMap(character => character.base)).size >= 1,'characters','the party needs cards in its base pool');
  records(data.legacyCharacters,'legacyCharacters',(character,path) => {
    fields(character,path,['name','icon','starters','offers']);
    need(text(character.name) && iconIds.includes(character.icon),path,'invalid character display fields');
    refs(character.starters,cards,path + '.starters',{min:1,repeats:true});
    refs(character.offers,cards,path + '.offers',{test:offer,min:1});
  },['knight','warrior']);

  records(events,'events',(event,path) => {
    fields(event,path,['name','text','options'],['act','retired','when']);
    need(text(event.name) && text(event.text),path,'name and event text are required');
    need(!('act' in event) || acts.includes(event.act),path,'invalid act');
    need(!('retired' in event) || event.retired === true,path,'retired must be true');
    need(Array.isArray(event.options) && event.options.length > 0 && event.options.length <= 12,path,'expected 1–12 choices');
    const tag = value => text(value) && value === value.trim();
    if ('when' in event) {
      need(Array.isArray(event.when),path + '.when','expected tag conditions');
      for (const condition of event.when) {
        need(plain(condition) && Object.keys(condition).length === 1 &&
          Object.entries(condition).every(([kind,value]) => Object.hasOwn(tagConditionTypes,kind) && tag(value)),
        path + '.when','expected one tag condition with a non-empty tag');
      }
    }
    const actions = [];
    for (const [index,option] of event.options.entries()) {
      need(Array.isArray(option) && [3,4].includes(option.length) && text(option[0]) &&
        typeof option[1] === 'string' && typeof option[2] === 'string',path,'invalid event choice');
      if (option.length === 4) {
        const where = path + '.options[' + index + '].grantRunTags';
        fields(option[3],path + '.options[' + index + ']',['grantRunTags']);
        const {grantRunTags} = option[3];
        need(Array.isArray(grantRunTags) && grantRunTags.every(tag),where,'expected non-empty tag names');
        need(distinct(grantRunTags.map(normalizeSceneTag)),where,'duplicate tag');
      }
      const action = option[2];
      if (action.startsWith('fight:')) {
        const id = action.slice(6);
        const fight = Object.hasOwn(encounters,id) && encounters[id];
        need(fight,path,'unknown encounter ' + id);
        need(event.retired || !fight.retired,path,'active event references disabled encounter ' + id);
        need(event.retired || fight.tier === 'event' && fight.act === event.act,path,'fight must be an event encounter in the same act');
      } else need(eventActions.includes(action),path,'unsupported action ' + action);
      actions.push(action);
    }
    need(distinct(actions),path,'event actions must be unique');

  });
  for (const act of acts) {
    need(Object.values(events).some(event => !event.retired && (!event.act || event.act === act)),'events','act ' + act + ' needs an active event');
  }
  checkBalance(data.balance);
  return data;
}

export function generateGameData(data) {
  return '// Generated by tools/build-game-data.mjs.\nexport const gameData = ' + JSON.stringify(data,null,2) + ';\n';
}
