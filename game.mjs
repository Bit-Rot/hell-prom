import {cards, events, eventsById} from './content.mjs';
import {gameData} from './game-data.mjs';
import {actAt, bossSchedule, bossDue, createCampaign, frontier, nextBoss, revealTreasureWave} from './campaign-map.mjs';
import {encounterPools, encounters, enemyHealth, foes} from './encounters.mjs';
import {eldritchFoes} from './eldritch-catalogue.mjs';
import {enterDialogue} from './dialogue.mjs';
import {GameplayTags,matchesGameplayConditions} from './gameplay-tags.mjs';
import {relics} from './relics.mjs';
import {buildRunContent, partyTraitTags, playableIds} from './roster.mjs';
import {statuses} from './statuses.mjs';
import {advanceMove, initializeMove, moveStatuses, playerDebuffs} from './enemy-rules.mjs';
import {cardRarityWeights, combatGold, fightXp, normalizeProgression, progressionOptions, xpToNextLevel} from './progression.mjs';

const {campaign, rewards, shop:shopBalance, progression} = gameData.balance;
const CARD_RARITIES = ['rare','uncommon','common'];
export const eventActions = ['leave','heal','small-heal','vent-heal','event-uncommon','event-common',
  'event-reward','event-transform','event-upgrade','event-remove','event-relic','event-double'];
export const eventId = event => event && Object.keys(eventsById).find(id => eventsById[id] === event);

// Keep the effect of these relics on runs that already have them.
const OPENING_DIE_RELICS = ['emberCore','forgeCore'];
const ENEMY_ATTACK_SCALE = 1.12;
const ENEMY_ATTACK_BOOST = 1.25;
const d6 = rng => Math.floor(rng() * 6) + 1;
const scaled = (base, strength, weak, vulnerable = 0) =>
  Math.floor(Math.max(0, base + strength) * (weak ? 0.75 : 1) * (vulnerable ? 1.5 : 1));

export function seededRandom(seed) {
  let state = 2166136261;
  for (const char of String(seed)) state = Math.imul(state ^ char.codePointAt(0), 16777619);
  return randomFromState(state);
}

export function randomFromState(state) {
  const random = () => {
    state = (state + 0x6D2B79F5) | 0;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
  random.getState = () => state;
  return random;
}

export function shuffled(items, rng) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; --i) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function slotRules(instance) {
  const spec = cards[instance.key];
  return expandSlotRules(instance.savedSlots ?? (instance.up && !instance.dampened ? spec.upgradedSlots : spec.slots));
}

export function expandSlotRules(rules) {
  return rules.flatMap(rule =>
    rule === '**' || rule === '***' ? Array(rule.length).fill(rule) : [rule]);
}

export function accepts(rule, value) {
  const face = stackableFace(rule);
  if (face) return value === face;
  if (rule === '*' || rule.startsWith('*') || rule.startsWith('(')) return true;
  if (rule === 'O') return value % 2 === 1;
  if (rule === 'E') return value % 2 === 0;
  if (rule.endsWith('+')) return value >= Number(rule.slice(0, -1));
  if (rule.endsWith('-')) return value <= Number(rule.slice(0, -1));
  return value === Number(rule);
}

export function stackableFace(rule) {
  return /^[1-6]\*$/.test(rule) ? Number(rule[0]) : 0;
}

export function countdownCost(rule) {
  return rule?.startsWith('(') ? Number(rule.slice(1,-1)) : 0;
}

export function countdownTarget(instance,index = 0) {
  return countdownCost(slotRules(instance)[index]);
}

const upgraded = card => card.up && !card.dampened;
export function reuseCount(card) {
  const spec = cards[card.key];
  const reuses = upgraded(card) ? spec.upgradedReusable ?? spec.reusable : spec.reusable;
  return reuses === true ? Infinity : reuses ?? 0;
}

const hasCommitments = card => card.sockets.some(socket => socket.length) || card.progress.some(Boolean);

export function enemyIntent(enemy,battle) {
  if (enemy.revive) return {wait:enemy.revive === 1 ? 'Returning' : 'Recovering'};
  if (enemy.fuse) return enemy.fuseWait ? {wait:'About to explode'} : {wait:'Explodes for ' + enemy.fuse};
  if (enemy.stun) return {wait:'Interrupted'};
  const profile = enemy.profile ?? foes[enemy.key];
  const move = profile.moves[enemy.next];
  const {summon,summons,...intent} = move;
  const available = (summon || summons) && (move.repeatSummon || !enemy.summoned && !enemy.spawned) &&
    (!battle || battle.enemies.filter(foe => foe.hp > 0 || foe.revive || foe.fuse).length < 4);
  const bonus = (enemy.effects?.vigor ?? 0) + (move.steamDamage ? enemy.effects.steam ?? 0 : 0) +
    (move.speedDamage ? enemy.stolenDexterity ?? 0 : 0);
  const intensity = enemy.effects?.intensity ?? 0;
  const vulnerable = battle?.afflictions.vulnerable ? 1.5 : 1;
  const flank = enemy.effects?.flank && battle && battle.target !== enemy.id ? 1.5 : 1;
  const previousDamage = Math.round((move.damage ?? 0) * ENEMY_ATTACK_SCALE);
  const baseDamage = profile.unscaledAttack || Object.hasOwn(eldritchFoes,enemy.key) ? move.damage ?? 0 :
    Math.round(previousDamage * ENEMY_ATTACK_BOOST);
  const attack = scaled(baseDamage,enemy.strength + bonus,enemy.weak);
  const damage = move.damage === undefined ? undefined :
    Math.max(0,Math.floor(attack * vulnerable * flank) - (battle?.reduce ?? 0)) +
      (battle?.afflictions.tainted ?? 0);
  const amplify = status => ({...status,count:Math.min(3,status.count + intensity)});
  return {
    ...intent,
    ...(available ? summons ? {summons} : {summon} : {}),
    ...(move.block ? {block:move.block + (enemy.dexterity ?? 0)} : {}),
    ...(move.status && intensity ? {status:amplify(move.status)} : {}),
    ...(move.statuses && intensity ? {statuses:move.statuses.map(amplify)} : {}),
    ...(move.rampHits ? {times:move.times + enemy.history.filter(id => id === move.id).length} : {}),
    damage,
  };
}

export function canUpgrade(card) {
  const spec = cards[card.key];
  return !card.up && (spec.text !== spec.upgraded || spec.slots.join() !== spec.upgradedSlots.join() ||
    (spec.upgradedDetail ?? spec.detail) !== spec.detail || reuseCount({...card,up:true}) !== reuseCount(card));
}

export class Game {
  constructor(rng = Math.random, selection = playableIds, startingStats = {}, unlocks = [], {permanentTags, dialogueScenes = [], combatDialogue = {}} = {}) {
    const {starters, ...content} = buildRunContent(selection,unlocks);
    this.tags = new GameplayTags({permanentTags, runTags:partyTraitTags(content.characterIds)});
    Object.assign(this,content);
    if (typeof selection === 'string') this.character = selection;
    this.rng = rng;
    const seed = Math.floor(rng() * 4294967296);
    this.enemyRng = seededRandom(seed + ':enemy-moves');
    this.dialogueRng = seededRandom(seed + ':dialogue');
    this.dialogueScenes = dialogueScenes;
    this.combatDialogue = combatDialogue;
    this.dialogue = null;
    this.map = createCampaign(seed);
    this.encounterStreams = encounterPools.map((pools,act) => Object.fromEntries(
      Object.entries(pools).map(([tier,items]) => [tier,{items,bag:[],rng:seededRandom(seed + ':' + act + ':' + tier)}]),
    ));
    this.eventStream = {items:events,bag:[],rng:seededRandom(seed + ':events')};
    this.shopRng = seededRandom(seed + ':shop');
    this.lootRng = seededRandom(seed + ':loot');
    this.draftRng = seededRandom(seed + ':level-up');
    this.normalFights = [0,0,0];
    this.gold = rewards.openingGold;
    this.paidRemovals = 0;
    this.id = 0;
    this.stats = {...normalizeProgression(), luck:0, ...startingStats};
    this.maxHp = campaign.baseHp + this.stats.maxHpBonus;
    this.hp = this.maxHp;
    this.rareOffset = rewards.rareOffset;
    this.level = 1;
    this.xp = 0;
    this.levelUpRewards = [];
    this.bannedCards = new Set();
    this.deck = starters.map(key => this.makeCard(key));
    this.relics = [];
    this.advance();
    enterDialogue(this,'opening');
  }

  makeCard(key, up = false) { return {id: ++this.id, key, up}; }
  sample(items, count) { return shuffled(items, this.rng).slice(0, count); }
  has(relic) { return this.relics.includes(relic); }

  reward(source, forced = null, {levelUp = false, previous = []} = {}) {
    const options = [];
    const rng = levelUp ? this.draftRng : this.rng;
    for (let i = 0; i < rewards.cardChoices; i++) {
      let rarity = forced;
      const eligible = Object.fromEntries(CARD_RARITIES.map(tier => [
        tier, this.pool[tier].filter(key => !options.includes(key) && !(levelUp && this.bannedCards.has(key))),
      ]));
      const fresh = Object.fromEntries(CARD_RARITIES.map(tier => [
        tier, eligible[tier].filter(key => !previous.includes(key)),
      ]));
      const pool = CARD_RARITIES.some(tier => fresh[tier].length) ? fresh : eligible;
      if (!rarity) {
        const [rare, uncommon] = rewards.cardOdds[source];
        const offset = source === 'event' ? 0 : this.rareOffset;
        const weights = cardRarityWeights(rare,uncommon,offset,levelUp ? this.stats.luck : 0);
        const total = CARD_RARITIES.reduce((sum,tier) => sum + (pool[tier].length ? weights[tier] : 0),0);
        if (total) {
          let roll = rng() * total;
          rarity = CARD_RARITIES.find(tier => pool[tier].length && (roll -= weights[tier]) < 0);
        }
      }
      if (!pool[rarity]?.length) rarity = CARD_RARITIES.find(tier => pool[tier].length);
      if (!rarity) break;
      const candidates = pool[rarity];
      options.push(levelUp ? candidates[Math.floor(rng() * candidates.length)] : this.sample(candidates, 1)[0]);
      if (!forced && source !== 'event') {
        this.rareOffset = rarity === 'rare' ? rewards.rareOffset : Math.min(rewards.rareOffsetCap, this.rareOffset + 1);
      }
    }
    return options;
  }

  get nextLevelXp() { return xpToNextLevel(this.level); }
  get skipXp() { return Math.round(this.nextLevelXp * progression.skipXpPercent / 100); }
  get levelUpReward() { return this.levelUpRewards[0]; }

  grantXp(amount, source) {
    this.xp += amount;
    while (this.xp >= this.nextLevelXp) {
      this.xp -= this.nextLevelXp;
      this.level++;
      this.levelUpRewards.push({level:this.level, source, options:null});
    }
  }

  openLevelUpReward() {
    const reward = this.levelUpReward;
    if (this.phase !== 'reward' || !reward) return false;
    reward.options ??= this.reward(reward.source,null,{levelUp:true});
    return true;
  }

