import {dialogueAction} from './dialogue.mjs';
import {combatDialogue, dialogueScenes} from './dialogue-scenes.mjs';
import {mountDialogue} from './dialogue-view.mjs';
import {cards, rarityPool} from './content.mjs';
import {encounters, foes} from './encounters.mjs';
import {relics} from './relics.mjs';
import {statuses} from './statuses.mjs';
import {gameData} from './game-data.mjs';
import {Game, canUpgrade, countdownCost, enemyIntent, reuseCount, seededRandom, slotRules, stackableFace} from './game.mjs';
import {icon} from './icons.mjs';
import {showCampaignMap} from './map-view.mjs';
import {enemyIntentKinds, intentDetails,enemyEffects,obstructions,playerDebuffs} from './enemy-rules.mjs';
import {autoBattle, autoTurn} from './combat-ai.mjs';
import {normalizeProgression,progressionOptions,stepProgression} from './progression.mjs';
import {normalizeUnlockIds, pairUnlocks, minPartySize, maxPartySize, validPartySize, playableCharacters, playableIds, unlockCardIds} from './roster.mjs';
import {PROFILE_KEY,RUN_KEY,decodeProfile,decodeRun,encodeProfile,encodeRun,isActiveRun,migrateLegacyProfile} from './run-storage.mjs';

const seed = new URLSearchParams(location.search).get('seed');
const newGame = selection => new Game(
  seededRandom(seed ?? crypto.getRandomValues(new Uint32Array(1))[0]),
  selection,normalizeProgression(progression),progression.unlockIds,{permanentTags:profileTags, dialogueScenes, combatDialogue},
);
let game = null;
let menuScreen = 'main-menu';
const selectedCharacters = new Set();
const pairName = pair => pair.ids.map(key => playableCharacters[key].name).join(' + ');
let activeRun = null;
let progression = decodeProfile(null);
const pendingPermanentTags = new Set();
const profileTags = {
  has:tag => pendingPermanentTags.has(tag) || progression.permanentTags.includes(tag),
  add:tag => pendingPermanentTags.add(tag),
};
let observedRun = null;
let selectedDie = null;
let drag = null;
let suppressClick = false;
let stopMapLayout = null;
let levelUpPicker = false;
let banishing = false;
const diePositions = new Map();