  takeLevelUpCard(key) {
    if (this.phase !== 'reward' || !this.levelUpReward?.options?.includes(key)) return false;
    this.deck.push(this.makeCard(key));
    this.levelUpRewards.shift();
    return true;
  }

  get canSkipLevelUp() {
    return this.phase === 'reward' && !!this.levelUpReward?.options &&
      (this.stats.infiniteSkips === true || this.stats.skips > 0);
  }

  skipLevelUp() {
    if (!this.canSkipLevelUp) return false;
    const reward = this.levelUpReward;
    if (this.stats.infiniteSkips !== true) this.stats.skips--;
    this.levelUpRewards.shift();
    this.grantXp(this.skipXp,reward.source);
    return true;
  }

  rerollLevelUp() {
    const reward = this.levelUpReward;
    if (this.phase !== 'reward' || !reward?.options || this.stats.rerolls <= 0) return false;
    this.stats.rerolls--;
    reward.options = this.reward(reward.source,null,{levelUp:true, previous:reward.options});
    return true;
  }

  get canBanishLevelUp() {
    return this.phase === 'reward' && !!this.levelUpReward?.options && this.stats.bans > 0 &&
      Object.values(this.pool).flat().filter(key => !this.bannedCards.has(key)).length > 1;
  }

  banishLevelUpCard(key) {
    if (!this.canBanishLevelUp || !this.levelUpReward.options.includes(key)) return false;
    this.stats.bans--;
    this.bannedCards.add(key);
    this.levelUpRewards.shift();
    return true;
  }

  get act() { return actAt(this.map.turn + Number(this.phase === 'map'),this.map); }
  get bossDeadline() { return this.phase === 'battle' && this.battle.kind === 'boss' ? this.map.turn : nextBoss(this.map); }
  get bossReady() { return this.phase === 'map' && bossDue(this.map); }
  get handSize() {
    const {handSizeBonus} = this.stats;
    return campaign.baseHandSize + (progressionOptions.handSizeBonus.steps.includes(handSizeBonus) ? handSizeBonus : 0);
  }
  get openingDice() { return campaign.openingDice + OPENING_DIE_RELICS.filter(key => this.has(key)).length; }

  bagDraw(stream,eligible = () => true) {
    let index = stream.bag.findLastIndex(eligible);
    if (index < 0) {
      if (!stream.items.some(eligible)) return undefined;
      stream.bag = shuffled(stream.items,stream.rng);
      index = stream.bag.findLastIndex(eligible);
      if (stream.bag[index] === stream.last) {
        const first = stream.bag.findIndex(eligible);
        [stream.bag[first],stream.bag[index]] = [stream.bag[index],stream.bag[first]];
      }
    }
    [stream.last] = stream.bag.splice(index,1);
    return stream.last;
  }

  canEncounter(key) {
    const encounter = Object.hasOwn(encounters,key) && encounters[key];
    return Boolean(encounter && !encounter.retired && matchesGameplayConditions(this,encounter.when));
  }

  advance() {
    this.phase = 'map';
    this.choice = null;
    this.battle = null;
    revealTreasureWave(this.map);
  }

  explore(id) {
    if (this.dialogue || this.phase !== 'map' || this.bossReady || !nextBoss(this.map) || !frontier(this.map).has(id)) return false;
    const tile = this.map.tiles.find(entry => entry.id === id);
    const act = actAt(this.map.turn + 1,this.map) - 1;
    let tier;
    if (tile.chest === undefined) {
      if (tile.kind === 'elite') tier = 'elite';
      if (tile.kind === 'normal') tier = this.normalFights[act] < campaign.easyFights ? 'easy' : 'hard';
    }
    const encounter = tier && this.bagDraw(this.encounterStreams[act][tier],key => this.canEncounter(key));
    if (tier && !encounter) return false;
    tile.visited = true;
    this.map.last = id;
    this.map.turn++;
    if (tile.chest !== undefined) {
      this.treasure = this.dropRelic('treasure',tile.chest);
      delete tile.chest;
      this.phase = 'treasure';
      return true;
    }
    if (encounter) {
      if (tile.kind === 'normal') this.normalFights[act]++;
      return this.startBattle(encounter);
    }
    this.phase = tile.kind;
    if (this.phase === 'event') {
      const available = event => (!event.act || event.act === act + 1) &&
        matchesGameplayConditions(this,event.when) && event.options.some(([, ,action]) =>
        !action.startsWith('fight:') || this.canEncounter(action.slice(6)));
      const {items,bag} = this.eventStream;
      if (!items.some(available) && !bag.some(available)) {
        this.event = null;
        this.advance();
        return true;
      }
      do {
        this.event = this.bagDraw(this.eventStream);
      } while (this.event && !available(this.event));
      this.eventOffers = new Map();
    }
    if (this.phase === 'shop') this.stockShop();
    if (this.phase === 'camp') enterDialogue(this,'camp');
    return true;
  }

  startBoss() {
    if (this.dialogue || !this.bossReady) return false;
    const stream = this.encounterStreams[actAt(this.map.turn + 1,this.map) - 1].boss;
    const encounter = this.bagDraw(stream,key => this.canEncounter(key));
    if (!encounter) return false;
    this.map.turn++;
    for (const tile of this.map.tiles) delete tile.chest;
    return this.startBattle(encounter);
  }

  makeEnemy(key,id,offset = 0) {
    const profile = this.standaloneProfiles?.[key];
    const spec = profile ?? foes[key];
    const rolledHp = spec.hp[0] + Math.floor(this.rng() * (spec.hp[1] - spec.hp[0] + 1));
    const hp = profile ? rolledHp : enemyHealth(key,rolledHp);
    return {id,key,...(profile ? {profile} : {}),hp,maxHp:hp,next:offset % spec.moves.length,slot:offset,block:0,strength:0,
      weak:0,vulnerable:0,poison:0,...spec.startingStats,effects:{...spec.effects},history:[],hpLost:0,attacked:false};
  }

  startBattle(key, fromEvent, eventGrantRunTags) {
    if (this.dialogue || !this.canEncounter(key)) return false;
    return this.beginCombat(encounters[key],key,fromEvent,eventGrantRunTags);
  }

  beginCombat(encounter,key,fromEvent,eventGrantRunTags) {
    const enemies = encounter.enemies.map((foe,i) => {
      const enemy = this.makeEnemy(foe,i,encounter.enemies.slice(0,i).filter(other => other === foe).length);
      if (['chapel-briar','thread-leech','gravel-mite','cotton-tick','amber-darter'].includes(foe)) enemy.slot = i;
      return enemy;
    });
    if (encounter.reserves) {
      const recruit = this.sample(encounter.reserves,1)[0];
      enemies.push(this.makeEnemy(recruit,enemies.length));
    }
    this.phase = 'battle';
    this.battle = {
      encounter:key, kind:fromEvent ? 'event' : ['easy','hard'].includes(encounter.tier) ? 'normal' : encounter.tier,
      ...(fromEvent ? {eventId:fromEvent} : {}),
      ...(eventGrantRunTags?.length ? {eventGrantRunTags:[...eventGrantRunTags]} : {}),
      enemies, target:0, turn:0, draw:shuffled(this.deck,this.rng), discard:[], exhaust:[],
      exerted:[], waiting:new Set(), reusableUses:new Map(), rodCharge:new Map(), ratchetCharge:new Map(), ghostCards:new Set(), fury:0, reduce:0, survive:false,
      aiRng:this.enemyRng, afflictions:{}, casts:0, skills:0, tempDexterity:0,
      hand:Array(this.handSize).fill(null), dice:[], rerolls:0, block:0, weak:0, tempStrength:0,
      strength:Number(this.has('iron')) + Number(this.has('tendon')),
      dexterity:Number(this.has('leather')) + Number(this.has('footing')),
      thorns:3 * Number(this.has('thorns')) + 2 * Number(this.has('bramble')),
      plating:2 * Number(this.has('scales')), attacks:0, statusQueue:[], carried:[], notice:'',
      cardEffects:{angry:0,calculus:0,shields:false,flint:0,loaded:0,echo:0,watchtower:0,spillover:0}, pending:null, line:'', hit:[], lost:0,
    };
    for (const enemy of enemies) {
      const profile = enemy.profile ?? foes[enemy.key];
      initializeMove(this,enemy,profile);
      const summoner = profile.summoner;
      const parent = summoner && enemies.find(ally => ally.key === summoner);
      if (parent) enemy.parent = parent.id;
    }
    for (const index of this.battle.hand.keys()) this.fill(index);
    if (this.has('polish')) for (const hand of this.battle.hand) if (hand) this.temper(hand);
    if (this.has('balm')) this.heal(2);
    for (const enemy of enemies) {
      if (this.has('hush')) this.debuffEnemy(enemy,'weak',1);
      if (this.has('fracture')) this.debuffEnemy(enemy,'vulnerable',1);
      if (this.has('volley')) this.damageEnemy(enemy,4);
    }
    if (!this.clearBattleIfDone()) {
      this.startTurn();
      if (!this.standalone && this.phase === 'battle') enterDialogue(this,'battle',key);
    }
    return true;
  }

  fill(index) {
    const battle = this.battle;
    if (battle.waiting.has(index)) return;
    if (!battle.draw.length && battle.discard.length) {
      battle.draw = shuffled(battle.discard, this.rng);
      battle.discard = [];
    }
    const instance = battle.draw.pop();
    const dampened = instance?.up && battle.enemies.some(foe => foe.hp > 0 && foe.effects.dampen);
    const card = instance ? {...instance,dampened,statuses:[]} : null;
    if (card) this.clearSockets(card);
    battle.hand[index] = card;
    if (instance && !instance.obstruction && battle.bound > 0) {
      battle.bound--;
      battle.hand[index].statuses.push('stunned');
    }
  }

  clearSockets(hand) {
    delete hand.savedSlots;
    hand.sockets = hand.obstruction ? [] : slotRules(hand).map(() => []);
    hand.progress = hand.sockets.map(() => 0);
  }

  temper(hand) {
    if (hand.obstruction) return;
    hand.up = true;
    hand.dampened = this.battle.enemies.some(foe => foe.hp > 0 && foe.effects.dampen);
    this.clearSockets(hand);
  }

  addDie(value = d6(this.rng), effects = []) {
    const die = {id:++this.id,value,statuses:effects};
    this.battle.dice.push(die);
    return die;
  }

  startTurn() {
    const battle = this.battle;
    battle.turn++;
    battle.rerollsUsed = 0;
    battle.countdownsCompleted = 0;
    battle.cardBlockGained = false;
    battle.cardBlockSpent = false;
    battle.rerollStrength = 0;
    battle.pressTriggered = false;
    battle.relayTriggered = false;
    battle.pistonTriggered = false;
    battle.riposteTriggered = false;
    battle.usedSix = false;
    battle.rerollFloor = 0;
    battle.trayTriggered = false;
    battle.bellTriggered = false;
    battle.reusableUses.clear();
    battle.reduce = 0;
    battle.casts = 0;
    battle.skills = 0;
    battle.tempDexterity = 0;
    battle.bound = battle.afflictions.bound ?? 0;
    for (const enemy of battle.enemies) {
      enemy.hpLost = 0;
      enemy.attacked = false;
      if (enemy.hp > 0 && enemy.effects.rampart) {
        const partner = battle.enemies.find(ally => ally.key === 'rivet-sniper' && ally.hp > 0);
        if (partner) partner.block += enemy.effects.rampart;
      }
    }
    battle.discard.push(...battle.exerted);
    battle.exerted.length = 0;
    const waiting = [...battle.waiting];
    battle.waiting.clear();
    for (const index of waiting) this.fill(index);
    if (!battle.cardEffects.shields) battle.block = 0;
    battle.strength += battle.cardEffects.angry;
    battle.tempStrength = 0;
    const opening = battle.turn === 1;
    const third = battle.turn % 3 === 0;
    battle.rerolls = 1 + Number(third && this.has('cycle'));
    battle.block += battle.plating + 5 * Number(opening && this.has('bulwark'));
    const roll = this.openingDice + Number(third && this.has('dice')) + Number(third && this.has('rhythm')) +
      Number(opening && this.has('opening')) + Number(!opening && !battle.attacks && this.has('patience'));
    battle.attacks = 0;
    battle.dice = [];
    const openingRoll = Array.from({length:roll},() => this.addDie());
    this.applyStatuses(openingRoll);
    battle.dice.push(...battle.carried);
    battle.carried = [];
    const nailBats = battle.hand.filter(card => !card?.obstruction && card?.key === 'nail-bat');
    if (nailBats.length) {
      const hpBefore = this.hp;
      for (const _ of nailBats) this.damagePlayer(2, {piercing:true});
      const lost = hpBefore - this.hp;
      if (lost) battle.line = 'Nail Bat · Lost ' + lost + ' HP';
      if (this.clearBattleIfDone()) return;
    }
    if (this.has('spark')) {
      for (const enemy of battle.enemies) this.damageEnemy(enemy, 3);
      this.clearBattleIfDone();
    }
  }

  applyStatuses(openingRoll) {
    const {battle} = this;
    const order = id => id === 'frozen' ? 0 : 1;
    for (const {id,count} of battle.statusQueue.sort((a,b) => order(a.id)-order(b.id))) {
      const picks = statuses[id].target === 'card' ? battle.hand.filter(hand => hand && !hand.obstruction) : openingRoll;
      const eligible = picks.filter(item => !item.statuses.includes(id) &&
        (id !== 'blind' || !item.statuses.includes('frozen')));
      const affected = id === 'frozen' ? eligible.sort((a,b) => b.value-a.value || a.id-b.id) : shuffled(eligible,this.rng);
      for (const item of affected.slice(0,count)) {
        item.statuses.push(id);
        if (id === 'frozen') item.value = 1;
      }
    }
    battle.statusQueue = [];
  }

  targetEnemy(id) {
    if (this.dialogue || this.phase !== 'battle' || !this.battle.enemies.find(e => e.id === id && e.hp > 0)) return false;
    this.battle.target = id;
    return true;
  }

  findDie(id) {
    const loose = this.battle.dice.find(die => die.id === id);
    if (loose) return {die:loose};
    for (const hand of this.battle.hand) {
      if (!hand) continue;
      for (const socket of hand.sockets) {
        const die = socket.find(entry => entry.id === id);
        if (die) return {die, socket};
      }
    }
    return null;
  }

  chargeOf(die) { return die.value + (this.has('chemical') ? 2 : 0); }

  remaining(hand,index = 0) {
    return Math.max(0,countdownTarget(hand,index) - hand.progress[index]);
  }

  whirlwindHits(hand) {
    return hand.sockets[0].length;
  }

  ratchetBlock(hand) {
    return this.battle.ratchetCharge.get(hand.id) ?? 0;
  }

  castBlockCost(hand) {
    return hand.key === 'iron-charge' ? this.remaining(hand) : 0;
  }

  freeCast(hand) {
    return hand.key === 'ratchet-guard' ||
      hand.key === 'guarded-cut' && !hand.sockets[0].length && this.battle.block >= 10;
  }

  canPlace(id,index,socketIndex) {
    if (this.dialogue || this.phase !== 'battle' || this.battle.pending) return false;
    const hand = this.battle.hand[index];
    const die = this.battle.dice.find(entry => entry.id === id);
    if (!hand || !die || hand.obstruction) return false;
    if (socketIndex === -1) return hand.statuses.includes('stunned');
    if (!this.canUse(hand) || hand.statuses.includes('stunned') || !hand.sockets[socketIndex]) return false;
    const rule = slotRules(hand)[socketIndex];
    const destination = hand.sockets[socketIndex];
    if (countdownCost(rule)) return this.remaining(hand,socketIndex) > 0;
    if (!stackableFace(rule) && destination.length) return false;
    return die.statuses.includes('blind') || this.acceptsFace(hand,rule,die.value);
  }

  acceptsFace(hand,rule,value) {
    if (rule === '**' || rule === '***') {
      return hand.sockets.flat().every(die => die.value === value);
    }
    return accepts(rule,value);
  }

  placeDie(id,index,socketIndex) {
    if (!this.canPlace(id,index,socketIndex)) return false;
    const battle = this.battle;
    const hand = battle.hand[index];
    const dieIndex = battle.dice.findIndex(die => die.id === id);
    const [die] = battle.dice.splice(dieIndex,1);
    battle.hit = [];
    battle.lost = 0;
    battle.notice = '';
    battle.line = cards[hand.key].name;
    if (die.statuses.includes('dieBurn')) this.damagePlayer(2);
    if (this.hp <= 0) {
      this.clearBattleIfDone();
      return true;
    }
    if (socketIndex === -1) {
      hand.statuses = hand.statuses.filter(id => id !== 'stunned');
      battle.notice = cards[hand.key].name + ' unlocked';
    } else {
      if (die.statuses.includes('ghost')) battle.ghostCards.add(hand.id);
      const rule = slotRules(hand)[socketIndex];
      if (!this.acceptsFace(hand,rule,die.value)) {
        battle.notice = 'Blind die failed the socket rule';
        this.consumeCard(index,false,false);
      } else {
        hand.sockets[socketIndex].push(die);
        if (countdownCost(rule)) this.commitCountdownDie(hand,socketIndex,die);
      }
    }
    if (battle.notice) battle.line = battle.notice;
    this.clearBattleIfDone();
    return true;
  }

  advanceCountdown(hand,index,amount) {
    const remaining = this.remaining(hand,index);
    if (!remaining) return;
    hand.progress[index] += Math.min(remaining,amount);
    if (amount < remaining) return;
    const battle = this.battle;
    battle.countdownsCompleted = (battle.countdownsCompleted ?? 0) + 1;
    if (battle.cardEffects.watchtower) this.block(battle.cardEffects.watchtower);
    if (battle.cardEffects.pistonEngine && !battle.pistonTriggered) {
      battle.pistonTriggered = true;
      battle.rerolls++;
      battle.tempStrength += battle.cardEffects.pistonEngine;
    }
    if (battle.cardEffects.pressureBell && !battle.bellTriggered) {
      const target = battle.enemies.find(enemy => enemy.id === battle.target && enemy.hp > 0);
      if (target) {
        battle.bellTriggered = true;
        this.debuffEnemy(target,'vulnerable',1);
      }
    }
  }

  closestCountdown(excludedCardId) {
    let closest;
    for (const card of this.battle.hand) {
      if (!card || card.obstruction || card.id === excludedCardId) continue;
      for (const [socket, rule] of slotRules(card).entries()) {
        if (!countdownCost(rule)) continue;
        const remaining = this.remaining(card,socket);
        if (remaining > 0 && (!closest || remaining < closest.remaining)) {
          closest = {card,socket,remaining};
        }
      }
    }
    return closest;
  }

  advanceClosestCountdown(amount, excludedCardId) {
    const project = this.closestCountdown(excludedCardId);
    if (project) this.advanceCountdown(project.card,project.socket,amount);
  }

  commitCountdownDie(hand,index,die) {
    const battle = this.battle;
    const charge = this.chargeOf(die);
    const overflow = charge - this.remaining(hand,index);
    this.advanceCountdown(hand,index,charge);
    if (overflow > 0 && battle.cardEffects.spillover) {
      for (const enemy of battle.enemies) this.damageEnemy(enemy,overflow*battle.cardEffects.spillover);
    }
    for (let i = 0; i < battle.cardEffects.echo; i++) {
      const unfinished = battle.hand.flatMap(card => !card || card.obstruction ? [] :
        slotRules(card).flatMap((rule,socket) => countdownCost(rule) && this.remaining(card,socket) > 0 &&
          (card !== hand || socket !== index) ? [{card,socket}] : []));
      if (!unfinished.length) break;
      const {card,socket} = unfinished[Math.floor(this.rng()*unfinished.length)];
      this.advanceCountdown(card,socket,die.value);
    }
  }

  reroll(id) {
    const battle = this.battle;
    if (this.dialogue || this.phase !== 'battle' || battle.pending || battle.rerolls <= 0) return false;
    const index = battle.dice.findIndex(die => die.id === id);
    if (index < 0) return false;
    const [die] = battle.dice.splice(index,1);
    battle.hit = [];
    battle.lost = 0;
    battle.notice = '';
    battle.line = 'Rerolled a die';
    battle.rerolls--;
    battle.rerollsUsed = (battle.rerollsUsed ?? 0) + 1;
    for (const enemy of battle.enemies) {
      const {strengthOnReroll,loseStrength = 0} = enemy.effects;
      if (enemy.hp <= 0 || !strengthOnReroll) continue;
      enemy.strength += strengthOnReroll;
      enemy.effects.loseStrength = loseStrength + strengthOnReroll;
    }
    battle.tempStrength += battle.cardEffects.calculus;
    const replacement = this.addDie(Math.max(d6(this.rng),battle.rerollFloor ?? 0),
      die.statuses.filter(id => id !== 'frozen'));
    battle.rerollFloor = 0;
    battle.tempStrength += battle.rerollStrength ?? 0;
    battle.rerollStrength = 0;
    if (battle.cardEffects.calibrationPress && !battle.pressTriggered) {
      battle.pressTriggered = true;
      if (replacement.value !== die.value) this.advanceClosestCountdown(battle.cardEffects.calibrationPress);
    }
    if (battle.cardEffects.catchTray && !battle.trayTriggered) {
      battle.trayTriggered = true;
      this.addDie(1);
    }
    for (const copy of this.deck) {
      if (copy.obstruction || copy.key !== 'ratchet-guard') continue;
      const card = battle.hand.find(hand => hand?.id === copy.id) ?? copy;
      battle.ratchetCharge.set(copy.id,this.ratchetBlock(card) + (upgraded(card) ? 2 : 1));
    }
    if (battle.cardEffects.flint) {
      const target = battle.enemies.find(enemy => enemy.id === battle.target && enemy.hp > 0);
      this.damageEnemy(target,battle.cardEffects.flint);
    }
    this.clearBattleIfDone();
    return replacement;
  }

  ready(hand) {
    if (!hand || !this.canUse(hand) || hand.statuses.includes('stunned')) return false;
    if (this.freeCast(hand)) return true;
    const cost = this.castBlockCost(hand);
    if (cost > 0 && this.battle.block >= cost) return true;
    return slotRules(hand).every((rule,index) => countdownCost(rule) ?
      this.remaining(hand,index) === 0 : hand.sockets[index].length > 0);
  }