const hudStats = document.querySelector('#hud-stats');
const runMenu = document.querySelector('#run-menu');
const menuButton = runMenu.querySelector('summary');
const pauseRun = document.querySelector('#pause-run');
const storageNotice = document.querySelector('#storage-notice');
const trail = document.querySelector('#trail');
const room = document.querySelector('#room');
const rewards = document.querySelector('#combat-rewards');
const rewardOffers = document.querySelector('#reward-offers');
const rewardPicker = document.querySelector('#card-reward');
const rewardUpgrades = document.querySelector('#reward-upgrades');
const rewardOptions = document.querySelector('#reward-cards');
const rewardTitle = document.querySelector('#reward-cards-title');
const levelUpActions = document.querySelector('#level-up-actions');
const abandonDialog = document.querySelector('#abandon-run');
const dialogue = mountDialogue(document.querySelector('#dialogue'), document.querySelector('#game'), (action, value) => {
  if (!dialogueAction(game,action,value) || !saveGameplay()) return;
  dialogue.update(game);
  if (!game.dialogue) {
    room.querySelector(game.phase === 'battle' ? '.turn-label' : 'h1')?.focus({preventScroll:true});
  }
});
const inspect = document.querySelector('#inspect');
const savedRunNotice = 'This save could not be continued. Start a new Hell-Prom run.';
const profileSaveNotice = 'Progression could not be saved to this browser.';
const gallery = document.querySelector('#card-gallery');
const galleryClose = document.querySelector('#gallery-close');
const tagViewer = document.querySelector('#tag-viewer');
const tagViewerScroll = tagViewer.querySelector('.tag-viewer-scroll');
const permanentTagGroup = tagViewer.querySelector('[aria-labelledby="permanent-tags-title"]');
const runTagGroup = tagViewer.querySelector('#run-tags');
const galleryCharacter = document.querySelector('#gallery-character');
const galleryUpgrades = document.querySelector('#gallery-upgrades');
const galleryCards = document.querySelector('#gallery-cards');
const say = message => { document.querySelector('#announcer').textContent = message; };
const disabled = condition => condition ? ' disabled' : '';
const htmlEntities = {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'};
const escapeHtml = value => String(value).replace(/[&<>"]/g,char => htmlEntities[char]);

function showStorageMessage(message) {
  storageNotice.textContent = message;
  storageNotice.hidden = !message;
  if (message) say(message);
}

function saveProgression({tagsOnly = false} = {}) {
  try {
    const stored = decodeProfile(localStorage.getItem(PROFILE_KEY));
    const permanentTags = [...new Set([...stored.permanentTags,...pendingPermanentTags])];
    const settings = {...(tagsOnly ? stored : progression), permanentTags};
    localStorage.setItem(PROFILE_KEY,encodeProfile(settings));
    progression = settings;
    pendingPermanentTags.clear();
    if (storageNotice.textContent === profileSaveNotice) showStorageMessage('');
    return true;
  } catch {
    showStorageMessage(profileSaveNotice);
    return false;
  }
}

function loadRun(json) {
  observedRun = json;
  pendingPermanentTags.clear();
  activeRun = decodeRun(json,{permanentTags:profileTags});
  if (json && !activeRun) showStorageMessage(savedRunNotice);
}

function writeActiveRun() {
  try {
    const stored = localStorage.getItem(RUN_KEY);
    if (stored !== observedRun) {
      showStorageMessage('The saved run changed in another tab.');
      loadRun(stored);
      goToMainMenu();
      return false;
    }
    // Keep the current game playable, but retry the profile write before saving an active snapshot.
    const profileSaved = !pendingPermanentTags.size || saveProgression({tagsOnly:true});
    if (activeRun && !profileSaved) return true;
    if (activeRun) {
      const snapshot = encodeRun(activeRun);
      localStorage.setItem(RUN_KEY,snapshot);
      observedRun = snapshot;
    } else {
      localStorage.removeItem(RUN_KEY);
      observedRun = null;
    }
    if (storageNotice.textContent === savedRunNotice) showStorageMessage('');
  } catch {
    showStorageMessage('The run could not be saved to this browser.');
  }
  return true;
}

function saveGameplay() {
  activeRun = isActiveRun(game) ? game : null;
  return writeActiveRun();
}

function button(label, action, value = '', classes = 'button', locked = false, glyph = '', accessible = '') {
  return '<button type="button" class="' + classes + '" data-action="' + action +
    '" data-value="' + value + '"' + disabled(locked) + (accessible ? ' aria-label="' + escapeHtml(accessible) + '"' : '') +
    '>' + (glyph ? icon(glyph) : '') + label + '</button>';
}

function renderHud() {
  pauseRun.hidden = !isActiveRun(game);
  hudStats.hidden = trail.hidden = !game;
  if (!game) {
    hudStats.replaceChildren();
    trail.replaceChildren();
    return;
  }
  hudStats.innerHTML = '<span class="health" title="Health">' + icon('heart') + '<b>' + game.hp + '</b><span> / ' + game.maxHp +
    '</span></span>' + button('<span class="hud-label">Deck</span><b>' + game.deck.length + '</b>', 'inspect','deck','hud-button',false,'deck','Deck, ' + game.deck.length + ' cards') +
    button('<span class="hud-label">Relics</span><b>' + game.relics.length + '</b>', 'inspect','relic','hud-button',false,'relic','Relics, ' + game.relics.length) +
    '<span class="gold" aria-label="' + game.gold + ' gold">' + icon('coin') + '<b>' + game.gold + '</b></span>';
  const deadline = game.bossDeadline;
  trail.innerHTML = '<span class="act-label">Act ' + ['I','II','III'][game.act-1] + '</span>' +
    '<span>Map turn <b>' + game.map.turn + '</b></span>' +
    '<span class="boss-deadline">' + icon('crown') + (deadline ? 'Boss at turn ' + deadline : 'Final boss reached') + '</span>' +
    '<span class="level-progress"><b>Lv ' + game.level + '</b> · ' + game.xp + '/' + game.nextLevelXp + ' XP</span>' +
    (game.phase === 'battle' ? button('Statuses','inspect','statuses','hud-button',false,'question') : '');

}

const pips = {1:[5], 2:[1,9], 3:[1,5,9], 4:[1,3,7,9], 5:[1,3,5,7,9], 6:[1,3,4,6,7,9]};

const statusDescription = ids => ids.map(id => statuses[id].name + '. ' + statuses[id].text).join(' ');
const statusClasses = ids => ids.map(id => ' effect-' + id).join('');
const statusMarks = ids => ids.map(id =>
  '<span class="status-mark effect-' + id + '" aria-hidden="true">' + escapeHtml(statuses[id].mark) + '</span>').join('');

function dieFace(die, slotted = false) {
  const position = diePositions.get(die.id);
  const placement = position ? ' style="--x:' + position.x + 'px;--y:' + position.y + 'px"' : '';
  const blind = !slotted && die.statuses.includes('blind');
  const face = blind ? '<span class="blind-face" aria-hidden="true">?</span>' :
    pips[die.value].map(pip => '<i style="grid-area:' + Math.ceil(pip / 3) +
      ' / ' + ((pip - 1) % 3 + 1) + '"></i>').join('');
  const description = statusDescription(die.statuses);
  if (slotted) {
    return '<span class="die slotted" role="img" data-locked-die="' + die.id +
      '" aria-label="Die ' + die.value + ', committed" title="Committed die">' + face + '</span>';
  }
  return '<button type="button" class="die' + statusClasses(die.statuses) +
    (position ? ' parked' : '') +
    (die.id === selectedDie ? ' selected' : '') + '"' + placement + ' data-die="' + die.id +
    '" aria-label="' + (blind ? 'Blind die' : 'Die ' + die.value) + '"' +
    (description ? ' aria-description="' + escapeHtml(description) + '" title="' + escapeHtml(description) + '"' : '') +
    ' aria-pressed="' + (die.id === selectedDie) + '">' + face +
    '<span class="die-statuses">' + statusMarks(die.statuses.filter(id => id !== 'blind')) + '</span></button>';
}

function slotDisplay(rule) {
  if (stackableFace(rule)) return stackableFace(rule) + ' ×';
  if (rule === '*') return '✧';
  if (rule === 'O') return 'Odd';
  if (rule === 'E') return 'Even';
  if (rule === '**' || rule === '***') return '≋';
  if (rule.endsWith('-')) return '≤' + rule[0];
  if (rule.endsWith('+')) return '≥' + rule[0];
  return rule;
}

function slotLabel(rule) {
  if (stackableFace(rule)) return 'Stackable ' + stackableFace(rule) + 's. Accepts any number of dice showing ' + stackableFace(rule);
  if (rule === '*') return 'Any die';
  if (rule === '**' || rule === '***') return 'Matching die';
  if (rule === 'E') return 'Even die';
  if (rule === 'O') return 'Odd die';
  if (rule.endsWith('+')) return rule[0] + ' or higher';
  if (rule.endsWith('-')) return rule[0] + ' or lower';
  if (rule.startsWith('(')) return 'Countdown ' + rule.slice(1, -1);
  return 'Die ' + rule;
}

function cardText(instance,inCombat) {
  const spec = cards[instance.key];
  const text = instance.up && !instance.dampened ? spec.upgraded : spec.text;
  if (inCombat && instance.key === 'whirlwind') {
    const hits = game.whirlwindHits(instance);
    return text.replace('X times',hits === 1 ? '1 time' : hits + ' times');
  }
  if (inCombat && instance.key === 'ratchet-guard') return text.replace('X',game.ratchetBlock(instance));
  return text;
}

function cardContents(instance,inCombat = false) {
  const spec = cards[instance.key];
  const upgraded = instance.up && !instance.dampened;
  const detail = upgraded ? spec.upgradedDetail ?? spec.detail : spec.detail;
  const reuses = reuseCount(instance);
  const reusable = Number.isFinite(reuses) ? 'Reusable ' + reuses : 'Reusable';
  const reuseTip = Number.isFinite(reuses) ? 'Can be reused ' + (reuses === 1 ? 'once' : reuses + ' times') +
    ' this turn. Discard after the final use or at end of turn if played.' :
    'After use, this card stays in hand until the end of your turn.';
  return '<div class="card-name">' + escapeHtml(spec.name) + (upgraded ? '<sup>+</sup>' : '') + '</div>' +
    '<div class="card-art"><img src="./' + escapeHtml(spec.art ?? 'assets/cards/' + instance.key + '.webp') +
      '" width="420" height="280" alt="" draggable="false"></div>' +
    '<div class="card-text">' + cardText(instance,inCombat) +
    (detail && !inCombat ? ' <span>' + escapeHtml(detail) + '</span>' : '') +
    (spec.slots.some(stackableFace) ? ' <strong class="card-keyword" title="Accepts any number of eligible dice in one socket.">Stackable</strong>' : '') +
    (inCombat && game.battle.ghostCards.has(instance.id) && !spec.oncePerBattle && spec.type !== 'power' &&
      instance.key !== 'impervious' ? ' <strong class="card-keyword" title="A Ghost die gave this card Exhaust for this combat.">Exhaust</strong>' : '') +
    (spec.exert ? ' <strong class="card-keyword" title="After leaving your hand, this card and its slot wait until your next turn.">Exert</strong>' : '') +
    (reuses ? ' <strong class="card-keyword" title="' + reuseTip + '">' + reusable + '</strong>' : '') +
    '</div>';
}

function cardClasses(instance) {
  const spec = cards[instance.key];
  return 'card ' + spec.rarity + ' ' + spec.type + (instance.up && !instance.dampened ? ' upgraded' : '');
}

function previewSlots(card) {
  if (!slotRules(card).length) return '<span class="card-charge">Free</span>';
  return '<span class="preview-slots">' + slotRules(card).map(rule =>
    '<span title="' + slotLabel(rule) + '"><span aria-hidden="true">' + slotDisplay(rule) +
    '</span><span class="sr-only">' + slotLabel(rule) + '</span></span>').join('') + '</span>';
}

function cardOption(instance, action, value, locked = false, price = '') {
  return '<button type="button" class="' + cardClasses(instance) + ' card-option' +
    '" data-action="' + action + '" data-value="' + value + '"' + disabled(locked) + '>' + cardContents(instance) + previewSlots(instance) +
    (price ? '<span class="card-price">' + price + '</span>' : '') + '</button>';
}

function combatCard(hand, index) {
  if (!hand) {
    if (game.battle.waiting.has(index)) {
      return '<div class="empty-card waiting-card" data-waiting="' + index + '" tabindex="-1">' +
        icon('reroll') + '<span>Refills next turn</span></div>';
    }
    return '<div class="empty-card" aria-label="Empty card slot"></div>';
  }
  if (hand.obstruction) {
    const [label,description] = obstructions[hand.obstruction];
    return '<div class="card skill" aria-label="' + escapeHtml(label) + '"><div class="card-name">' + escapeHtml(label) +
      '</div><p class="card-text">' + escapeHtml(description) + '</p></div>';
  }
  const ready = game.ready(hand);
  const stunned = hand.statuses.includes('stunned');
  const description = statusDescription(hand.statuses);
  const castDescription = [cardText(hand,true),description,
    game.battle.ghostCards.has(hand.id) ? 'Exhaust from Ghost for this combat.' : ''].filter(Boolean).join(' ');
  const blockCost = game.castBlockCost(hand);
  const castLabel = blockCost ? 'Cast · ' + blockCost + ' Block' : game.freeCast(hand) ? 'Cast free' : 'Cast';
  const pending = game.battle.pending;
  const discardable = pending?.candidates.includes(index);
  const picked = pending?.selected.has(index);
  const normalSockets = slotRules(hand).map((rule,i) => {
    const dice = hand.sockets[i];
    const countdown = countdownCost(rule);
    const stackable = stackableFace(rule);
    const remaining = countdown ? game.remaining(hand,i) : null;
    const label = countdown ? '(' + remaining + ')' : slotDisplay(rule);
    const available = selectedDie !== null && game.canPlace(selectedDie,index,i);
    const filled = countdown ? remaining === 0 : !stackable && !!dice.length;
    const many = countdown || stackable;
    const kept = dice.slice(0,4);
    const extra = dice.length - kept.length;
    return '<div class="socket' + (many ? ' countdown' : '') + (available ? ' available' : '') +
      '" data-drop="card" data-index="' + index + '" data-socket="' + i + '">' +
      '<button type="button" class="slot-button" data-action="slot" data-value="' + index + ',' + i +
      '" title="' + slotLabel(rule) + '" aria-label="' + slotLabel(rule) +
      (countdown ? ', ' + remaining + ' remaining' : '') + (dice.length ? ', ' + dice.length + ' committed' : '') + '"' +
      disabled(filled || stunned || !game.canUse(hand) || !!pending) + '>' + label + '</button>' +
      (dice.length ? '<span class="socket-dice" data-count="' + (kept.length + Number(extra > 0)) + '">' +
        kept.map(die => dieFace(die,true)).join('') +
        (extra > 0 ? '<span class="socket-extra" aria-label="' + extra + ' more committed dice">+' + extra + '</span>' : '') +
        '</span>' : '') + '</div>';
  }).join('');
  const stunSocket = '<div class="socket stun-socket" data-drop="card" data-index="' + index + '" data-socket="-1">' +
    button('⚡ Unlock','slot',index + ',-1','slot-button',!!pending,'','Spend any die to unlock ' + cards[hand.key].name) + '</div>';
  const sockets = stunned ? stunSocket + normalSockets : normalSockets;
  return '<article class="' + cardClasses(hand) + statusClasses(hand.statuses) + (ready ? ' ready' : '') + (picked ? ' picked' : '') +
    '" data-hand="' + index + '"><button class="card-cast" data-action="' + (pending ? 'discard' : 'play') +
    '" data-value="' + index + '"' + disabled(pending ? !discardable : !ready) +
    (pending ? ' aria-pressed="' + !!picked + '"' : '') + ' aria-label="' +
    (pending ? 'Discard ' : ready ? castLabel + ' for ' : '') + escapeHtml(cards[hand.key].name) + '"' +
    ' aria-description="' + escapeHtml(castDescription) + '">' +
    cardContents(hand,true) +
    (hand.key === 'lightning-rod' ? '<span class="card-charge">Charge ' + (game.battle.rodCharge.get(hand.id) ?? 0) + '</span>' : '') +
    (ready && !pending ? '<span class="cast-indicator">' + castLabel + '</span>' : '') +
    '</button><div class="combat-slots">' + sockets + '</div>' +
    (description ? '<span class="card-statuses">' + statusMarks(hand.statuses) +
      button('<span class="sr-only">' + escapeHtml(description) + '</span>','status-detail',index,'status-info',false,'question') + '</span>' : '') +
    '</article>';
}

function stat(label, value, glyph, color = '', description = label) {
  const accessible = String(value).startsWith(label) ? value : (label + ' ' + value).trim();
  return '<span class="stat ' + color + '" title="' + description + '" aria-label="' + accessible +
    '">' + icon(glyph) + '<b>' + escapeHtml(String(value)) + '</b></span>';
}

function effectStats(effects,guide,color) {
  return Object.entries(effects).filter(([key,amount]) => amount && guide[key]).map(([key,amount]) => {
    const [label,description,badgeColor = color] = guide[key];
    return stat(label,label + (amount === 1 ? '' : ' ' + amount),'spark',badgeColor,label + '. ' + description);
  }).join('');
}

const intentIcons = {
  block: ['Block','shield','ward'],
  buff: ['Buff','buff','buff'],
  heal: ['Heal','heart','buff'],
  land: ['Land','sap','special'],
  debuff: ['Debuff','debuff','hex'],
  'card-status': ['Card status','deck','card-effect'],
  'dice-status': ['Dice status','die','dice-effect'],
  summon: ['Summon','spark','special'],
  transform: ['Transform','split','special'],
  detonate: ['Explode','flame','harm'],
  escape: ['Escape','door','special'],
};

function intentView(move) {
  const badges = [];
  const details = move.label ? intentDetails(move) : {};
  if (move.damage !== undefined) {
    const value = move.damage + (move.times ? '×' + move.times : '');
    const label = 'Attack ' + move.damage + (move.times ? ' × ' + move.times : '');
    badges.push(['attack',label,'blade','harm',value]);
  }
  const kinds = enemyIntentKinds(move);
  for (const [kind,[label,glyph,color]] of Object.entries(intentIcons)) {
    if (kinds.has(kind)) badges.push([kind,details[kind] || label,glyph,color,
      kind === 'block' ? (move.block ?? move.effects?.find(([effect]) => effect === 'allyBlock')?.[1]) : undefined]);
  }
  if (move.wait) badges.push(['wait',move.wait,'question','ward',move.wait]);
  return {
    description: badges.map(([, label]) => label).join('. '),
    markup: badges.map(([kind,label,glyph,color,value]) =>
      '<span class="stat ' + color + '" data-intent="' + kind + '" title="' + escapeHtml(label) + '">' +
      icon(glyph) + (value ? '<b>' + value + '</b>' : '') + '</span>').join(''),
  };
}

function portrait(key) {
  const path = foes[key]?.portrait ?? 'assets/' + key + '.webp';
  return '<img alt="" src="./' + escapeHtml(path) + '" draggable="false">';
}

function healthBar(hp, max, label) {
  return '<div class="unit-health" role="meter" aria-label="' + label +
    ' health" aria-valuemin="0" aria-valuemax="' + max + '" aria-valuenow="' + hp +
    '"><div class="health-fill" style="width:' + Math.round(100 * hp / max) + '%"></div>' +
    '<span>' + hp + ' / ' + max + '</span></div>';
}

function enemyUnit(enemy, animate) {
  const battle = game.battle;
  const dead = enemy.hp <= 0;
  const targeted = battle.target === enemy.id;
  const spec = foes[enemy.key];
  const name = escapeHtml(spec.name) + (battle.enemies.filter(foe => foe.key === enemy.key).length > 1 ? ' ' + (enemy.id + 1) : '');
  const intent = intentView(enemyIntent(enemy,battle));
  return '<button class="unit enemy ' + enemy.key + (targeted ? ' targeted' : '') + (dead ? ' fallen' : '') +
    (animate && battle.hit.includes(enemy.id) ? ' hit' : '') + '" data-action="target" data-value="' + enemy.id +
    '" aria-label="Target ' + name + '" aria-description="' + intent.description +
    '" aria-pressed="' + targeted + '"' + disabled(dead) + '><span class="intent" aria-hidden="true">' +
    intent.markup + '</span>' +
    '<span class="sprite">' + portrait(enemy.key) + '</span><span class="unit-name">' + name + '</span>' +
    healthBar(enemy.hp,enemy.maxHp,'Enemy') + '<span class="unit-stats">' +
    (enemy.block ? stat('Block',enemy.block,'shield','ward') : '') +
    (enemy.strength ? stat('Strength',enemy.strength,'fist','buff') : '') +
    (enemy.dexterity ? stat('Dexterity',enemy.dexterity,'shield','buff') : '') +
    (enemy.weak ? stat('Weak',enemy.weak,'brokenSword','hex') : '') +
    (enemy.vulnerable ? stat('Vulnerable',enemy.vulnerable,'sap','hex') : '') +
    (enemy.poison ? stat('Poison',enemy.poison,'sap','poison') : '') + effectStats(enemy.effects,enemyEffects,'buff') +
    '</span></button>';
}

const cardEffectDisplay = {
  pistonEngine:['Piston Engine','After the first Countdown completion each turn, gain a reroll and Strength this turn.'],
  calibrationPress:['Calibration Press','Your first reroll each turn advances the closest Countdown if the face changes.'],
  furnaceRelay:['Furnace Relay','After your first cast each turn that spends a six, gain 2 Block and 1 Strength this turn.'],
  riposte:['Riposte','The first time you fully block an enemy attack each round, deal damage to the attacker.'],
  pressureBell:['Pressure Bell','Apply 1 Vulnerable to the target on the first Countdown completion each turn.'],
  catchTray:['Catch Tray','The first reroll each turn also gives you a die showing 1.'],
  flint:['Flint Wheel','Deal damage to the targeted enemy on each reroll.'],
  loaded:['Loaded Forge','Gain rerolls when casting with one or more sixes.'],
  echo:['Echo Gear','Dice committed to countdowns also advance another countdown.'],
  watchtower:['Watchtower','Gain Block for each countdown completed.'],
  spillover:['Spillover','Damage all enemies with excess countdown pips.'],
};

function playerUnit(animate) {
  const battle = game.battle;
  const sprites = game.characterIds.map((key,depth) =>
    '<span class="party-member" style="--depth:' + depth + '"><img src="./assets/party/' +
    key + '.webp" alt="' + escapeHtml(playableCharacters[key].name) + '" draggable="false"></span>').join('');
  return '<div class="unit player party' + (animate && battle.lost ? ' hit' : '') +
    '"><span class="intent"></span><span class="sprite party-formation" style="--party-size:' + game.characterIds.length + '" role="group" aria-label="Party">' +
    sprites + '</span><span class="unit-name">Party</span>' + healthBar(game.hp,game.maxHp,'Player') +
    '<span class="unit-stats">' + (battle.block ? stat('Block',battle.block,'shield','ward') : '') +
    (battle.strength + battle.tempStrength ? stat('Strength',battle.strength + battle.tempStrength,'fist','buff',battle.tempStrength ? 'Strength ' + battle.strength + ' and ' + battle.tempStrength + ' this turn' : 'Strength') : '') +
    (battle.dexterity + battle.tempDexterity ? stat('Dexterity',battle.dexterity + battle.tempDexterity,'wind','buff') : '') +
    (battle.rerollStrength ? stat('Strength on next reroll',battle.rerollStrength,'die','buff') : '') +
    (battle.weak ? stat('Weak',battle.weak,'brokenSword','hex') : '') +
    (battle.thorns ? stat('Thorns',battle.thorns,'blade','buff') : '') +
    (battle.plating ? stat('Plating',battle.plating,'shield','ward') : '') +
    (battle.fury ? stat('Fury',battle.fury,'fist','buff') : '') +
    (battle.reduce ? stat('Reduce',battle.reduce,'shield','ward') : '') +
    (battle.survive ? stat('Last Stand',1,'heart','buff') : '') +
    (battle.cardEffects.angry ? stat('So Angry',battle.cardEffects.angry,'flame','buff') : '') +
    (battle.cardEffects.shields ? stat('Shields Up','', 'shield','buff') : '') +
    (battle.cardEffects.calculus ? stat('Calculus',battle.cardEffects.calculus,'die','buff') : '') +
    effectStats(battle.cardEffects,cardEffectDisplay,'buff') + effectStats(battle.afflictions,playerDebuffs,'hex') + '</span></div>';
}

function combatView(animate) {
  const battle = game.battle;
  const pending = battle.pending;
  const workbench = pending?.kind === 'workbench';
  const reroll = '<button class="reroll' + (selectedDie !== null && battle.rerolls ? ' available' : '') +
    '" data-action="reroll" data-value="" data-drop="reroll" title="Reroll" aria-label="Reroll, ' + battle.rerolls +
    ' remaining"' + disabled(!battle.rerolls || !!pending) + '>' + icon('reroll') + '<b>' + battle.rerolls + '</b></button>';
  const loose = battle.dice.filter(die => !diePositions.has(die.id));
  const parked = [...diePositions.keys()].map(id => battle.dice.find(die => die.id === id)).filter(Boolean);
  const dice = '<div class="dice-tray" aria-label="Dice pool">' +
    (loose.length ? loose.map(die => dieFace(die)).join('') : '<span class="dice-empty">• • •</span>') + '</div>';
  return '<section class="combat"><div class="arena' + (battle.enemies.length > 1 ? ' elite' : '') + '">' +
    '<div class="turn-label" tabindex="-1">Turn ' + battle.turn +
    (battle.notice ? ' <span class="combat-notice">' + escapeHtml(battle.notice) + '</span>' : '') + '</div><div class="units">' + playerUnit(animate) +
    '<div class="enemies">' + battle.enemies.filter(enemy => enemy.hp > 0 || enemy.revive || enemy.fuse || enemy.form).map(enemy => enemyUnit(enemy, animate)).join('') + '</div></div>' +
    '</div><div class="table"><div class="table-top"><div class="piles">' +
    stat('Draw pile',battle.draw.length,'deck') + stat('Discard pile',battle.discard.length,'discard') +
    (battle.exhaust.length ? stat('Exhaust and powers',battle.exhaust.length,'flame') : '') + '</div>' +
    '<div class="roll-zone">' + dice + reroll + '</div><div class="combat-actions">' +
    (pending ? button(workbench || pending.min ? 'Discard' : 'Discard ' + pending.selected.size,
      'confirm-discard','','button primary',pending.selected.size < (workbench ? 1 : pending.min)) :
      button('End turn','end-turn','','button primary')) + '</div></div>' +
    (pending ? '<div class="pending-note">' + (workbench ? 'Choose one card to discard or skip.' :
      pending.min ? 'Choose a card to discard' : 'Choose up to two cards to discard') +
      (workbench ? ' ' + button('Skip','skip-discard') : '') + '</div>' : '') +
    (game.phase === 'battle' ? '<div class="battle-assist" role="group" aria-label="Battle assistance">' +
      button('Auto turn','auto-turn') + button('Auto battle','auto-battle') + button('Win fight','win-fight') + '</div>' : '') +
    '<div class="hand hand-' + battle.hand.length + '" aria-label="Hand">' + battle.hand.map(combatCard).join('') + '</div></div>' +
    parked.map(die => dieFace(die)).join('') + '</section>';
}

function screen(title, body, footer = '', className = '', description = '', glyph = '') {
  return '<section class="scene ' + className + '"><div class="scene-panel"><div class="scene-heading">' +
    (glyph ? '<div class="scene-glyph">' + icon(glyph) + '</div>' : '') + '<h1 tabindex="-1">' + title + '</h1>' +
    (description ? '<p>' + escapeHtml(description) + '</p>' : '') + '</div>' + body +
    (footer ? '<div class="scene-footer">' + footer + '</div>' : '') + '</div></section>';
}

function cardGrid(items, style = '') {
  return '<div class="card-grid ' + style + '">' + items.join('') + '</div>';
}

function deckChoices(options, preview = false) {
  return options.map(card => cardOption(preview ? {...card,up:true} : card,'choose-id',card.id));
}

function offer(name, details, glyph, action, value, locked = false, used = false) {
  return '<button class="offer' + (used ? ' spent' : '') + '" data-action="' + action + '" data-value="' + value +
    '"' + disabled(locked) + '>' + icon(used ? 'check' : glyph) + '<span><strong>' + escapeHtml(name) +
    '</strong>' + (details ? '<small>' + escapeHtml(details) + '</small>' : '') + '</span></button>';
}

function offerList(items) { return '<div class="offer-list">' + items.join('') + '</div>'; }

function rewardCards(keys, action, up = false) {
  return cardGrid(keys.map(key => cardOption({key,up},action,key)));
}

function renderRewards() {
  const {rewardGold, rewardGoldClaimed, rewardRelic, rewardCard, levelUpReward} = game;
  const offers = [];
  if (rewardGold && !rewardGoldClaimed) {
    offers.push(offer(rewardGold + ' gold','','coin','reward-gold',''));
  }
  if (rewardRelic && !game.has(rewardRelic)) {
    const relic = relics[rewardRelic];
    offers.push(offer(relic.name,relic.text,relic.icon,'reward-relic',''));
  }
  if (levelUpReward) {
    const pending = game.levelUpRewards.length;
    offers.push(offer('Level ' + levelUpReward.level + ' card reward',
      pending > 1 ? pending + ' level-up rewards to resolve' : '',
      'deck','open-level-up-cards',''));
  }
  if (game.rewardCards.length && !rewardCard) {
    offers.push(offer('Boss card reward','','deck','open-reward-cards',''));
  }
  rewardOffers.innerHTML = offers.join('');
  for (const trigger of rewardOffers.querySelectorAll('[data-action^="open-"]')) {
    trigger.setAttribute('aria-haspopup','dialog');
  }
  rewards.querySelector('#reward-xp').textContent = '+' + game.rewardXp + ' XP';
  const healing = rewards.querySelector('#reward-heal');
  healing.hidden = game.battle.kind !== 'boss' && !game.rewardHealing;
  healing.textContent = game.battle.kind === 'boss' ? 'Fully healed.' : 'Healed ' + game.rewardHealing + ' HP.';
  rewards.querySelector('[data-action="leave-rewards"]').disabled = !!levelUpReward;
  if (!rewards.open) {
    const boss = game.battle.kind === 'boss';
    const title = rewards.querySelector('h2');
    title.textContent = boss ? 'Act cleared' : 'Spoils';
    rewards.showModal();
    title.focus();
  } else if (!rewardPicker.open) {
    rewards.querySelector('.offer:not(:disabled), .scene-footer button').focus();
  }
}

function renderRewardCards() {
  const reward = levelUpPicker ? game.levelUpReward : null;
  const options = reward?.options ?? game.rewardCards;
  const action = reward ? (banishing ? 'banish-level-up' : 'take-level-up') : 'reward';
  rewardTitle.textContent = reward ? 'Level ' + reward.level + ' · Choose a card' : 'Choose a card';
  rewardPicker.querySelector('#banish-instructions').hidden = !banishing;
  rewardOptions.innerHTML = cardGrid(options.map(key =>
    cardOption({key,up:rewardUpgrades.checked && canUpgrade({key})},action,key)));
  const controls = [];
  if (banishing) {
    controls.push(button('Cancel banish','toggle-banish'));
  } else if (reward) {
    const {skips, infiniteSkips, rerolls, bans} = game.stats;
    if (game.canSkipLevelUp) {
      const remaining = infiniteSkips ? 'Unlimited' : skips;
      controls.push(button('Skip +' + game.skipXp + ' XP (' + remaining + ')','skip-level-up'));
    }
    if (rerolls > 0) controls.push(button('Reroll (' + rerolls + ')','reroll-level-up'));
    if (game.canBanishLevelUp) controls.push(button('Banish (' + bans + ')','toggle-banish'));
  }
  levelUpActions.innerHTML = controls.join('');
}

function openRewardCards(forLevelUp) {
  if (forLevelUp && (!game.openLevelUpReward() || !saveGameplay())) return;
  levelUpPicker = forLevelUp;
  banishing = false;
  rewardUpgrades.checked = false;
  renderRewardCards();
  rewardPicker.showModal();
  rewardTitle.focus();
}

function relicTile(key) {
  const relic = relics[key];
  return '<div class="relic-tile">' + icon(relic.icon) + '<strong>' + escapeHtml(relic.name) +
    '</strong><span>' + escapeHtml(relic.text) + '</span></div>';
}

function shopView() {
  const cardOffers = [];
  const relicOffers = [];
  for (const item of game.shop.options) {
    const price = item.sold ? 'Sold' : item.price + ' gold' + (item.sale ? gameData.balance.shop.salePercent === 50 ? ' · Half price' : ' · Sale' : '');
    if (item.kind === 'card') {
      cardOffers.push('<div class="priced-card' + (item.sale ? ' sale' : '') + '">' +
        cardOption({key:item.key},'shop',item.key,!game.canShop(item.key),price) + '</div>');
    } else {
      const relic = relics[item.key];
      relicOffers.push(offer(relic.name,price + ' · ' + relic.text,relic.icon,'shop',item.key,!game.canShop(item.key),item.sold));
    }
  }
  const removal = offer('Remove a card',game.shop.removed ? 'Used' : game.removalPrice + ' gold',
    'blade','shop','remove',!game.canShop('remove'),game.shop.removed);
  return screen('Shop',cardGrid(cardOffers,'shop-cards') + offerList([...relicOffers,removal]),
    button('Leave shop','leave-shop','','button primary'),'shop-scene','','coin');
}

function unlockGroup(label, keys) {
  const previews = keys.map(key => {
    const card = {key,up:false};
    return '<article class="' + cardClasses(card) + '">' + cardContents(card) + previewSlots(card) +
      '<label class="unlock-toggle"><input type="checkbox" data-unlock-id="' + key +
      '" aria-label="Unlock ' + escapeHtml(cards[key].name) + '"' + (progression.unlockIds.includes(key) ? ' checked' : '') +
      '> Unlock</label></article>';
  });
  return '<details class="unlock-group"><summary>' + escapeHtml(label) + '</summary>' + cardGrid(previews,'unlock-grid') + '</details>';
}

function progressionView() {
  const rows = Object.entries(progressionOptions).map(([key,{label,steps,checkbox,unit = ''}]) => {
    const value = progression[key];
    if (checkbox) {
      return '<label class="progression-row">' + escapeHtml(label) + '<input type="checkbox" data-progression-toggle="' + key + '"' +
        (value ? ' checked' : '') + '></label>';
    }
    return '<div class="progression-row"><span id="' + key + '-label">' + escapeHtml(label) + '</span>' +
      '<div class="stat-stepper" role="group" aria-labelledby="' + key + '-label">' +
      button('−','decrease-stat',key,'button',value === steps[0],'','Decrease ' + label) +
      '<output>' + value + escapeHtml(unit) + '</output>' +
      button('+','increase-stat',key,'button',value === steps.at(-1),'','Increase ' + label) +
      '</div></div>';
  });
  const solo = Object.values(playableCharacters).map(character => unlockGroup(character.name,character.unlocks));
  const pairs = pairUnlocks.map(pair => unlockGroup(pairName(pair),pair.cards));
  return screen('Progression','<div class="progression-list">' + rows.join('') + '</div>' +
    '<section class="unlock-section"><h2>Card unlocks</h2><h3>Characters</h3>' + solo.join('') +
    '<h3>Pairs</h3>' + pairs.join('') + '</section>',button('Back','main-menu','back'),'progression-screen');
}

function characterSelectView() {
  const choices = playableIds.map(key => {
    const {name,archetype,icon:glyph,starter} = playableCharacters[key];
    return '<label class="character-choice"><input class="sr-only" type="checkbox" data-character-id="' + key +
      '" aria-label="' + escapeHtml(name) + '">' + icon(glyph) + '<span><strong>' + escapeHtml(name) + '</strong>' +
      '<small>' + escapeHtml(archetype) + ' · ' + escapeHtml(cards[starter].name) + '</small></span></label>';
  });
  return screen(`Choose ${minPartySize}–${maxPartySize} characters`,'<div class="run-characters">' + choices.join('') + '</div>' +
    '<output id="party-count" aria-live="polite" class="party-count">0 of ' + maxPartySize + ' selected</output>',
    button('Back','main-menu','back') + button('Start Run','start-run','','button primary',true),'character-select');
}

function roomView(phase,animate) {
  switch (phase) {
    case 'main-menu':
      return screen('Main Menu','<div class="main-menu-actions">' +
        button(activeRun ? 'Continue' : 'New Game',activeRun ? 'continue-run' : 'new-game','','button primary') +
        button('Abandon Run','abandon-run','','button',!activeRun) +
        button('Progression','progression','','button',!!activeRun) +
        '<a class="button experiments-link" href="./experiments.html">Experiments</a>' +
        button('Achievements','achievements') + '</div>','','main-menu');
    case 'progression': return progressionView();
    case 'achievements': return screen('Achievements','',button('Back','main-menu','back'),'main-menu');
    case 'character-select': return characterSelectView();
    case 'battle':
    case 'reward': return combatView(animate);
    case 'event':
      return screen(escapeHtml(game.event.name),offerList(game.event.options.map(([name, details, action]) =>
        offer(name,details,'spark','event',action,!game.canEvent(action)))),'','',game.event.text,'question');
    case 'shop': return shopView();
    case 'choice': {
      const {mode, options, up, cost, origin} = game.choice;
      const titles = {new:'Choose a card', upgrade:'Upgrade a card', remove:'Remove a card', transform:'Transform a card', relic:'Choose a relic'};
      const choices = mode === 'new' ? rewardCards(options,'choose-key',up) : mode === 'relic' ?
        offerList(options.map(key => offer(relics[key].name,relics[key].text,relics[key].icon,'choose-key',key))) :
        cardGrid(deckChoices(options),'deck-grid');
      const preview = mode === 'upgrade' ?
        '<label class="upgrade-toggle"><input id="upgrade-previews" type="checkbox"> Show upgrades</label>' : '';
      return screen(titles[mode],preview + choices,button('Back','cancel-choice'),'',
        origin === 'shop' ? 'Costs ' + game.removalPrice + ' gold' : cost ? 'Costs ' + cost + ' HP' : '', 'deck');
    }
    case 'treasure':
      return screen('Treasure',game.treasure ? '<div class="treasure-list">' + relicTile(game.treasure) + '</div>' : '',
        button(game.treasure ? 'Take relic' : 'Continue','treasure','','button primary'),'',
        game.treasure ? '' : 'Every relic has been claimed.','relic');
    case 'camp':
      return screen('Campsite',offerList([
        offer('Rest','Heal ' + game.restAmount() + ' HP.','flame','camp','rest'),
        offer('Upgrade','Upgrade one card.','hammer','camp','upgrade',!game.deck.some(canUpgrade)),
      ]),'','','','flame');
    case 'victory':
    case 'defeat': {
      const win = game.phase === 'victory';
      return screen(win ? 'Campaign cleared' : 'Run ended','',button('Main Menu','main-menu','end','button primary'),'ending',
        encounters[game.battle.encounter].name + (win ? ' defeated' : ' defeated you'),win ? 'crown' : 'flame');
    }
    default: return '';
  }
}

function render({animate = false, focus = null, restoreDialogue = false} = {}) {
  const previous = room.dataset.phase;
  if (drag) {
    drag.ghost?.remove();
    drag = null;
  }
  renderHud();
  if (tagViewer.open) renderTagViewer();
  const phase = game?.phase ?? menuScreen;
  if (phase !== 'reward' && rewards.open) {
    if (rewardPicker.open) rewardPicker.close();
    rewards.close();
  }
  room.dataset.phase = phase;
  stopMapLayout?.();
  if (phase === 'map') {
    stopMapLayout = showCampaignMap(room,game);
  } else {
    stopMapLayout = null;
    room.innerHTML = roomView(phase,animate);
  }
  if (phase === 'reward') {
    renderRewards();
  } else if (previous && previous !== phase) {
    window.scrollTo(0,0);
    room.querySelector(phase === 'battle' ? '.turn-label' : 'h1')?.focus({preventScroll:true});
  } else if (focus) {
    room.querySelector(focus)?.focus({preventScroll:true});
  }
  dialogue.update(game,{restore:restoreDialogue});
}

function showStatuses(ids = Object.keys(statuses),includeEffects = false) {
  const active = new Map();
  if (includeEffects) {
    const {battle} = game;
    for (const enemy of battle.enemies.filter(foe => foe.hp > 0)) {
      for (const [key,amount] of Object.entries(enemy.effects)) {
        if (amount && enemyEffects[key]) active.set(key,enemyEffects[key]);
      }
    }
    for (const [key,amount] of Object.entries(battle.cardEffects)) {
      if (amount && cardEffectDisplay[key]) active.set(key,cardEffectDisplay[key]);
    }
    for (const [key,amount] of Object.entries(battle.afflictions)) {
      if (amount && playerDebuffs[key]) active.set(key,playerDebuffs[key]);
    }
  }
  const effects = [...active.values()].map(([name,description]) =>
    '<div><dt>' + escapeHtml(name) + '</dt><dd>' + escapeHtml(description) + '</dd></div>').join('');
  inspect.innerHTML = '<div class="dialog-heading"><h2>Combat statuses</h2>' +
    button('', 'close-inspect','','icon-button',false,'close','Close') + '</div>' +
    (includeEffects ? '<p>Committed dice stay in their card across turns. Reroll loose dice. Stackable sockets take any number of eligible dice.</p>' : '') +
    '<dl class="status-guide">' + ids.map(id => '<div class="effect-' + id + '"><dt>' + escapeHtml(statuses[id].mark) + ' ' + escapeHtml(statuses[id].name) +
      '</dt><dd>' + escapeHtml(statuses[id].text) + '</dd></div>').join('') + '</dl>' +
    (effects ? '<h2>Fight effects</h2><dl class="status-guide fight-effect-guide">' + effects + '</dl>' : '');
  inspect.showModal();
}

function deckPreviewCards(showUpgrades = false) {
  return game.deck.map(card => {
    const preview = showUpgrades && canUpgrade(card) ? {...card,up:true} : card;
    return '<article class="' + cardClasses(preview) + '" data-card-key="' + preview.key + '">' +
      cardContents(preview) + previewSlots(preview) + '</article>';
  });
}

function inspectRun(kind) {
  if (kind === 'statuses') return showStatuses(undefined,true);
  const deck = kind === 'deck';
  inspect.innerHTML = '<div class="dialog-heading"><h2>' + (deck ? 'Deck' : 'Relics') + '</h2>' +
    button('', 'close-inspect','','icon-button',false,'close','Close') + '</div>' +
    (deck ? '<label class="upgrade-toggle"><input id="deck-upgrades" type="checkbox"> Show upgrades</label>' +
      cardGrid(deckPreviewCards(),'deck-grid') : game.relics.length ?
      '<div class="treasure-list">' + game.relics.map(key => '<div class="relic-tile">' + icon(relics[key].icon) +
        '<strong>' + escapeHtml(relics[key].name) + '</strong><span>' + escapeHtml(relics[key].text) + '</span></div>').join('') + '</div>' :
      '<p class="inspect-empty">No relics yet.</p>');
  inspect.showModal();
}

function renderGallery() {
  const key = galleryCharacter.querySelector(':checked').value;
  const character = playableCharacters[key];
  const run = game ?? activeRun;
  const unlocks = run ? run.unlockIds : progression.unlockIds;
  const seen = new Set();
  const groups = [['Starter',[character.starter]]];
  const pool = rarityPool(character.base);
  for (const [rarity,keys] of Object.entries(pool)) groups.push([rarity[0].toUpperCase() + rarity.slice(1),keys]);
  groups.push(['Solo unlocks',character.unlocks,true]);
  for (const pair of pairUnlocks.filter(pair => pair.ids.includes(key))) groups.push([pairName(pair),pair.cards,true]);
  galleryCards.innerHTML = groups.map(([label,keys,unlockable]) => {
    const unique = [...new Set(keys)].filter(key => !seen.has(key));
    if (!unique.length) return '';
    unique.forEach(key => seen.add(key));
    unique.sort((first,second) => cards[first].name.localeCompare(cards[second].name));
    const previews = unique.map(key => {
      const card = {key,up:galleryUpgrades.checked && canUpgrade({key})};
      return '<article class="' + cardClasses(card) + '" data-card-key="' + key + '">' +
        cardContents(card) + previewSlots(card) + (unlockable ?
          '<span class="unlock-status">' + (unlocks.includes(key) ? 'Unlocked' : 'Locked') + '</span>' : '') + '</article>';
    });
    return '<section class="gallery-group"><h3>' + label + '</h3>' + cardGrid(previews,'gallery-grid') + '</section>';
  }).join('');
}

function openGallery() {
  runMenu.open = false;
  const run = game ?? activeRun;
  const key = run?.characterIds[0] ?? playableIds[0];
  const option = galleryCharacter.querySelector('input[value="' + key + '"]');
  option.checked = true;
  galleryUpgrades.checked = false;
  renderGallery();
  gallery.showModal();
  option.focus({preventScroll:true});
  galleryCards.scrollTop = 0;
}

function renderTagList(group, tags) {
  const list = group.querySelector('ul');
  const empty = group.querySelector('.inspect-empty');
  const entries = Array.from(tags).sort();
  list.replaceChildren(...entries.map(tag => {
    const item = document.createElement('li');
    item.textContent = tag;
    return item;
  }));
  list.hidden = entries.length === 0;
  empty.hidden = entries.length !== 0;
}

function renderTagViewer() {
  renderTagList(permanentTagGroup,new Set([...progression.permanentTags,...pendingPermanentTags]));
  const inRun = isActiveRun(game);
  runTagGroup.hidden = !inRun;
  renderTagList(runTagGroup,inRun ? game.tags.runEntries() : []);
}

function openTagViewer() {
  runMenu.open = false;
  renderTagViewer();
  tagViewer.showModal();
  tagViewerScroll.scrollTop = 0;
}

function selectDie(id) {
  selectedDie = selectedDie === id ? null : id;
  render({focus:'[data-die="' + id + '"]'});
}

function goToMainMenu() {
  runMenu.open = false;
  if (abandonDialog.open) abandonDialog.close();
  game = null;
  menuScreen = 'main-menu';
  selectedDie = null;
  diePositions.clear();
  suppressClick = false;
  if (inspect.open) inspect.close();
  inspect.replaceChildren();
  render({focus:'h1'});
}

function handleMenuAction(action, value) {
  if (action === 'main-menu') {
    goToMainMenu();
  } else if (action === 'continue-run' && activeRun && !game && menuScreen === 'main-menu') {
    game = activeRun;
    render({restoreDialogue:true});
  } else if (action === 'new-game' && !activeRun && !game && menuScreen === 'main-menu') {
    selectedCharacters.clear();
    menuScreen = 'character-select';
    render();
  } else if (action === 'abandon-run' && activeRun && !game && menuScreen === 'main-menu') {
    abandonDialog.showModal();
  } else if (action === 'confirm-abandon' && activeRun && abandonDialog.open) {
    activeRun = null;
    if (writeActiveRun()) {
      goToMainMenu();
      say('Run abandoned.');
    }
  } else if (action === 'progression' && !activeRun && !game && menuScreen === 'main-menu') {
    menuScreen = 'progression';
    render();
  } else if (action === 'achievements' && !game && menuScreen === 'main-menu') {
    menuScreen = 'achievements';
    render();
  } else if (['increase-stat','decrease-stat'].includes(action) && !activeRun && !game && menuScreen === 'progression') {
    if (stepProgression(progression,value,action === 'increase-stat' ? 1 : -1)) {
      const {label,steps,unit = ''} = progressionOptions[value];
      const choice = progression[value];
      if (choice === steps[0]) action = 'increase-stat';
      if (choice === steps.at(-1)) action = 'decrease-stat';
      say(label + ' ' + choice + unit);
      saveProgression();
      render({focus:'[data-action="' + action + '"][data-value="' + value + '"]'});
    }
  } else {
    return false;
  }
  return true;
}

function handleAction(action, value) {
  if (action === 'start-run' && !game && !activeRun && menuScreen === 'character-select' && validPartySize(selectedCharacters.size)) {
    game = newGame([...selectedCharacters]);
    return true;
  }
  if (!game) return false;
  switch (action) {
    case 'explore': return game.explore(value);
    case 'boss': return game.startBoss();
    case 'target': return game.targetEnemy(Number(value));
    case 'play': return game.play(Number(value));
    case 'end-turn': return game.endTurn();
    case 'discard': return game.toggleDiscard(Number(value));
    case 'confirm-discard': return game.confirmDiscard();
    case 'skip-discard': return game.confirmDiscard(true);
    case 'reward-gold': return game.takeRewardGold();
    case 'reward-relic': return game.takeRewardRelic();
    case 'reward': return game.takeReward(value);
    case 'take-level-up': return game.takeLevelUpCard(value);
    case 'skip-level-up': return game.skipLevelUp();
    case 'reroll-level-up': return game.rerollLevelUp();
    case 'banish-level-up': return game.banishLevelUpCard(value);
    case 'leave-rewards': return game.leaveRewards();
    case 'event': return game.takeEvent(value);
    case 'shop': return game.takeWare(value);
    case 'leave-shop': return game.leaveShop();
    case 'choose-id': return game.choose(Number(value));
    case 'choose-key': return game.choose(value);
    case 'cancel-choice': return game.cancelChoice();
    case 'treasure': return game.takeTreasure();
    case 'camp': return game.camp(value === 'rest');
    default: return false;
  }
}

function settleDie(target, id, point = null) {
  const {index, socket} = target.dataset;
  let placedDie;
  if (target.dataset.drop === 'card') {
    if (!game.placeDie(id,Number(index),Number(socket))) {
      say('That die does not fit.');
      return false;
    }
    placedDie = id;
  } else if (target.dataset.drop === 'reroll') {
    const die = game.reroll(id);
    if (!die) return false;
    placedDie = die.id;
  }
  if (!saveGameplay()) return false;
  diePositions.delete(id);
  selectedDie = null;
  if (game.phase !== 'battle') diePositions.clear();
  render({animate:true});
  if (!point && game.phase === 'battle') {
    const card = room.querySelector('[data-hand="' + index + '"]');
    const next = index === undefined ? room.querySelector('[data-die="' + placedDie + '"]') :
      card?.querySelector('.card-cast:not(:disabled), .slot-button:not(:disabled)') ??
        room.querySelector('.dice-tray .die, [data-action="end-turn"]');
    next?.focus({preventScroll:true});
  }
  const element = room.querySelector('[data-die="' + placedDie + '"], [data-locked-die="' + placedDie + '"]');
  if (point && element && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const rect = element.getBoundingClientRect();
    const dx = point.x - rect.left - rect.width / 2;
    const dy = point.y - rect.top - rect.height / 2;
    element.animate([{transform:'translate(' + dx + 'px,' + dy + 'px) scale(1.12)', zIndex:5},
      {transform:'translate(0,0) scale(1)',zIndex:5}],{duration:145,easing:'cubic-bezier(.45,0,.25,1)'});
  }
  say(game.battle?.line ?? '');
  return true;
}

function runBattleControl(action) {
  if (game?.phase !== 'battle') return;
  let result = 'complete';
  if (action === 'win-fight') {
    if (!game.winFight()) return;
  } else {
    result = action === 'auto-turn' ? autoTurn(game) : autoBattle(game);
  }
  const message = result === 'limit' ? 'Auto battle reached its turn limit. You can take over.' :
    result === 'stalled' ? 'The AI could not finish this turn. You can take over.' :
    game.phase === 'defeat' ? 'Fight lost.' :
    ['reward','victory'].includes(game.phase) ? 'Fight won.' :
    action === 'auto-turn' ? 'Auto turn complete.' : 'Auto battle complete.';
  if (result !== 'complete' && game.phase === 'battle') game.battle.notice = message;
  if (!saveGameplay()) return;
  selectedDie = null;
  diePositions.clear();
  render({focus:'.turn-label'});
  say(message);
}

document.addEventListener('click', event => {
  if (game?.dialogue || event.target.closest('#dialogue')) return;
  if (suppressClick && event.detail > 0) return;
  if (runMenu.open && !runMenu.contains(event.target)) runMenu.open = false;
  const die = event.target.closest('[data-die]');
  if (die && game?.phase === 'battle' && !game.battle.pending) {
    const id = Number(die.dataset.die);
    selectDie(id);
    return;
  }
  const element = event.target.closest('[data-action]');
  if (!element || element.disabled) return;
  const {action, value} = element.dataset;
  if (handleMenuAction(action,value)) return;
  if (['auto-turn','auto-battle','win-fight'].includes(action)) {
    runBattleControl(action);
    return;
  }
  if (action === 'open-reward-cards' || action === 'open-level-up-cards') {
    openRewardCards(action === 'open-level-up-cards');
    return;
  }
  if (action === 'toggle-banish') {
    banishing = !banishing;
    renderRewardCards();
    const focus = banishing ? rewardOptions.querySelector('button') :
      levelUpActions.querySelector('[data-action="toggle-banish"]');
    focus?.focus();
    return;
  }
  if (action === 'card-gallery') { openGallery(); return; }
  if (action === 'tag-viewer') { openTagViewer(); return; }
  if (action === 'inspect') { inspectRun(value); return; }
  if (action === 'status-detail') { showStatuses(game.battle.hand[Number(value)].statuses); return; }
  if (action === 'close-inspect') { inspect.close(); return; }
  if (action === 'slot' && selectedDie !== null) {
    settleDie(element.closest('[data-drop]'),selectedDie);
    return;
  }
  if (action === 'reroll' && selectedDie !== null) {
    settleDie(element,selectedDie);
    return;
  }
  if (handleAction(action,value)) {
    if (action === 'reward') rewardPicker.close();
    if (action.endsWith('-level-up')) {
      banishing = false;
      if (game.openLevelUpReward()) {
        renderRewardCards();
        rewardTitle.focus();
      } else {
        rewardPicker.close();
      }
    }
    if (!saveGameplay()) return;
    if (action === 'end-turn' || game.phase !== 'battle') diePositions.clear();
    selectedDie = null;
    const animate = action === 'play' || action === 'end-turn';
    const safeAction = CSS.escape(action);
    const safeValue = CSS.escape(value ?? '');
    const focus = action === 'play' && game.battle?.waiting.has(Number(value))
      ? '[data-waiting="' + safeValue + '"]'
      : '[data-action="' + safeAction + '"][data-value="' + safeValue + '"]';
    render({animate,focus});
    if (animate && game.battle?.line) say(game.battle.line);
  }
});

rewards.addEventListener('cancel',event => event.preventDefault());
rewardUpgrades.addEventListener('change',renderRewardCards);
room.addEventListener('change',event => {
  if (event.target.id === 'upgrade-previews') {
    room.querySelector('.deck-grid').innerHTML = deckChoices(game.choice.options,event.target.checked).join('');
  }
  if (game || activeRun) return;
  const {progressionToggle,unlockId,characterId} = event.target.dataset;
  if (menuScreen === 'character-select' && playableIds.includes(characterId)) {
    if (!event.target.checked) selectedCharacters.delete(characterId);
    else if (selectedCharacters.size < maxPartySize) selectedCharacters.add(characterId);
    else event.target.checked = false;
    room.querySelector('#party-count').value = selectedCharacters.size + ' of ' + maxPartySize + ' selected';
    room.querySelector('[data-action="start-run"]').disabled = !validPartySize(selectedCharacters.size);
  }
  if (menuScreen !== 'progression') return;
  if (progressionOptions[progressionToggle]?.checkbox) {
    progression[progressionToggle] = event.target.checked;
    saveProgression();
  }
  if (unlockCardIds.includes(unlockId)) {
    const chosen = progression.unlockIds.filter(key => key !== unlockId);
    if (event.target.checked) chosen.push(unlockId);
    progression.unlockIds = normalizeUnlockIds(chosen);
    saveProgression();
  }
});

inspect.addEventListener('change',event => {
  if (event.target.id === 'deck-upgrades') {
    inspect.querySelector('.deck-grid').innerHTML = deckPreviewCards(event.target.checked).join('');
  }
});
inspect.addEventListener('click',event => { if (event.target === inspect) inspect.close(); });

function dropAt(x, y, id) {
  for (const element of document.elementsFromPoint(x,y)) {
    const exact = element.closest('[data-drop="card"],[data-drop="reroll"]');
    if (exact) return exact;
  }
  let closest = null;
  let distance = Infinity;
  for (const element of room.querySelectorAll('[data-drop="card"]')) {
    const rect = element.getBoundingClientRect();
    const dx = Math.max(rect.left - x, x - rect.right, 0);
    const dy = Math.max(rect.top - y, y - rect.bottom, 0);
    if (Math.hypot(dx,dy) > 22) continue;
    const center = Math.hypot(rect.left + rect.width / 2 - x, rect.top + rect.height / 2 - y);
    if (center < distance && game.canPlace(id,Number(element.dataset.index),Number(element.dataset.socket))) {
      closest = element;
      distance = center;
    }
  }
  return closest;
}

function markTargets(id, active) {
  for (const element of room.querySelectorAll('[data-drop]')) {
    const {drop,index,socket} = element.dataset;
    const valid = drop === 'card' ? game.canPlace(id,Number(index),Number(socket)) :
      drop === 'reroll' ? game.battle.rerolls > 0 : false;
    element.classList.toggle('drag-target',active && valid);
  }
}

room.addEventListener('pointerdown', event => {
  const element = event.target.closest('[data-die]');
  if (!element || !event.isPrimary || event.button !== 0 || game.battle.pending) return;
  drag = {pointer:event.pointerId, id:Number(element.dataset.die), element, x:event.clientX, y:event.clientY};
  element.setPointerCapture(event.pointerId);
});

room.addEventListener('pointermove', event => {
  if (!drag || event.pointerId !== drag.pointer) return;
  if (!drag.ghost && Math.hypot(event.clientX - drag.x,event.clientY - drag.y) > 5) {
    drag.ghost = drag.element.cloneNode(true);
    drag.ghost.removeAttribute('data-die');
    drag.ghost.classList.remove('parked','selected');
    drag.ghost.classList.add('die-ghost');
    drag.ghost.tabIndex = -1;
    drag.ghost.setAttribute('aria-hidden','true');
    document.body.append(drag.ghost);
    drag.element.classList.add('dragging');
    markTargets(drag.id,true);
  }
  if (!drag.ghost) return;
  drag.ghost.style.left = event.clientX + 'px';
  drag.ghost.style.top = event.clientY + 'px';
  drag.hover?.classList.remove('drop-hover');
  drag.hover = dropAt(event.clientX,event.clientY,drag.id);
  if (drag.hover?.classList.contains('drag-target')) drag.hover.classList.add('drop-hover');
});

function stopDrag(event, drop) {
  if (!drag || event.pointerId !== drag.pointer) return;
  const {element,id,ghost,hover} = drag;
  drag = null;
  if (!ghost) return;
  ghost.remove();
  element.classList.remove('dragging');
  hover?.classList.remove('drop-hover');
  markTargets(id,false);
  suppressClick = true;
  setTimeout(() => { suppressClick = false; },0);
  if (!drop) return;
  const point = {x:event.clientX,y:event.clientY};
  const target = dropAt(point.x,point.y,id);
  if (target) {
    settleDie(target,id,point);
    return;
  }
  diePositions.delete(id);
  diePositions.set(id,point);
  selectedDie = null;
  render();
}
room.addEventListener('pointerup', event => stopDrag(event,true));
room.addEventListener('pointercancel', event => stopDrag(event,false));
room.addEventListener('lostpointercapture', event => stopDrag(event,false));
document.addEventListener('keydown', event => {
  if (game?.dialogue || event.key !== 'Escape' || inspect.open || gallery.open || tagViewer.open || rewards.open) return;
  if (runMenu.open) {
    runMenu.open = false;
    menuButton.focus();
  } else if (selectedDie !== null) {
    selectedDie = null;
    render();
  }
});

galleryCharacter.innerHTML = Object.entries(playableCharacters).map(([key,character]) =>
  '<label><input class="sr-only" type="radio" name="gallery-character" value="' + key + '">' +
  '<span class="button">' + escapeHtml(character.name) + '</span></label>').join('');
galleryCharacter.addEventListener('change',() => {
  renderGallery();
  galleryCards.scrollTop = 0;
});
galleryUpgrades.addEventListener('change',renderGallery);
gallery.addEventListener('click',event => { if (event.target === gallery) gallery.close(); });
gallery.addEventListener('close',() => menuButton.focus({preventScroll:true}));
gallery.addEventListener('keydown',event => {
  if (event.key !== 'Tab') return;
  const [start,end] = event.shiftKey ? [galleryClose,galleryUpgrades] : [galleryUpgrades,galleryClose];
  if (event.target === start) {
    event.preventDefault();
    end.focus();
  }
});
galleryClose.innerHTML = icon('close');
tagViewer.querySelector('#tag-viewer-close').innerHTML = icon('close');
tagViewer.addEventListener('click',event => { if (event.target === tagViewer) tagViewer.close(); });
tagViewer.addEventListener('close',() => menuButton.focus({preventScroll:true}));

document.querySelector('.brand-mark').innerHTML = icon('flame');
try {
  migrateLegacyProfile(localStorage);
  progression = decodeProfile(localStorage.getItem(PROFILE_KEY));
  loadRun(localStorage.getItem(RUN_KEY));
} catch {
  showStorageMessage('Browser storage is unavailable.');
}
window.addEventListener('storage',event => {
  if (event.key === PROFILE_KEY || event.key === null) {
    progression = decodeProfile(event.newValue);
    if (gallery.open) renderGallery();
    if (tagViewer.open) renderTagViewer();
  }
  if (event.key === RUN_KEY || event.key === null) {
    const stored = localStorage.getItem(RUN_KEY);
    if (stored === observedRun) return;
    if (game) showStorageMessage('The saved run changed in another tab.');
    loadRun(stored);
    goToMainMenu();
  } else if (!game && menuScreen === 'progression' && event.key === PROFILE_KEY) {
    render();
  }
});
render();