  canUse(hand) {
    if (hand.obstruction) return false;
    const {afflictions,casts,skills,turn,reusableUses} = this.battle;
    return (reusableUses.get(hand.id) ?? 0) <= reuseCount(hand) &&
      (!afflictions.ringing || casts < afflictions.ringing) &&
      (!afflictions.smog || cards[hand.key].type !== 'skill' || skills < afflictions.smog) &&
      (hand.key !== 'polar-star' || turn % 2 === Number(hand.up && !hand.dampened));
  }

  addObstructions(kind,count = 1,pile = 'discard') {
    const cards = this.battle[pile];
    for (let i = 0; i < count; i++) {
      const obstruction = {id:++this.id,obstruction:kind};
      if (pile === 'draw') cards.splice(Math.floor(this.battle.aiRng() * (cards.length + 1)),0,obstruction);
      else cards.push(obstruction);
    }
  }

  debuffEnemy(enemy,key,amount) {
    if (enemy.hp <= 0 || !amount) return;
    if (enemy.effects.artifact) enemy.effects.artifact--;
    else enemy[key] += amount;
  }

  loseEnemyHp(enemy, amount) {
    const {battle} = this;
    const effects = enemy.effects;
    if (enemy.hp <= 0 || amount <= 0) return 0;
    if (effects.intangible) amount = Math.min(1,amount);
    if (effects.capHit) amount = Math.min(effects.capHit,amount);
    if (effects.hardened) amount = Math.min(Math.max(0,effects.hardened - enemy.hpLost),amount);
    if (effects.slippery && amount > 0) {
      effects.slippery--;
      amount = Math.min(amount,1);
    }
    const lost = Math.min(enemy.hp,amount);
    enemy.hp -= lost;
    enemy.hpLost += lost;
    if (lost && !battle.hit.includes(enemy.id)) battle.hit.push(enemy.id);
    if (!lost) return 0;
    if (!enemy.hp) {
      this.defeatEnemy(enemy);
      return lost;
    }
    if (effects.curl) {
      enemy.block += effects.curl;
      effects.curl = 0;
    }
    if (effects.asleep) effects.asleep = 0;
    if (effects.slumber) effects.slumber--;
    if (enemy.hp * 2 <= enemy.maxHp && (effects.plow || effects.shriek)) {
      if (effects.plow) enemy.strength = 0;
      effects.plow = effects.shriek = 0;
      const interrupt = foes[enemy.key].moves.findIndex(move => move.id === 'STUN');
      if (interrupt >= 0) enemy.next = interrupt;
      else enemy.stun = true;
    }
    if (foes[enemy.key].wake && !effects.asleep && !effects.slumber) this.wakeEnemy(enemy);
    return lost;
  }

  defeatEnemy(enemy) {
    const {battle} = this;
    const effects = enemy.effects;
    if (enemy.stolenGold) this.gold += enemy.stolenGold;
    if (enemy.stolenCard) battle.discard.push(enemy.stolenCard);
    battle.strength += enemy.stolenStrength ?? 0;
    battle.dexterity += enemy.stolenDexterity ?? 0;
    if (effects.infestation) this.summonEnemy(enemy,['thread-leech'],false);
    if (effects.steam) {
      enemy.fuse = effects.steam;
      enemy.fuseWait = 1;
    }
    if (effects.reattach && battle.enemies.some(ally => ally.hp > 0 && ally.effects.reattach)) enemy.revive = 2;
    if (effects.illusion && battle.enemies.some(ally => ally.hp > 0 && ally.id === enemy.parent)) enemy.revive = 1;
    if (effects.stock) {
      const count = effects.stock;
      this.transformEnemy(enemy,enemy.key);
      enemy.effects.stock = count - 1;
      return;
    }
    const lastNonMinionDefeated = !effects.minion &&
      !battle.enemies.some(ally => ally.hp > 0 && !ally.effects.minion);
    for (const ally of battle.enemies) {
      if (ally.hp <= 0) continue;
      const followsDefeatedEnemy = ally.spawned && ally.parent === enemy.id;
      if (ally.effects.minion && (followsDefeatedEnemy || !ally.spawned && lastNonMinionDefeated)) this.escapeEnemy(ally);
      else if (ally.effects.ravenous) {
        ally.strength += ally.effects.ravenous;
        ally.stun = true;
      } else if (ally.effects.crabRage) {
        ally.strength += 2;
        ally.block += ally.effects.crabRage;
      }
    }
    if (enemy.key === 'wick-warden') {
      const regent = battle.enemies.find(ally => ally.key === 'cinder-regent' && ally.hp > 0);
      const moves = regent && foes[regent.key].moves;
      if (moves?.[regent.next].id === 'BURN_BRIGHT_FOR_ME') regent.next = moves.findIndex(move => move.id === 'OFF_WITH_YOUR_HEAD');
    }
    if (effects.dampen) this.syncDampening();
  }

  syncDampening() {
    const {battle} = this;
    const active = battle.enemies.some(foe => foe.hp > 0 && foe.effects.dampen);
    for (const card of battle.hand) {
      if (!card?.up || !!card.dampened === active || hasCommitments(card)) continue;
      card.dampened = active;
      this.clearSockets(card);
    }
  }

  wakeEnemy(enemy) {
    const key = foes[enemy.key].wake;
    const current = foes[enemy.key].moves[enemy.next].id;
    if (key && ['SLEEP','SNORE','SLEEP_MOVE_2'].includes(current)) {
      enemy.next = foes[enemy.key].moves.findIndex(move => move.id === key);
      if (enemy.key === 'loam-beetle') enemy.effects.plating = 0;
    }
  }

  transformEnemy(enemy,key) {
    const next = this.makeEnemy(key,enemy.id);
    next.slot = enemy.slot;
    next.parent = enemy.parent;
    next.changed = true;
    for (const field of Object.keys(enemy)) delete enemy[field];
    Object.assign(enemy,next);
    initializeMove(this,enemy,foes[key]);
  }

  summonEnemy(parent,keys,minion = true) {
    const {battle} = this;
    if (battle.enemies.filter(foe => foe.hp > 0 || foe.revive || foe.fuse).length >= 4) return;
    if (keys.length === 1 && foes[keys[0]].effects?.illusion &&
        battle.enemies.some(foe => foe.key === keys[0] && (foe.hp > 0 || foe.revive))) return;
    const key = keys[Math.floor(battle.aiRng() * keys.length)];
    const spawned = this.makeEnemy(key,battle.enemies.length,battle.enemies.filter(foe => foe.key === key && foe.hp > 0).length);
    spawned.spawned = true;
    spawned.parent = parent.id;
    if (minion) spawned.effects.minion = 1;
    battle.enemies.push(spawned);
    initializeMove(this,spawned,foes[key]);
    return spawned;
  }

  escapeEnemy(enemy) {
    if (enemy.stolenCard && this.deck.length > 1) this.deck = this.deck.filter(card => card.id !== enemy.stolenCard.id);
    enemy.hp = enemy.revive = enemy.fuse = 0;
    enemy.escaped = true;
  }

  damageEnemy(enemy, damage, attack = false) {
    if (!enemy || enemy.hp <= 0) return 0;
    const effects = enemy.effects;
    if (attack && (effects.flutter || effects.soar)) damage = Math.max(1,Math.floor(damage / 2));
    if (effects.capHit) damage = Math.min(damage,effects.capHit);
    const block = Math.min(enemy.block, damage);
    enemy.block -= block;
    if (!enemy.block && effects.burrowed) {
      effects.burrowed = 0;
      const dizzy = foes[enemy.key].moves.findIndex(move => move.id === 'DIZZY');
      if (dizzy >= 0) enemy.next = dizzy;
      else enemy.stun = true;
    }
    if (attack && damage > 0) {
      if (effects.flutter && --effects.flutter === 0) enemy.stun = true;
      if (effects.hive) this.addObstructions('hex',effects.hive,'draw');
      if (effects.thorns) this.damagePlayer(effects.thorns);
      if (effects.skittish && !enemy.attacked) enemy.block += effects.skittish;
      enemy.attacked = true;
    }
    this.loseEnemyHp(enemy,damage - block);
    return block;
  }

  hit(base, times = 1, all = false) {
    const battle = this.battle;
    let blockRemoved = 0;
    const shrink = battle.enemies.some(enemy => enemy.hp > 0 && enemy.effects.shrinkAura) ? .7 : 1;
    for (const enemy of battle.enemies) {
      if (!all && enemy.id !== battle.target) continue;
      const damage = Math.floor(scaled(base, battle.strength + battle.tempStrength, battle.weak, enemy.vulnerable) * shrink);
      const amplified = enemy.effects.slow ? Math.floor(damage * (1 + Math.max(0,battle.casts - 1) * .1)) : damage;
      const history = enemy.history;
      for (let i = 0; i < times && enemy.hp > 0 && this.hp > 0; i++) {
        blockRemoved += this.damageEnemy(enemy,amplified,true);
        if (enemy.history !== history) break;
      }
    }
    return blockRemoved;
  }

  block(base) {
    const {battle} = this;
    const amount = Math.max(0,base + battle.dexterity + battle.tempDexterity);
    battle.block += battle.afflictions.frail ? Math.floor(amount * .75) : amount;
  }

  spendCardBlock(amount) {
    const battle = this.battle;
    const spent = Math.min(amount,battle.block);
    battle.block -= spent;
    if (spent) battle.cardBlockSpent = true;
    return spent;
  }

  damagePlayer(amount, {piercing = false} = {}) {
    if (this.hp <= 0) return;
    const battle = this.battle;
    const blocked = piercing ? 0 : Math.min(battle.block,amount);
    battle.block -= blocked;
    let lost = Math.min(this.hp,amount - blocked);
    if (lost === this.hp && battle.survive) {
      lost--;
      battle.survive = false;
    }
    this.hp -= lost;
    battle.lost += lost;
    if (!lost) return;
    for (const card of battle.hand) {
      if (card?.key === 'lightning-rod') {
        battle.rodCharge.set(card.id,(battle.rodCharge.get(card.id) ?? 0) + lost);
      }
    }
  }

  waitToRefill(index) {
    const battle = this.battle;
    const hand = battle.hand[index];
    const original = this.deck.find(card => card.id === hand.id);
    const pile = cards[hand.key].exert ? battle.exerted : battle.discard;
    pile.push(original);
    battle.hand[index] = null;
    battle.waiting.add(index);
  }

  play(index) {
    if (this.dialogue || this.phase !== 'battle' || this.battle.pending) return false;
    const battle = this.battle;
    const hand = battle.hand[index];
    if (!this.ready(hand)) return false;
    const activation = {
      target:battle.enemies.find(enemy => enemy.id === battle.target && enemy.hp > 0),
      up:Number(upgraded(hand)),
      input:hand.sockets[0]?.[0],
      secondInput:hand.sockets[1]?.[0],
      rodCharge:battle.rodCharge.get(hand.id) ?? 0,
      currentBlock:battle.block,
      stanceBonus:!!battle.cardBlockGained,
      spentBlockEarlier:!!battle.cardBlockSpent,
      whirlwindHits:hand.key === 'whirlwind' ? this.whirlwindHits(hand) : 0,
      ratchetBlock:this.ratchetBlock(hand),
    };
    const usedSix = hand.sockets.some(socket => socket.some(die => die.value === 6));
    const rerolls = usedSix ? battle.cardEffects.loaded : 0;
    const relay = usedSix && battle.cardEffects.furnaceRelay && !battle.relayTriggered;
    battle.hit = [];
    battle.lost = 0;
    const spec = cards[hand.key];
    battle.line = spec.name;
    battle.notice = '';
    const blockCost = this.castBlockCost(hand);
    if (blockCost) {
      this.advanceCountdown(hand,0,this.spendCardBlock(blockCost));
    }
    const cursed = hand.statuses.includes('cursed') && this.rng() < 0.5;
    const resolved = !cursed;
    if (hand.statuses.includes('cardBurn')) this.damagePlayer(2,{piercing:true});
    if (cursed) battle.notice = 'Cursed card fizzled';
    if (battle.notice) battle.line += ' · ' + battle.notice;
    this.consumeCard(index,resolved);

    if (resolved && this.hp > 0) {
      const repeats = battle.fury > 0 ? 2 : 1;
      battle.fury -= repeats - 1;
      if (hand.key === 'battering-ram') this.spendCardBlock(battle.block);
      if (hand.key === 'shield-hook') activation.spentBlock = this.spendCardBlock(3);
      if (hand.key === 'forge-tongs') activation.spentBlock = this.spendCardBlock(2);
      if (hand.key === 'guardbreak-forge') activation.spentBlock = this.spendCardBlock(4);
      if (hand.key === 'tension-bar') {
        activation.tensionProject = this.closestCountdown();
        if (activation.tensionProject) {
          activation.spentBlock = this.spendCardBlock(2 * Math.min(2,Math.floor(battle.block / 2)));
        }
      }
      if (hand.key === 'counterweight' && battle.block >= 3) {
        activation.spentBlock = this.spendCardBlock(3);
      }
      if (hand.key === 'lightning-rod') battle.rodCharge.delete(hand.id);
      if (hand.key === 'ratchet-guard') battle.ratchetCharge.delete(hand.id);
      battle.rerolls += rerolls;
      battle.casts++;
      if (spec.type === 'skill') battle.skills++;
      for (let cast = 0; cast < repeats && this.hp > 0; cast++) {
        const blockBefore = battle.block;
        this.resolveCard(hand,index,activation,cast !== 0);
        if (battle.block > blockBefore) battle.cardBlockGained = true;
        this.afterCast(spec.type);
      }
      if (relay && this.hp > 0) {
        battle.relayTriggered = true;
        battle.tempStrength++;
        const blockBefore = battle.block;
        this.block(2);
        if (battle.block > blockBefore) battle.cardBlockGained = true;
      }
      if (usedSix) battle.usedSix = true;
      if (spec.type === 'attack' && ++battle.attacks % 3 === 0 && this.has('ricochet')) {
        const [enemy] = this.sample(battle.enemies.filter(foe => foe.hp > 0),1);
        if (enemy) this.damageEnemy(enemy,3);
      }
    }
    this.clearBattleIfDone();
    return true;
  }

  consumeCard(index,resolved,cast = true) {
    const battle = this.battle;
    const hand = battle.hand[index];
    const spec = cards[hand.key];
    const exhaust = cast && (battle.ghostCards.has(hand.id) || spec.oncePerBattle ||
      spec.type === 'power' || hand.key === 'impervious');
    const reuses = reuseCount(hand);
    const uses = battle.reusableUses.get(hand.id) ?? 0;
    if (cast && reuses > 0 && Number.isFinite(reuses)) battle.reusableUses.set(hand.id,uses + 1);
    if (resolved && !exhaust && uses < reuses) {
      hand.used = true;
      this.clearSockets(hand);
      this.syncDampening();
    } else if (spec.exert && !exhaust) {
      this.waitToRefill(index);
    } else {
      if (exhaust) {
        battle.exhaust.push(hand);
        battle.rodCharge.delete(hand.id);
      }
      this.fill(index);
      if (!exhaust) battle.discard.push(this.deck.find(card => card.id === hand.id));
      if (!battle.hand[index]) this.fill(index);
    }
  }

  resolveCard(hand, index, activation, repeated) {
    const battle = this.battle;
    const {input,target,up} = activation;
    const value = input?.value;
    switch (hand.key) {
      case 'strike': this.hit(value + 2 * up); break;
      case 'defend': this.block(value + 2 * up); break;
      case 'square-up': this.block(3 + 2 * up + 2 * Number(battle.block > 0)); break;
      case 'wind-up': this.hit(4); this.advanceClosestCountdown(1 + up,hand.id); break;
      case 'warm-up': this.hit(2 + 2 * up); battle.tempStrength++; break;
      case 'do-over': this.returnInput(input,repeated); battle.rerolls++; break;
      case 'flex':
        if (battle.tempStrength > 0) battle.strength++;
        battle.tempStrength += 2 + up;
        break;
      case 'bash': this.hit(6 + 2 * up); if (target) this.debuffEnemy(target,'vulnerable',2 + up); break;
      case 'splitter':
        this.addDie(Math.floor(value / 2));
        this.addDie(Math.ceil(value / 2));
        battle.rerolls += up;
        break;
      case 'hammer': this.hit(12 + 3 * up); break;
      case 'sand': this.block(2 + 2 * up); this.addDie(); break;
      case 'balanced': this.hit(3 + 2 * up); this.block(3 + 2 * up); break;
      case 'lucky': this.addDie(); battle.rerolls += up; break;
      case 'uppercut': this.hit(1, 3 + up); break;
      case 'jab': this.hit(3 + 2 * up); battle.tempStrength += 2 + up; break;
      case 'quick': this.hit(6 + 2 * up); battle.rerolls += 1 + up; break;
      case 'dash': this.block(6 + 2 * up); battle.rerolls += 1 + up; break;
      case 'immolate': this.damagePlayer(1,{piercing:true}); this.hit(5 + 2 * up, 1, true); break;
      case 'increment': this.addDie(value + 1); break;
      case 'whirlwind': this.hit(6 + up,activation.whirlwindHits,true); break;
      case 'reset': {
        const candidates = battle.hand.map((card, i) => card && !card.obstruction && i !== index ? i : -1).filter(i => i >= 0);
        if (candidates.length) battle.pending = {candidates, selected:new Set(), min:up ? 0 : 1, max:1 + up};
        else this.addDie();
        break;
      }
      case 'workbench': {
        this.block(3);
        if (!repeated) {
          const candidates = battle.hand.flatMap((card,i) =>
            card && !card.obstruction && i !== index && !hasCommitments(card) ? [i] : []);
          if (candidates.length) {
            battle.pending = {kind:'workbench',candidates,selected:new Set(),min:0,max:1};
          }
        }
        break;
      }
      case 'rapid': this.hit(2 + up, 5); break;
      case 'boulder':
        this.hit(8 + 4 * up);
        if (target) {
          this.debuffEnemy(target,'weak',1);
          this.debuffEnemy(target,'vulnerable',1);
        }
        break;
      case 'angry': battle.cardEffects.angry += 2 + up; break;
      case 'shields': battle.cardEffects.shields = true; break;
      case 'impervious': this.block(30 + 10 * up); break;
      case 'calculus': battle.cardEffects.calculus += 1 + up; break;
      default: this.resolveWarriorCard(hand.key,up,activation,repeated);
    }
  }

  resolveWarriorCard(key, up, {target,input,secondInput,currentBlock,rodCharge,ratchetBlock,spentBlock,stanceBonus,spentBlockEarlier,tensionProject}, repeated) {
    const battle = this.battle;
    const value = input?.value;
    switch (key) {
      case 'bellows-guard':
        this.block(3 + 2 * up);
        battle.tempStrength++;
        break;
      case 'furnace-pin':
        this.hit(5 + 2 * up);
        if (value === 6) this.block(5);
        break;
      case 'raking-cut':
        this.hit(2 + up,2);
        if (value === 2) this.block(2);
        break;
      case 'sure-footing':
        this.block(4 + 2 * up);
        battle.rerollFloor = Math.max(battle.rerollFloor ?? 0,2);
        break;
      case 'close-the-gap':
        this.hit(value + 1 + 2 * up);
        if (spentBlockEarlier && target) this.debuffEnemy(target,'weak',1);
        break;
      case 'true-edge':
        this.hit(5 + 2 * up);
        if (value === 3 && target) this.debuffEnemy(target,'vulnerable',1);
        break;
      case 'coil-clamp':
        this.block(3);
        if (stanceBonus) this.advanceClosestCountdown(value + up);
        break;
      case 'quench-plate':
        this.block(6 + 2 * up + 2 * Number(spentBlockEarlier));
        break;
      case 'crimp-and-draw':
        this.hit(5);
        battle.rerolls++;
        break;
      case 'calibrated-grip':
        this.block(2);
        battle.rerollStrength = Math.max(battle.rerollStrength ?? 0,1 + up);
        break;
      case 'temper-cycle':
        this.block(4);
        battle.rerolls++;
        this.advanceClosestCountdown(2 + up);
        break;
      case 'ground-lance':
        this.hit(7 + 2 * up);
        if (battle.tempStrength > 0) this.block(3);
        break;
      case 'calibration-press':
        battle.cardEffects.calibrationPress = Math.max(battle.cardEffects.calibrationPress ?? 0,2 + up);
        break;
      case 'guardbreak-forge':
        this.hit(9 + 3 * up + spentBlock);
        if (spentBlock === 4 && target) this.debuffEnemy(target,'vulnerable',2);
        break;
      case 'iron-shelter':
        this.block(14 + 3 * up);
        if (battle.tempStrength > 0) battle.reduce++;
        break;
      case 'furnace-relay':
        battle.cardEffects.furnaceRelay = true;
        break;
      case 'sidewall':
        this.block(4 + 2 * up);
        if (value === 3) this.advanceClosestCountdown(2);
        break;
      case 'rivet-jab':
        this.hit(5 + 2 * up);
        if (battle.rerollsUsed > 0) this.block(2);
        break;
      case 'anvil-feint':
        this.hit(6 + 2 * up);
        if (battle.countdownsCompleted > 0) this.block(3);
        break;
      case 'backstep':
        this.block(5 + 2 * up);
        if (value === 1) battle.rerolls++;
        break;
      case 'tension-bar':
        if (!repeated && spentBlock) this.advanceCountdown(tensionProject.card,tensionProject.socket,spentBlock);
        this.block(6 + 2 * up);
        break;
      case 'return-spring':
        this.block(4 + 2 * up);
        if (!repeated) input.value = 2;
        this.returnInput(input,repeated);
        break;
      case 'heat-shield':
        this.block(5 + 2 * up + 3 * Number(battle.tempStrength > 0));
        break;
      case 'chisel-burst':
        this.hit(4 + up,1,true);
        battle.rerolls++;
        break;
      case 'weight-shift':
        this.block(6);
        if (target) this.debuffEnemy(target,'weak',1);
        break;
      case 'sledge-barrage':
        this.hit(5 + up,3);
        break;
      case 'forged-mantle':
        battle.plating += 3;
        this.block(5);
        break;
      case 'pressure-release':
        this.hit(7 + 2 * up,1,true);
        battle.rerolls++;
        break;
      case 'locksmiths-brace':
        this.block(9 + 3 * up);
        if (!repeated) secondInput.value = 6;
        this.returnInput(secondInput,repeated);
        break;
      case 'piston-engine':
        battle.cardEffects.pistonEngine = Math.max(battle.cardEffects.pistonEngine ?? 0,1 + up);
        break;
      case 'redline':
        this.block(6);
        battle.tempStrength += 2 + up;
        break;
      case 'anvil-drop': this.hit(32 + 8 * up); this.block(6); break;
      case 'forge-tongs':
        if (spentBlock) {
          if (!repeated) input.value += spentBlock;
          this.returnInput(input,repeated);
        }
        this.block(3 + up);
        break;
      case 'follow-through': this.hit(4 + 4 * Number(!!battle.usedSix)); break;
      case 'hilt-check':
        this.hit(3 + 2 * up);
        if (target) this.debuffEnemy(target,'weak',1);
        break;
      case 'safe-roll':
        this.hit(4);
        battle.rerollFloor = Math.max(battle.rerollFloor ?? 0,3 + up);
        break;
      case 'counterweight':
        if (spentBlock) battle.strength++;
        this.block(5 + 2 * up);
        break;
      case 'pressure-bell': battle.cardEffects.pressureBell = true; break;
      case 'catch-tray': battle.cardEffects.catchTray = true; break;
      case 'riposte': battle.cardEffects.riposte = Math.max(battle.cardEffects.riposte ?? 0,6 + 2 * up); break;
      case 'hot-rivet':
        this.block(2 + 2 * up);
        input.value = 6;
        this.returnInput(input,repeated);
        break;
      case 'fuse-strike': this.hit(6 + 2 * up); break;
      case 'shield-hook': this.hit(value + 2 * spentBlock); break;
      case 'salvage-guard': this.block(4 + 2 * Number(battle.rerollsUsed > 0)); break;
      case 'wide-arc': this.hit(4 + up,1,true); break;
      case 'tempered-edge':
        this.hit(6 + 2 * up);
        if (value === 6 && target) this.debuffEnemy(target,'weak',1);
        break;
      case 'signal-hammer': this.hit(4 + 2 * up + 5 * Number(battle.countdownsCompleted > 0)); break;
      case 'set-stance': this.block(4 + 2 * up + 4 * Number(stanceBonus)); break;
      case 'second-spark': this.hit(4 + 2 * up + 2 * Math.min(2,battle.rerollsUsed ?? 0)); break;
      case 'clockwork-clamp': {
        this.hit(3 + 2 * up);
        const project = battle.rerollsUsed > 0 ? this.closestCountdown() : undefined;
        if (project) this.advanceCountdown(project.card,project.socket,3);
        break;
      }
      case 'brace': battle.block *= 2; break;
      case 'echo-gear': battle.cardEffects.echo++; break;
      case 'flint-wheel': battle.cardEffects.flint += 2 + up; break;
      case 'furnace-guard': this.block(12 + 3 * up); break;
      case 'guarded-cut': this.hit(5 + 2 * up); break;
      case 'iron-charge': this.hit(15); break;
      case 'layered-plate': battle.plating += 6; break;
      case 'loaded-forge': battle.cardEffects.loaded += 1 + up; break;
      case 'ratchet-guard': if (ratchetBlock) this.block(ratchetBlock); break;
      case 'shieldbreaker': {
        const removed = this.hit(value + 2 + 2 * up);
        if (removed) this.block(removed);
        break;
      }
      case 'siege-engine': this.hit(12); this.block(12); break;
      case 'spillover': battle.cardEffects.spillover++; break;
      case 'watchtower': battle.cardEffects.watchtower += 3 + up; break;
      case 'battering-ram': if (currentBlock) this.hit(2 * currentBlock); break;
      case 'battle-axe': case 'polar-star': this.hit(2 * value); break;
      case 'blight': if (target) target.poison *= 2; break;
      case 'broadsword': this.hit(value + 2 + up); break;
      case 'buckler': this.block(6 + 2 * up); break;
      case 'bump': this.addDie(Math.min(6,value + 1 + up)); break;
      case 'sundering-strike':
        this.hit(value);
        if (value === 6 && target) this.debuffEnemy(target,'vulnerable',1 + up);
        break;
      case 'candle': this.damagePlayer(1,{piercing:true}); this.addDie(value + (up ? 1 : -1)); break;
      case 'chocolate-cookie': battle.fury++; break;
      case 'claw': case 'toxic-ooze':
        this.hit(value);
        if (target) this.debuffEnemy(target,'poison',key === 'claw' ? 1 : value === 6 ? 2 + up : 0);
        break;
      case 'copper-shield': this.block((2 + up) * value); break;
      case 'crescent-moon-blade':
        if (battle.turn % 2 === 0) this.hit(value + 2 * up);
        else this.block(value + 2 * up);
        break;
      case 'crystal-sword': this.hit((2 + up) * value); break;
      case 'dagger': this.hit(value + up); break;
      case 'detonator': if (target?.poison) this.hit(target.poison); break;
      case 'fireworks': {
        const stacks = target ? target.block + Math.max(0,target.strength) + target.weak + target.vulnerable + target.poison +
          Object.values(target.effects).reduce((sum,amount) => sum + Math.max(0,amount),0) : 0;
        if (stacks > 0) this.hit(stacks * (1 + up));
        break;
      }
      case 'half-moon-charm': this.addDie(6); break;
      case 'iron-shield': this.block(value + up); break;
      case 'juggling-ball': this.hit(value); this.addDie(); break;
      case 'kite-shield': this.block(8); break;
      case 'last-stand': battle.survive = true; break;
      case 'lightning-rod': if (rodCharge) this.hit(rodCharge); break;
      case 'midnight-charm': this.addDie(6); this.addDie(6); break;
      case 'nail-bat': this.hit(value + 3); break;
      case 'pea-shooter': this.hit(2 + 2 * up); break;
      case 'quarterstaff':
        this.hit(value);
        if (value === 4) this.returnInput(input,repeated);
        break;
      case 'rusty-sword': this.hit(this.hp * 2 < this.maxHp ? 2 * value : value); break;
      case 'scissors': this.hit(6 + 2 * up); this.splitDie(value); break;
      case 'shield-bash': if (currentBlock) this.hit(currentBlock); break;
      case 'sine-wave': {
        const faces = [value + 1, secondInput.value + (up ? 1 : -1)];
        for (const face of faces) {
          if (face > 0) this.addDie(Math.min(face,6));
          if (face > 6) this.addDie(1);
        }
        break;
      }
      case 'singularity': this.addDie(1); break;
      case 'slingshot': this.hit(1); this.addDie(); break;
      case 'snake-eye-charm': this.addDie(1); this.addDie(1); break;
      case 'thick-skin':
        this.block(value);
        battle.reduce += up;
        this.returnInput(input,repeated);
        break;
    }
  }

  splitDie(value) {
    const first = 1 + Math.floor(this.rng() * (value - 1));
    this.addDie(first);
    this.addDie(value - first);
  }

  returnInput(input, repeated) {
    if (repeated) this.addDie(input.value);
    else this.battle.dice.push(input);
  }

  toggleDiscard(index) {
    const discard = this.battle?.pending;
    if (this.dialogue || !discard?.candidates.includes(index)) return false;
    if (discard.selected.delete(index)) return true;
    if (discard.selected.size >= discard.max) {
      if (discard.max !== 1) return false;
      discard.selected.clear();
    }
    discard.selected.add(index);
    return true;
  }

  confirmDiscard(skip = false) {
    const battle = this.battle;
    const pending = battle?.pending;
    if (this.dialogue || !pending) return false;
    const workbench = pending.kind === 'workbench';
    if (skip ? !workbench : pending.selected.size < (workbench ? 1 : pending.min)) return false;
    const selected = skip ? [] : pending.selected;
    const discarded = [];
    for (const index of selected) {
      const hand = battle.hand[index];
      discarded.push(this.deck.find(card => card.id === hand.id));
      this.fill(index);
    }
    battle.discard.push(...discarded);
    for (const index of selected) if (!battle.hand[index]) this.fill(index);
    battle.pending = null;
    if (!workbench) this.addDie();
    return true;
  }

  afterCast(type) {
    const {battle} = this;
    if (battle.afflictions.tender) {
      battle.tempStrength -= battle.afflictions.tender;
      battle.tempDexterity -= battle.afflictions.tender;
    }
    for (const enemy of battle.enemies) {
      if (!enemy.hp) continue;
      if (type === 'skill' && enemy.effects.enrage) enemy.strength += enemy.effects.enrage;
      if (type === 'skill' && enemy.effects.vital) {
        battle.afflictions.tainted = (battle.afflictions.tainted ?? 0) + enemy.effects.vital;
      }
      if (type === 'power' && enemy.effects.galvanic) this.damagePlayer(enemy.effects.galvanic,{piercing:true});
    }
  }

  applyEnemyEffect(enemy,[effect,amount = 1,detail],allyBlocks) {
    const {battle} = this;
    if (Object.hasOwn(playerDebuffs,effect)) {
      if (['ringing','smog'].includes(effect)) battle.afflictions[effect] = amount;
      else battle.afflictions[effect] = (battle.afflictions[effect] ?? 0) + amount;
      return;
    }
    const allies = () => battle.enemies.filter(ally => ally.hp > 0 && ally !== enemy && (!detail || ally.key === detail));
    switch (effect) {
      case 'heal': enemy.hp = Math.min(enemy.maxHp,enemy.hp + amount); break;
      case 'escape': this.escapeEnemy(enemy); break;
      case 'stealGold': {
        const taken = Math.min(amount,this.gold);
        this.gold -= taken;
        enemy.stolenGold = (enemy.stolenGold ?? 0) + taken;
        break;
      }
      case 'stealCard': {
        if (enemy.stolenCard) break;
        const pile = [battle.draw,battle.discard].find(list => list.some(card => !card.obstruction));
        if (pile) {
          const eligible = pile.filter(card => !card.obstruction);
          const card = eligible[Math.floor(battle.aiRng() * eligible.length)];
          enemy.stolenCard = pile.splice(pile.indexOf(card),1)[0];
        }
        break;
      }
      case 'stealStrength':
        enemy.stolenStrength = (enemy.stolenStrength ?? 0) + amount;
        enemy.strength += amount;
        battle.strength -= amount;
        break;
      case 'stealDexterity':
        enemy.stolenDexterity = (enemy.stolenDexterity ?? 0) + amount;
        enemy.dexterity = (enemy.dexterity ?? 0) + amount;
        battle.dexterity -= amount;
        break;
      case 'allyStrength': for (const ally of allies()) ally.strength += amount; break;
      case 'allyBlock':
        for (const ally of allies()) {
          if (allyBlocks) allyBlocks.set(ally,(allyBlocks.get(ally) ?? 0) + amount);
          else ally.block += amount;
        }
        break;
      case 'constrict': enemy.constrict = (enemy.constrict ?? 0) + amount; break;
      case 'shrink':
        battle.strength -= amount;
        battle.dexterity -= amount;
        break;
      case 'shrinkHit': battle.strength -= amount; break;
      case 'clearSoar': enemy.effects.soar = 0; break;
      case 'taint': this.addObstructions('debris',amount,detail); break;
      case 'obstruction': this.addObstructions(detail,amount,'draw'); break;
      case 'damageOverTime': this.addObstructions('cinders',amount,detail); break;
      case 'infection': this.addObstructions('infection',amount,detail); break;
      case 'curse': this.addObstructions('hex',amount,detail); break;
      case 'intensify':
        enemy.effects.intensity = (enemy.effects.intensity ?? 0) + 1;
        if (amount) {
          battle.scorch = (battle.scorch ?? 0) + 1;
          this.addObstructions('cinders',amount,'draw');
        }
        break;
      case 'sandpit':
        enemy.effects.sandpit = amount;
        if (detail !== 'substituted') this.addObstructions('debris',2,'draw');
        break;
      case 'detonate': this.escapeEnemy(enemy); break;
      case 'dexterity': enemy.dexterity = (enemy.dexterity ?? 0) + amount; break;
      case 'dampen': enemy.effects.dampen = 1; this.syncDampening(); break;
      default: enemy.effects[effect] = (enemy.effects[effect] ?? 0) + amount;
    }
  }

  riposte(enemy) {
    const {battle} = this;
    battle.riposteTriggered = true;
    battle.notice = 'Riposte';
    this.damageEnemy(enemy,battle.cardEffects.riposte);
  }

  enemyTurn(enemy,allyBlocks) {
    const {battle} = this;
    if (enemy.fuse) {
      if (enemy.fuseWait) {
        enemy.fuseWait--;
        return;
      }
      this.damagePlayer(enemy.fuse);
      enemy.fuse = 0;
      return;
    }
    if (enemy.revive) {
      if (--enemy.revive === 0) {
        if (enemy.effects.reattach && !battle.enemies.some(ally => ally.hp > 0 && ally.effects.reattach)) return;
        enemy.hp = enemy.effects.reattach ? Math.min(enemy.maxHp,enemy.effects.reattach) : enemy.maxHp;
        enemy.block = 0;
        enemy.weak = enemy.vulnerable = enemy.poison = 0;
        if (enemy.effects.reattach) {
          enemy.next = foes[enemy.key].moves.findIndex(move => move.id === 'REATTACH');
          advanceMove(this,enemy,foes[enemy.key],foes[enemy.key].moves[enemy.next]);
        }
      }
      return;
    }
    if (enemy.hp <= 0 || this.hp <= 0) return;
    if (enemy.poison) {
      this.loseEnemyHp(enemy,enemy.poison--);
      if (!enemy.hp || enemy.changed) return;
    }
    const move = enemyIntent(enemy,battle);
    const effects = enemy.effects;
    const ritual = effects.ritual ?? 0;
    if (!effects.burrowed) enemy.block = 0;
    if (enemy.stun) {
      enemy.stun = false;
      enemy.weak = Math.max(0,enemy.weak - 1);
      enemy.vulnerable = Math.max(0,enemy.vulnerable - 1);
      return;
    }
    const hits = move.times ?? 1;
    const canRiposte = battle.cardEffects.riposte && !battle.riposteTriggered &&
      move.damage > 0 && hits > 0 && battle.block >= move.damage * hits;
    if (move.damage !== undefined) {
      let connected = false;
      for (let i = 0; i < hits && this.hp > 0 && enemy.hp > 0; i++) {
        const hp = this.hp;
        this.damagePlayer(move.damage);
        if (this.hp < hp) {
          connected = true;
          if (battle.plating) battle.plating--;
          if (effects.suck) enemy.strength += effects.suck;
          if (effects.woundOnHit) this.addObstructions('debris',effects.woundOnHit);
          if (effects.paperCuts) {
            this.maxHp = Math.max(1,this.maxHp - effects.paperCuts);
            this.hp = Math.min(this.hp,this.maxHp);
          }
        }
        if (battle.thorns) this.damageEnemy(enemy,battle.thorns);
        if (enemy.changed) break;
      }
      if (effects.vigor) effects.vigor = 0;
      if (!connected && effects.imbalance && enemy.hp > 0) enemy.stun = true;
    }
    if (!enemy.hp || enemy.changed || !this.hp) return;
    battle.statusQueue.push(...moveStatuses(move));
    if (move.transform) {
      this.transformEnemy(enemy,move.transform);
      return;
    }
    const summons = move.summons ?? (move.summon ? [{keys:move.summon,count:1}] : []);
    for (const {keys,count} of summons) {
      for (let i = 0; i < count; i++) {
        if (!this.summonEnemy(enemy,keys,move.minion !== false)) break;
        enemy.summoned = true;
      }
    }
    battle.weak += move.weak ?? 0;
    enemy.block += move.block ?? 0;
    enemy.strength += move.strength ?? 0;
    battle.strength -= move.sap ?? 0;
    battle.dexterity -= move.sap ?? 0;
    if (effects.intangible) effects.intangible--;
    if (effects.sandpit && --effects.sandpit === 0) this.damagePlayer(this.hp,{piercing:true});
    for (const effect of move.effects ?? []) this.applyEnemyEffect(enemy,effect,move.label ? allyBlocks : undefined);
    if (!enemy.hp) return;
    if (canRiposte && this.hp > 0 && !enemy.changed) {
      this.riposte(enemy);
      if (!enemy.hp || enemy.changed) return;
    }
    enemy.strength += ritual;
    if (effects.plating) enemy.block += effects.plating--;
    if (effects.countdown) effects.countdown--;
    if (effects.nemesis && battle.turn % 2 === 0) effects.intangible = 1;
    if (effects.asleep) effects.asleep--;
    if (effects.slumber) effects.slumber--;
    if (foes[enemy.key].wake && ['SLEEP','SLEEP_MOVE_2','SNORE'].includes(move.id) && !effects.asleep && !effects.slumber) this.wakeEnemy(enemy);
    else advanceMove(this,enemy,enemy.profile ?? foes[enemy.key],move);
    enemy.weak = Math.max(0,enemy.weak - 1);
    enemy.vulnerable = Math.max(0,enemy.vulnerable - 1);
  }

  endTurn() {
    const battle = this.battle;
    if (this.dialogue || this.phase !== 'battle' || battle.pending) return false;
    battle.hit = [];
    battle.notice = '';
    battle.lost = 0;
    const unused = [...battle.dice];
    for (const [index,hand] of battle.hand.entries()) {
      if (!hand) continue;
      if (hand.obstruction) {
        if (hand.obstruction === 'cinders' || hand.obstruction === 'infection') {
          this.damagePlayer(hand.obstruction === 'cinders' ? 1 + (battle.scorch ?? 0) : 1);
        }
        if (hand.obstruction === 'curse') battle.discard.push(this.deck.find(copy => copy.id === hand.id));
        else if (hand.obstruction !== 'hex') battle.discard.push({id:hand.id,obstruction:hand.obstruction});
        battle.hand[index] = null;
        battle.waiting.add(index);
        continue;
      }
      hand.statuses = [];
      if (battle.enemies.some(enemy => enemy.hp > 0 && enemy.effects.hex)) {
        battle.exhaust.push(hand);
        battle.hand[index] = null;
        battle.waiting.add(index);
      }
      else if (hand.used && (!hasCommitments(hand) || battle.reusableUses.has(hand.id))) this.waitToRefill(index);
    }
    for (const enemy of battle.enemies) {
      if (enemy.hp > 0 && enemy.constrict) this.damagePlayer(enemy.constrict);
    }
    if (this.has('reserve')) battle.carried = unused.map(die => ({...die,statuses:[]}));
    if (this.clearBattleIfDone()) return true;
    battle.weak = Math.max(0, battle.weak - 1);
    if (battle.afflictions.frail) battle.afflictions.frail--;
    const wasVulnerable = battle.afflictions.vulnerable > 0;
    for (const effect of ['ringing','smog']) delete battle.afflictions[effect];
    for (const enemy of battle.enemies) enemy.changed = false;
    // Allies receive new Block after every enemy has expired its previous Block.
    const allyBlocks = new Map();
    for (const enemy of [...battle.enemies]) {
      if (this.hp <= 0) break;
      this.enemyTurn(enemy,allyBlocks);
      if (enemy.effects.loseStrength) {
        enemy.strength -= enemy.effects.loseStrength;
        delete enemy.effects.loseStrength;
      }
    }
    for (const [enemy,block] of allyBlocks) {
      if (enemy.hp > 0) enemy.block += block;
    }
    if (wasVulnerable) battle.afflictions.vulnerable--;
    delete battle.afflictions.tainted;
    battle.line = battle.lost > 0 ? 'Lost ' + battle.lost + ' HP' : 'Turn complete';
    if (!this.clearBattleIfDone()) this.startTurn();
    return true;
  }

  clearBattleIfDone() {
    if (this.phase !== 'battle') return true;
    const battle = this.battle;
    if (this.hp <= 0) {
      this.hp = 0;
      this.phase = 'defeat';
      return true;
    }
    const living = battle.enemies.filter(enemy => enemy.hp > 0);
    if (living.length) {
      if (!living.some(enemy => enemy.id === battle.target)) battle.target = living[0].id;
      return false;
    }
    if (battle.enemies.some(enemy => enemy.fuse)) return false;
    if (!this.standalone && battle.enemies.every(enemy => enemy.escaped) && battle.kind !== 'boss') {
      this.advance();
      return true;
    }
    return this.resolveBattleVictory();
  }

  winFight() {
    if (this.dialogue || this.phase !== 'battle' || this.hp <= 0) return false;
    for (const enemy of this.battle.enemies) {
      if (enemy.hp > 0 && !enemy.escaped) this.gold += enemy.stolenGold ?? 0;
      enemy.hp = 0;
      enemy.revive = 0;
      enemy.fuse = 0;
    }
    this.battle.pending = null;
    this.battle.notice = '';
    return this.resolveBattleVictory();
  }

  resolveBattleVictory() {
    if (this.standalone) {
      this.phase = 'victory';
      return true;
    }
    const {kind, encounter} = this.battle;
    for (const tag of encounters[encounter]?.grantRunTags ?? []) this.tags.addRunTag(tag);
    if (kind === 'event') {
      for (const tag of this.battle.eventGrantRunTags ?? []) this.tags.addRunTag(tag);
      this.markEventCompleted(this.battle.eventId ?? encounter);
    }
    this.rewardRelic = undefined;
    this.rewardGold = 0;
    this.rewardGoldClaimed = false;
    this.rewardCard = null;
    this.rewardCards = [];
    this.rewardXp = fightXp(this.act,kind,this.stats.growth);
    const beforeHeal = this.hp;
    if (this.stats.victoryHeal) this.heal(this.stats.victoryHeal);
    this.rewardHealing = this.hp - beforeHeal;
    if (kind === 'boss') {
      if (this.map.turn === bossSchedule(this.map).at(-1)) {
        this.phase = 'victory';
        this.tags.addRunTag('won-this-run');
        this.tags.grantPermanentTag('won-a-run');
        enterDialogue(this, 'victory');
        return true;
      }
      this.heal(this.maxHp);
      this.rewardCards = this.reward('normal','rare');
    } else {
      const [min,max] = rewards.gold[kind];
      const baseGold = min + Math.floor(this.lootRng() * (max-min+1)) +
        5 * Number(kind !== 'event' && this.has('bounty'));
      this.rewardGold = combatGold(baseGold,this.stats.goldGain);
      if (kind === 'elite') this.rewardRelic = this.dropRelic('elite');
    }
    this.grantXp(this.rewardXp,kind === 'boss' ? 'normal' : kind);
    this.phase = 'reward';
    return true;
  }

  takeRewardGold() {
    if (this.phase !== 'reward' || !this.rewardGold || this.rewardGoldClaimed) return false;
    this.gold += this.rewardGold;
    this.rewardGoldClaimed = true;
    return true;
  }

  takeRewardRelic() {
    return this.phase === 'reward' && !!this.rewardRelic && this.addRelic(this.rewardRelic);
  }

  takeReward(key) {
    if (this.phase !== 'reward' || this.rewardCard || !this.rewardCards.includes(key)) return false;
    this.deck.push(this.makeCard(key));
    this.rewardCard = key;
    return true;
  }

  leaveRewards() {
    if (this.phase !== 'reward' || this.levelUpReward) return false;
    this.advance();
    return true;
  }

  canEvent(action) {
    if (typeof action !== 'string') return false;
    if (action.startsWith('fight:')) return this.canEncounter(action.slice(6));
    const threshold = {'event-uncommon':6, 'event-double':3, 'event-relic':5}[action];
    if (threshold && this.hp <= threshold) return false;
    if (action === 'event-upgrade' || action === 'event-double') return this.deck.some(canUpgrade);
    if (action === 'event-relic') return this.relicPool.some(key => !this.has(key));
    if (action === 'event-remove') return this.deck.length > 6;
    return true;
  }

  markEventCompleted(id = eventId(this.event)) {
    if (id) this.tags.addRunTag('event-completed:' + id);
  }

  takeEvent(action) {
    if (this.phase !== 'event' || !this.canEvent(action)) return false;
    const selected = this.event?.options.find(option => option[2] === action);
    if (!selected) return false;
    const tags = selected[3]?.grantRunTags;
    if (action.startsWith('fight:')) return this.startBattle(action.slice(6),eventId(this.event),tags);
    const defer = (...args) => {
      this.openChoice('event',...args);
      if (tags?.length) this.choice.eventGrantRunTags = [...tags];
      return true;
    };
    const heal = {heal:12, 'small-heal':7, 'vent-heal':8}[action];
    if (heal) this.heal(heal);
    switch (action) {
      case 'event-uncommon': return defer('new','uncommon',true,6);
      case 'event-common': return defer('new','common');
      case 'event-reward': return defer('new');
      case 'event-transform': return defer('transform');
      case 'event-upgrade': return defer('upgrade');
      case 'event-remove': return defer('remove');
      case 'event-relic': return defer('relic',null,false,5);
      case 'event-double': this.hp -= 3; this.randomUpgrades(2); break;
    }
    for (const tag of tags ?? []) this.tags.addRunTag(tag);
    if (action !== 'leave') this.markEventCompleted();
    this.advance();
    return true;
  }

  openChoice(origin, mode, rarity = null, up = false, cost = 0) {
    let options;
    if (mode === 'new' || mode === 'relic') {
      const cacheKey = mode + ':' + rarity;
      const cache = origin === 'event' ? this.eventOffers : null;
      options = cache?.get(cacheKey);
      if (!options) {
        options = mode === 'new' ? this.reward(origin, rarity) :
          this.sample(this.relicPool.filter(key => !this.has(key)),3);
        cache?.set(cacheKey, options);
      }
    } else options = this.deck.filter(card => mode !== 'upgrade' || canUpgrade(card));
    this.choice = {origin, mode, options, up, cost};
    this.phase = 'choice';
  }

  choose(value) {
    const choice = this.choice;
    if (this.phase !== 'choice' || !choice) return false;
    const {mode, options, origin, up, cost} = choice;
    if (origin === 'shop' && !this.canShop('remove')) return false;
    if (origin === 'event' && cost >= this.hp) return false;
    if (mode === 'new' || mode === 'relic') {
      if (!options.includes(value)) return false;
      if (mode === 'new') this.deck.push(this.makeCard(value, up));
      else this.addRelic(value);
    } else {
      const chosen = options.find(card => card.id === value);
      if (!chosen) return false;
      const index = this.deck.indexOf(chosen);
      if (mode === 'upgrade') chosen.up = true;
      if (mode === 'remove') this.deck.splice(index, 1);
      if (mode === 'transform') {
        const different = Object.values(this.pool).flat().filter(key => key !== chosen.key);
        this.deck[index] = this.makeCard(this.sample(different, 1)[0]);
      }
    }
    if (origin === 'shop') {
      this.gold -= this.removalPrice;
      this.paidRemovals++;
      this.shop.removed = true;
      this.phase = 'shop';
      this.choice = null;
    } else {
      this.hp -= cost;
      if (origin === 'event') {
        for (const tag of choice.eventGrantRunTags ?? []) this.tags.addRunTag(tag);
        this.markEventCompleted();
      }
      this.advance();
    }
    return true;
  }

  cancelChoice() {
    if (this.phase !== 'choice') return false;
    this.phase = this.choice.origin;
    this.choice = null;
    return true;
  }

  dropRelic(source,wave = 0,excluded = []) {
    const keys = this.relicPool.filter(key => !this.has(key) && !excluded.includes(key));
    if (!keys.length) return undefined;
    const roll = (source === 'shop' ? this.shopRng() : this.lootRng()) * 100;
    const [common,uncommon] = source === 'treasure' ? [rewards.treasureCommon[wave],100] : rewards.relicOdds[source];
    const rarity = roll < common ? 'common' : roll < uncommon ? 'uncommon' : 'rare';
    const eligible = keys.filter(key => relics[key].rarity === rarity);
    const fallback = ['common','uncommon','rare'].filter(tier => tier !== rarity)
      .map(tier => keys.filter(key => relics[key].rarity === tier)).find(group => group.length);
    const stock = eligible.length ? eligible : fallback;
    const rng = source === 'shop' ? this.shopRng : this.lootRng;
    return stock[Math.floor(rng() * stock.length)];
  }

  stockShop() {
    const keys = shuffled(Object.values(this.pool).flat(),this.shopRng);
    const typed = shopBalance.cardTypes.map(type => {
      const index = keys.findIndex(key => cards[key].type === type);
      return index < 0 ? undefined : keys.splice(index,1)[0];
    });
    const stock = typed.map(key => key ?? keys.shift()).filter(Boolean);
    const sale = Math.floor(this.shopRng() * stock.length);
    const price = (base,variance) => Math.round(base * (1 + (2 * this.shopRng() - 1) * variance));
    const options = stock.map((key,index) => {
      const listPrice = price(shopBalance.cardPrices[cards[key].rarity],shopBalance.cardVariance / 100);
      return {key,kind:'card',price:index === sale ? Math.round(listPrice * shopBalance.salePercent / 100) : listPrice,sale:index === sale};
    });
    const reserved = [];
    for (let i = 0; i < shopBalance.relicCount; i++) {
      const key = this.dropRelic('shop',0,reserved);
      if (!key) break;
      reserved.push(key);
      options.push({key,kind:'relic',price:price(shopBalance.relicPrices[relics[key].rarity],shopBalance.relicVariance / 100)});
    }
    this.shop = {options,removed:false};
  }

  get removalPrice() { return shopBalance.removalPrice + shopBalance.removalIncrease * this.paidRemovals; }

  canShop(key) {
    if (!this.shop) return false;
    if (key === 'remove') return !this.shop.removed && this.gold >= this.removalPrice && this.deck.length > 1;
    const item = this.shop.options.find(offer => offer.key === key);
    return !!item && !item.sold && item.price <= this.gold && (item.kind !== 'relic' || !this.has(key));
  }

  takeWare(key) {
    if (this.phase !== 'shop' || !this.canShop(key)) return false;
    if (key === 'remove') {
      this.openChoice('shop','remove');
    } else {
      const item = this.shop.options.find(offer => offer.key === key);
      this.gold -= item.price;
      item.sold = true;
      if (item.kind === 'card') this.deck.push(this.makeCard(key));
      else this.addRelic(key);
    }
    return true;
  }

  leaveShop() {
    if (this.phase !== 'shop') return false;
    this.advance();
    return true;
  }

  randomUpgrades(count,type) {
    const eligible = this.deck.filter(card => canUpgrade(card) && (!type || cards[card.key].type === type));
    for (const card of this.sample(eligible,count)) card.up = true;
  }

  addRelic(key) {
    if (!relics[key] || this.has(key)) return false;
    this.relics.push(key);
    const hp = {heart:10,marrow:7}[key] ?? 0;
    this.maxHp += hp;
    this.hp += hp;
    if (key === 'windfall') this.gold += 150;
    if (key === 'stitches') this.randomUpgrades(2,'skill');
    if (key === 'whetstone') this.randomUpgrades(2,'attack');
    return true;
  }

  takeTreasure() {
    if (this.phase !== 'treasure') return false;
    if (this.treasure) this.addRelic(this.treasure);
    this.advance();
    return true;
  }

  heal(amount) { this.hp = Math.min(this.maxHp,this.hp + amount); }
  restAmount() { return Math.floor(this.maxHp * campaign.campHealPercent / 100) + 5 * Number(this.has('bedroll')); }

  camp(rest) {
    if (this.dialogue || this.phase !== 'camp') return false;
    if (rest) {
      this.heal(this.restAmount());
      this.advance();
    } else {
      if (!this.deck.some(canUpgrade)) return false;
      this.openChoice('camp','upgrade');
    }
    return true;
  }
}


// A battle owns both random streams. No campaign construction, dialogue,
// progression or reward hooks run on this path.
export function standaloneCombat({party, deck, hp, maxHp, enemies, profiles, kind = 'normal', seed, saved}) {
  const game = Object.assign(Object.create(Game.prototype), {
    standalone:true, standaloneProfiles:profiles, characterIds:party, deck, hp, maxHp, relics:[], stats:{}, gold:0,
    id:saved?.id ?? Math.max(0,...deck.map(card => card.id)),
    rng:saved ? randomFromState(saved.rng) : seededRandom(seed),
    enemyRng:saved ? randomFromState(saved.enemyRng) : seededRandom(seed + ':enemy-moves'),
  });
  if (saved) {
    game.phase = 'battle';
    const b = game.battle = structuredClone(saved.battle);
    b.aiRng = game.enemyRng;
    for (const key of ['waiting','ghostCards']) b[key] = new Set(b[key]);
    for (const key of ['reusableUses','rodCharge','ratchetCharge']) b[key] = new Map(b[key]);
    if (b.pending) b.pending.selected = new Set(b.pending.selected);
  } else {
    game.beginCombat({enemies,tier:kind},enemies.join('+'));
  }
  return game;
}

export function combatSnapshot(game) {
  const {aiRng,...battle} = game.battle;
  for (const key of ['waiting','ghostCards','reusableUses','rodCharge','ratchetCharge']) {
    battle[key] = [...battle[key]];
  }
  if (battle.pending) battle.pending = {...battle.pending,selected:[...battle.pending.selected]};
  return JSON.parse(JSON.stringify({id:game.id,rng:game.rng.getState(),enemyRng:aiRng.getState(),battle}));
}
