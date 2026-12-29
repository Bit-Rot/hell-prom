// Chris Mechanic Experiment 1: a small deck instead of dice. The cards, and
// the rules of a fight, with nothing here that touches the page.
//
// Ten cards, a hand of five. Each of the three students who went out may ACT
// one card a turn. The cards nobody acted are KEPT: their KEEP numbers add up
// to this turn's Nerve, and Nerve buys one card from the Row. When the deck
// runs out the tape rewinds: the discard becomes the deck again.
// (After Dune: Imperium's two-sided cards and Hogwarts Battle's shared row.)

// The dials. Everything that is likely to be argued about is here.
import { icon, chipIcon } from './tape-icons.mjs';
export const tune = {
  hand: 6,          // cards drawn each turn (resource cards cost nothing to play, so a hand is one bigger than it was)
  sting: 1,         // added to every hit from an ordinary creature (the dice version adds 1 to everything)
  stingBig: 0,      // added to every hit from an elite or a boss
  strayLeave: 0.3,  // an ordinary creature with nothing of its own to leave: the chance it leaves something anyway
  maxUp: 3,         // how many times one card can be sharpened
  removeCost: 2,    // Sparks to tear a card out of the deck
  cap: 40,          // cards you may choose to own, among all six of you. What the school leaves with you does not count.
  mindMax: 10,      // sanity points
  acheCap: 4,       // Ache does not fade, so it is not allowed to pile up without limit
  sanityRisk: 0.4,  // a sanity check outside a fight: the chance it costs a point
  checkPass: { easy: 0.8, medium: 0.65, hard: 0.5 }, // a skill check outside a fight: the chance it simply works. Otherwise it can be pushed for a point of sanity.
  checkPassPerson: { easy: 0.8, medium: 0.65, hard: 0.5 }, // a check made on somebody: it cannot be pushed, and failing it leaves something
  darkEvery: 18,    // seconds of standing in a dark room between the chances below
  darkRisk: 0.3,    // the chance, each time, that the dark asks for a sanity check
  darkRiskWatched: 0.5, // the same, with something in the room that is only there in the dark
  darkAsks: 3,      // at most this many such checks per visit to a room
  tryAnyway: 0.5,    // a thing in a room that nobody here has the knack for: the chance it works anyway
  checkLeaves: 0.25, // outside fights: the chance that a sanity check that gets in, or a failed check on a thing, also leaves a bad card in the deck
  doorOpens: 0.3,    // an imaginary door: the chance it opens on something good. Otherwise it costs a point of sanity.
  stallStep: 0.12,  // a fight that drags: once it is past its welcome, each further turn adds this to the chance of a bad card arriving in your hand
  stallFrom: { fight: 7, memory: 7, elite: 9, boss: 12 },  // the turn it starts at, by kind of creature
  bossAlso: 0.25,   // the chance, each turn, that a boss does a second thing as well as its move (never two turns running)
  rowTurns: true,   // one card on the Row is swapped for another at the end of every turn
  handMax: 7,       // the most cards a hand can ever hold, whatever is drawing them
  startNerve: 2,    // Nerve at the start of a fight. What is not spent carries over from turn to turn.
  mindOverflow: 2,  // health lost per point of sanity lost when there is none left
  freeRewinds: 1,   // rewinds in one fight before the tape starts adding Static
  minOwn: 2,        // a student cannot be left with fewer cards than this
  takeFloor: 3,     // a creature cannot take a card of yours while the three of you have this few left between you (what the school left does not count)
  goneCap: 4,       // cards that count the destroyed stop counting here (single-use cards used up are never counted)
  keepOffer: 0.5,   // facing something that takes cards: the chance the fourth place on the Row offers a way of keeping them
};

export const owners = {
  hunter: { name: 'Hunter', colour: '#ff5a6e' }, shaun: { name: 'Shaun', colour: '#f4a93a' },
  mirlande: { name: 'Mirlande', colour: '#6fb6ff' }, nidal: { name: 'Nidal', colour: '#9ff5d4' },
  sofia: { name: 'Sofia', colour: '#ff9fc4' }, caleb: { name: 'Caleb', colour: '#b79cff' },
  any: { name: 'Anyone', colour: '#e9e0c9' },
};
const c = (name, who, fx, cost, say, extra = {}) => ({ name, who, fx, cost, say, ...extra });

export const cards = {
  // ---- what each of them walks out of Detention Hall with: things you can hold. A thing they are good with, a plain thing, and a thing they carry.
  tireiron: c('Tire Iron', 'hunter', { hit: 4 }, 1, 'From the shop. He was going to put it back on Monday.', { kind: 'starter' }),
  shove: c('Shove', 'any', { hit: 2 }, 0, 'Not a plan. A start.', { kind: 'starter' }),
  shortfuse: c('Short Fuse', 'hunter', { gain: 2, self: 1 }, 0, 'His father had one. He has spent four years proving it skips a generation. It is, he has noticed, a kind of fuel.', { res: true, kind: 'starter', bag: true }),
  tackle: c('Tackle', 'shaun', { hit: 3, weaken: 2 }, 1, 'The one thing he has never had to think about.', { kind: 'starter' }),
  shoveS: c('Shove', 'any', { hit: 2 }, 0, 'Not a plan. A start.', { kind: 'starter', art: 'shove' }),
  showingoff: c('Showing Off', 'shaun', { gain: 3, benchSelf: true }, 0, 'Somebody might be watching. Somebody always was.', { res: true, kind: 'starter', bag: true }),
  delegate: c('Clipboard', 'mirlande', { hit: 2, again: 'other' }, 1, 'She has a list. You are on it. So, now, is that.', { kind: 'starter' }),
  brace: c('Tipped Desk', 'mirlande', { guard: 3 }, 0, 'Desks go over easier than you would think.', { kind: 'starter' }),
  secondguess: c('Chewed Pencil', 'mirlande', { gain: 1 }, 0, 'What if the list is wrong. What if the list has been wrong since Friday.', { res: true, kind: 'starter', bag: true }),
  showwork: c('Lab Notebook', 'nidal', { hit: 3, drawNext: 1 }, 1, 'Partial credit is still credit.', { kind: 'starter' }),
  braceN: c('Tipped Desk', 'nidal', { guard: 3 }, 0, 'Desks go over easier than you would think.', { kind: 'starter', art: 'brace' }),
  overthink: c('Graphing Calculator', 'nidal', { gain: 2 }, 0, 'ERROR. ERROR. Still, it is a kind of work.', { res: true, kind: 'starter', bag: true }),
  peptalk: c('Megaphone', 'sofia', { heal: 2, boost: 2 }, 1, 'She means every word. That is the frightening part.', { kind: 'starter' }),
  patch: c('Athletic Tape', 'sofia', { heal: 3 }, 0, 'Tape first. Feelings after.', { kind: 'starter' }),
  holditin: c('Crushed Pom-Pom', 'sofia', { gain: 2 }, 0, 'She has had a lot of practice holding it in. It has to go somewhere.', { res: true, kind: 'starter', bag: true }),
  notmine: c('Crayon Drawing', 'caleb', { hit: 5, addStatic: 1 }, 1, 'He drew his family once. The teacher sent a note home. Nobody was there to read it.', { kind: 'starter' }),
  patchC: c('Athletic Tape', 'caleb', { heal: 3 }, 0, 'Tape first. Feelings after.', { kind: 'starter', art: 'patch' }),
  homesick: c('House Key', 'caleb', { gain: 2, weaken: -1 }, 0, 'It is to a house he has never once wanted to go back to. He keeps the key.', { res: true, kind: 'starter', bag: true, heldFoe: 1 }),
  lunch: c('Lunch Money', 'any', { gain: 2 }, 0, 'Four dollars and some of it is Canadian.', { res: true, kind: 'starter' }),

  // ---- what each of them finds in themselves (the Row). Nothing here can be held in a hand.
  crowbar: c('Seeing Red', 'hunter', { hit: 7, self: 2 }, 2, 'It is not a colour. It is a room he goes into. He keeps the door shut, for Cody’s sake, and tonight he does not.', { price: 6, mind: true }),
  standbehind: c('Older Brother', 'hunter', { guard: 5 }, 2, 'He has been standing in front of somebody since he was nine. It turns out the stance carries over.', { price: 4, mind: true }),
  jumpstart: c('Second Wind', 'hunter', { hit: 2, again: 'self' }, 2, 'There is a furnace in there. Nobody lit it. It has simply never been allowed to go out.', { price: 5, mind: true }),
  scrap: c('Nothing To Lose', 'hunter', { hitAll: 3 }, 0, 'Open hands. Everything he owns went through them years ago. He puts all of what is left into one swing.', { price: 5, mind: true }),
  codysphoto: c('Somebody To Get Home To', 'hunter', { gain: 1, calm: 2 }, 0, 'One lit window, a long way off, in a house he is not in. He holds on to it and does nothing else, and it is enough.', { res: true, price: 5, mind: true }),
  takethehit: c('Take It For Them', 'shaun', { guard: 6 }, 2, 'Four years of being told to. It turns out he was listening the whole time.', { price: 4, mind: true }),
  rally: c('On Me', 'shaun', { hit: 3, guard: 3 }, 2, 'He says it, and God help them, they are.', { price: 5, mind: true }),
  fourthq: c('Nothing Left But This', 'shaun', { hit: 3, low: 3 }, 1, 'He has only ever been any good when it was nearly over.', { price: 4, mind: true }),
  handoff: c('Let Somebody Else Carry It', 'shaun', { again: 'other', calm: 1 }, 1, 'The hardest thing anybody ever asked of him.', { price: 4, mind: true }),
  throughme: c('Eye Contact', 'shaun', { weaken: 4, hit: 1 }, 1, 'He looks at it the way he looks at a lineman. Nothing has ever looked at it before. It does not know what to do with its hands.', { price: 4, mind: true }),
  seatingchart: c('A Place For Everyone', 'mirlande', { guard: 3, draw: 1 }, 2, 'She counts the chairs. She counts them again. One chair is extra and she decides, tonight, that it is for a guest.', { price: 5, mind: true }),
  motion: c('All In Favour', 'mirlande', { gain: 3 }, 0, 'She does not ask who is opposed.', { res: true, price: 5, mind: true }),
  quorum: c('Still A Class', 'mirlande', { guardPerActed: 2 }, 2, 'Three is enough to make it official. Official things are harder to eat.', { price: 5, mind: true }),
  pointoforder: c('Out Of Order', 'mirlande', { strip: true, hit: 2 }, 1, 'There are rules. There have to be rules. She will read them to it until it sits down.', { price: 4, mind: true }),
  thelist: c('Presence Of Mind', 'mirlande', { calm: 2, draw: 1 }, 2, 'WATER. FOOD. WHO IS HURT. WHO IS MISSING. Her face goes very still, and ruled, like paper.', { price: 5, mind: true }),
  controlgroup: c('Control Group', 'nidal', { guard: 2, perBad: { guard: 2 } }, 0, 'One of them is fine. That is how you know what is happening to the other one. They would rather not say which they are.', { price: 4, mind: true }),
  hypothesis: c('Flash Of Insight', 'nidal', { expose: 2, hit: 1 }, 1, 'If it can be asked about, it has edges. If it has edges, it ends somewhere.', { price: 5, mind: true }),
  extracredit: c('Did The Reading', 'nidal', { drawNext: 2 }, 2, 'All of it. It was optional. It was never optional to them.', { price: 5, mind: true }),
  lightmeter: c('It Has A Number', 'nidal', { weaken: 3, steady: true }, 1, 'The dark has a number. Numbers can be argued with. They have argued with bigger ones.', { price: 4, mind: true }),
  checkedtwice: c('Certainty', 'nidal', { twice: true }, 3, 'Checked. Checked again. And a third time, for what happened to the pencil.', { price: 7, mind: true }),
  firstaid: c('Friendly Smile', 'sofia', { heal: 3, calm: 1 }, 2, 'It costs her nothing, she says. It is the only thing in this building that is the same as it was on Friday.', { price: 5, mind: true }),
  pyramid: c('Somebody Believes In You', 'sofia', { boost: 3 }, 1, 'Somebody always has to be on the bottom, holding. She never minded. She minded a little.', { price: 5, mind: true }),
  braveface: c('Brave Face', 'sofia', { heal: 2, gainPerBad: 1 }, 0, 'The smile is in front and the other thing is behind it, and she has decided which one is the lie.', { price: 4, mind: true }),
  spiritfingers: c('Say It Out Loud', 'sofia', { calm: 1, banish: true, clearAche: true }, 1, 'She says what it is, in a normal voice, as if it were a thing that could be said. It leaves her like birds.', { price: 4, mind: true }),
  cartwheel: c('Upside Down For A Second', 'sofia', { hit: 2, guard: 2 }, 1, 'For one second nothing is where it was, and nothing can find her.', { price: 5, mind: true }),
  lullaby: c('Lullaby', 'caleb', { weaken: 3, calm: 2 }, 2, 'Nobody sang it to him. He knows it anyway. That is the trouble with it.', { price: 5, mind: true, deep: true }),
  whatitsounds: c('The Long Way To Say His Name', 'caleb', { hit: 2, perBad: { hit: 2 } }, 1, 'He can hear it in the walls. There are stairs in the sound, going down.', { price: 5, mind: true, deep: true }),
  swallowit: c('Swallow It', 'caleb', { banish: true, heal: 3 }, 2, 'He has always been able to. He thought everybody could. It sits in his throat like a star that has gone out.', { price: 5, mind: true, deep: true }),
  inheritance: c('Inheritance', 'caleb', { burn: 5, mindCost: 1 }, 3, 'It was left to him. He did not ask what else was.', { price: 6, mind: true, deep: true }),
  thinplace: c('Thin Place', 'caleb', { hit: 4, pierce: true }, 2, 'There is a door in everything. He would rather not know where his is.', { price: 5, mind: true, deep: true }),

  // ---- what happens to be lying about in the room you are in. Cheap, and it shows.
  fire: c('Fire Extinguisher', 'any', { hit: 4, strip: true }, 1, 'IN CASE OF. This is a case of.', { price: 3, found: true }),
  change: c('Vending Machine Change', 'any', { gain: 2 }, 0, 'It kept the dollar and gave back more than the dollar. Do not think about that.', { res: true, price: 3, found: true }),
  trophy: c('Trophy', 'any', { hit: 7, once: true }, 1, 'REGIONAL CHAMPIONS 1987. Nobody alive remembers which sport.', { price: 2, found: true }),
  mop: c('Mop', 'any', { guard: 4 }, 1, 'The custodian has not been seen since Friday. The floor is very clean.', { price: 2, found: true }),
  yearbook: c('Yearbook', 'any', { draw: 2 }, 1, 'Somebody went through and scratched the faces out. They missed one. It is yours.', { price: 4, found: true }),
  chalk: c('Chalk Line', 'any', { weaken: 3, guard: 2 }, 1, 'Talia says it only works if you mean it. Mean it.', { price: 3, found: true }),
  balloon: c('Prom Balloon', 'any', { heal: 3, calm: 1, fade: true }, 0, 'It has not gone down since Friday. It is trying its best.', { price: 2, found: true }),
  camera: c('Disposable Camera', 'any', { weaken: 6, once: true }, 1, 'Twenty-four exposures. Twenty-three are of the prom committee.', { price: 2, found: true }),

  // ---- a clear head. These do one thing: they deal with what the school has put in your deck.
  // Used once and gone: things you find, and one thing you said.
  lighter: c('Lighter', 'any', { burn: 4, tear: 1, once: true }, 1, 'Somebody’s older brother’s. It has lit one cigarette, and a great many things that were easier to burn than to keep.', { price: 4, found: true }),
  firealarm: c('Fire Alarm', 'any', { weaken: 5, guard: 4, once: true }, 1, 'PULL DOWN. For four years you have wanted to. It is exactly as loud as you hoped.', { price: 3, found: true }),
  aidkit: c('First Aid Tin', 'any', { heal: 8, clearAche: true, once: true }, 1, 'Plasters, a sling, a leaflet about choking from 1989. Everything in it works once.', { price: 4, found: true }),
  flare: c('Road Flare', 'any', { hit: 6, burn: 4, once: true }, 1, 'From the driver’s ed car. Strike the cap. Point the other end at it.', { price: 4, found: true }),
  energy: c('Energy Drink', 'any', { gain: 3, once: true }, 0, 'Warm, and the colour of a highlighter. Your heart reads the label and agrees to everything.', { price: 2, found: true, res: true }),
  granola: c('Granola Bar', 'any', { gain: 1, heal: 2 }, 0, 'Oats and honey. Mostly the wrapper. It is the first thing all night that has been exactly what it said it was.', { price: 3, found: true, res: true }),
  // Nerve, and a little something with it. One each.
  grudge: c('Grudge', 'hunter', { gain: 1, hit: 2 }, 0, 'He has kept every one, in order, with dates. They burn very clean.', { price: 4, mind: true, res: true }),
  warmup: c('Warm-Up', 'shaun', { gain: 1, guard: 2 }, 0, 'The same eleven stretches since he was nine. His body starts without him.', { price: 4, mind: true, res: true }),
  nextitem: c('Next Item', 'mirlande', { gain: 1, draw: 1 }, 0, 'There is always a next item. That is the whole comfort of an agenda.', { price: 4, mind: true, res: true }),
  theory: c('Working Theory', 'nidal', { gain: 1, expose: 2 }, 0, 'Not proven. Not even likely. But it has one end they can get hold of, and that is where you pull.', { price: 4, mind: true, res: true }),
  kindness: c('Small Kindness', 'sofia', { gain: 1, heal: 2 }, 0, 'A paper cup of water, handed over without a word. It is astonishing what people will do next.', { price: 4, mind: true, res: true }),
  humming: c('Humming', 'caleb', { gain: 1, weaken: 2 }, 0, 'No tune you know. The room leans in to hear how it goes, and forgets for a moment what it was doing.', { price: 4, mind: true, res: true }),
  deepbreath: c('Deep Breath', 'any', { calm: 1, banishAll: true }, 0, 'In for four. Hold for four. Out for four. Your lungs are two bare trees and nothing is perched in them.', { price: 3, clear: true, mind: true }),
  nameit: c('Name It', 'any', { hit: 1, tear: 1 }, 1, 'You write one word on it. It is the right word. It gets smaller while you watch, the way they do when they know they have been seen.', { price: 6, clear: true, mind: true }),
  letgo: c('Let It Go', 'any', { calm: 1, tear: 1 }, 1, 'You open your hand. You had not known it was closed. Something leaves it, and goes toward the only light there is.', { price: 7, clear: true, mind: true }),

  // ---- keeping it together. Some of them take cards from you for good. These are for that, and for a deck that will not stay the same shape.
  holdonto: c('Hold On To It', 'any', { guard: 3, ward: 1 }, 1, 'Both hands. It is only a thing, you know that. It is yours, and tonight that is a great deal to be.', { price: 3, keep: true, mind: true }),
  makedo: c('Make Do', 'any', { tear: 1, draw: 2 }, 1, 'It was never going to be the plan. It is what there is. You put down the part that is not working and pick up whatever comes next.', { price: 6, keep: true, mind: true }),
  sparepencil: c('Spare Pencil', 'any', { gain: 1 }, 0, 'Somebody always asks to borrow one. You never get it back. That is what it is for.', { res: true, price: 1, found: true, keep: true, bait: true }),
  wallet: c('Wallet On A String', 'any', { guard: 2 }, 0, 'The oldest trick in the building. Something reaches for it. You are holding the other end.', { price: 3, found: true, keep: true, bait: true, whenTaken: { hit: 6 } }),
  lostfound: c('Lost Property Box', 'any', { reclaim: 1, once: true }, 1, 'One glove. A retainer. Eleven umbrellas. Everything anybody ever lost here is in it, if you are prepared to put your hand in.', { price: 3, found: true, keep: true }),
  forparts: c('Strip It For Parts', 'hunter', { tear: 1, tearPays: { gain: 3 } }, 1, 'Nothing in the shop is ever thrown out. It is taken apart, and the good bits go in a coffee can for the next thing.', { price: 6, mind: true }),
  downaman: c('Down A Man', 'shaun', { hit: 3, perGone: { hit: 2 } }, 1, 'They have played short before. You run the same plays. Everybody just has to be two people.', { price: 5, mind: true }),
  fortherecord: c('For The Record', 'mirlande', { ward: 9, draw: 1 }, 1, 'She writes down what everyone is holding, and the time. Things that have been minuted are much harder to lose.', { price: 4, mind: true }),
  requisition: c('Requisition Form', 'mirlande', { gain: 1, buyToHand: true }, 0, 'In triplicate. Signed by her, countersigned by her. It arrives the moment it is approved, which is unheard of.', { res: true, price: 4, mind: true }),
  scratchthat: c('Scratch That', 'nidal', { rehand: 1 }, 1, 'A clean line through all of it. Not erased: you should always be able to see what you got wrong. Then the next page.', { price: 4, mind: true }),
  whatsleft: c('Count Who Is Here', 'sofia', { heal: 2, perGone: { heal: 2 } }, 1, 'She does it out loud, on her fingers, every time. It is not about the number. It is about being counted.', { price: 4, mind: true }),
  itcamefor: c('What It Came For', 'caleb', { tear: 1, tearPays: { stun: 1 } }, 1, 'He holds one out, flat on his palm, the way you would for a horse. It takes it very gently. It forgets, for a moment, the rest of you.', { price: 6, mind: true, deep: true }),

  // ---- further down. These work. That is what is wrong with them.
  promise: c('A Promise', 'any', { calm: 3, once: true }, 0, 'You said you would get them home. You said it out loud, to somebody. It will hold a great deal of weight, exactly once.', { price: 4, clear: true, mind: true }),
  lookdirectly: c('Look Directly At It', 'any', { hit: 10, addBad: 'dread' }, 2, 'You are not supposed to. Every part of you that is older than language is telling you not to. You look, and it is the one that flinches, and you will never be alone in a room again.', { price: 4, deep: true, mind: true, risk: true }),
  scream: c('Scream', 'any', { weaken: 5, hit: 4, mindCost: 1 }, 2, 'It comes up from somewhere below the feet. Your mouth is only the place it gets out. It is wider than your mouth.', { price: 4, deep: true, mind: true, risk: true }),
  dissociate: c('Leave Your Body', 'any', { guard: 8, shortNext: 2 }, 2, 'You watch it happen to somebody sitting where you were sitting. There is a thread. You will have to come back down it, and it will take a while.', { price: 4, deep: true, mind: true, risk: true }),

  // ---- things people hand you
  letterman: c("Ryan's Jacket", 'any', { guard: 3, heal: 2 }, 0, 'He handed it over like it was a kidney. Do not get anything on it.', { kind: 'thing' }),
  nightlight: c("Nidal's Torch", 'any', { weaken: 2, draw: 1 }, 0, 'It is not much. It is more than the dark wants you to have.', { kind: 'thing' }),
  mixtape: c("Talia's Mixtape", 'any', { calm: 1, draw: 1 }, 0, 'Side A is for courage. Side B is the same songs, slower.', { kind: 'thing' }),
  pep: c("Charity's Blessing", 'any', { boost: 3 }, 0, 'Go, fight, win. Whatever. She will not say it twice.', { kind: 'thing' }),
  sparehand: c('Hall Pass, Signed', 'any', { gain: 3 }, 0, 'It says you are allowed to be here. Nothing here has read it.', { res: true, kind: 'thing' }),
  backbeat: c('The Fight Song', 'any', { hit: 2, third: 3 }, 0, 'It has never once been good and it is going round your head.', { kind: 'thing' }),
  tripod: c('Spare Tripod', 'any', { guard: 3, drawNext: 1 }, 0, 'If there is going to be a record, it can be a steady one.', { kind: 'thing' }),
  tiara: c('The Tiara', 'any', { guard: 5 }, 1, 'One gem is missing. It was like that when they announced her.', { kind: 'thing' }),
  whistle: c("Coach's Whistle", 'any', { hit: 3, weaken: 2 }, 0, 'Everything in this building still stops for it, for one second.', { kind: 'thing' }),
  stub: c('ADMIT ONE', 'any', { gain: 3 }, 0, 'CALEBELAC · HEIR. Somebody bought him a ticket.', { res: true, kind: 'thing' }),

  // ---- what the school puts in your deck. It stays until something takes it out.
  dread: c('Something Behind You', 'any', {}, 0, 'You have not turned round. You have decided, very reasonably, never to turn round again. It has a face. It is using your hair to hold on.', { kind: 'bad', cant: true, keepMind: 1, mind: true }),
  holdmusic: c('Intrusive Thought', 'any', { hit: 5, mindCost: 1 }, 0, 'It is not yours. It arrived fully formed, through the front of your head, and it would like to stay for dinner. It is, unfortunately, a very good idea.', { kind: 'bad', mind: true }),
  pinkslip: c('Guilt', 'any', { once: true }, 1, 'Something very large is pointing at you. All it wants is for somebody to stop and look at where it is pointing. It wants that very badly.', { kind: 'bad', keepHurt: 1, text: 'Face it: this card is Destroyed.', mind: true }),
  popquiz: c('Spiral', 'any', { self: 2, draw: 2 }, 0, 'Every question is about you. Every answer leads to the next question. The water goes round and you go with it, and the hole is the shape of your face.', { kind: 'bad', mind: true }),
  agony: c('Panic', 'any', { weaken: 4, hit: 3, mindCost: 1 }, 0, 'There is a bell in your chest and something is ringing it. There is no outside any more to compare it with.', { kind: 'bad', keepHurt: 3, keepFade: true, mind: true }),
  lethargy: c('Numb', 'any', { once: true }, 1, 'You could put your head down. Just for the period. You are made of wet sand and the tide is being very patient.', { kind: 'bad', text: 'Shake it off: this card is Destroyed.', mind: true }),
  dereal: c('None Of This Is Real', 'any', {}, 0, 'The room is a picture of a room. Somebody has torn a hole in it the shape of your face and you are looking through from the wrong side.', { kind: 'bad', cant: true, heldBlind: true, mind: true }),
  vertigo: c('Vertigo', 'any', {}, 0, 'You are standing on the edge of an eye. It is a long way down into the pupil. It has noticed that you are thinking about it.', { kind: 'bad', cant: true, keepShort: 1, keepFade: true, mind: true }),
  // Worn tape. Only for as long as the fight lasts.
  static: c('Static', 'any', {}, 0, 'Rewound once too often.', { kind: 'temp', cant: true, nothrow: true }),
  // Won from a boss, or come away with after getting through to somebody. Never on the Row. Each one leans on some other part of the game.
  keptcount: c('Kept Count', 'hunter', { hit: 3, hitPerBad: 2 }, 2, 'Every one of them, in order, with dates. He was always going to do something with the list.', { kind: 'prize', mind: true }),
  nothingleft: c('Nothing Left To Break', 'hunter', { hit: 2, hitPerLostMind: 1 }, 1, 'There is a point past which it stops being frightening and starts being useful. He found it in fourth grade.', { kind: 'prize', mind: true }),
  throughline: c('Through The Line', 'shaun', { hitGuard: true }, 2, 'Head down. Pads first. Everything he has been holding up, he brings with him.', { kind: 'prize', mind: true }),
  runitback: c('Run It Back', 'shaun', { replay: true }, 2, 'Same play. They know it is coming. It has never once mattered that they knew.', { kind: 'prize', mind: true }),
  unanimous: c('Unanimous', 'mirlande', { guard: 2, ifAll: { gain: 3, draw: 2 } }, 1, 'All in favour. She looks round the room until it is true.', { kind: 'prize', mind: true }),
  otherbusiness: c('Any Other Business', 'mirlande', { rerow: true, draw: 1 }, 1, 'The last item on every agenda, and the only one where anything has ever happened.', { kind: 'prize', mind: true }),
  samplesize: c('Sample Size', 'nidal', { weakenPerHand: 1 }, 1, 'One of anything is an anecdote. They like to have more of it in hand before they say what it is.', { kind: 'prize', mind: true }),
  replication: c('Replication', 'nidal', { freeBuy: true }, 2, 'If it happened once it was an accident. If you can make it happen again, it is yours.', { kind: 'prize', mind: true }),
  spotter: c('Spotter', 'sofia', { freeNext: true }, 0, 'Hands up, eyes on them, feet set. She does not get to do the trick. She gets to make the trick free.', { kind: 'prize', mind: true }),
  wholesquad: c('Whole Squad', 'sofia', { healPerActed: 2 }, 1, 'Nobody goes up alone. Nobody comes down alone either. That was the first rule and she wrote it.', { kind: 'prize', mind: true }),
  rewindnow: c('Rewind', 'caleb', { rewindFree: true, draw: 1 }, 1, 'He puts a finger on the spool and turns it back by hand. The tape does not seem to mind, when it is him.', { kind: 'prize', mind: true }),
  feedit: c('Feed It', 'caleb', { banishAll: true, burnPerBanished: 3 }, 1, 'Everything the school has put in your head, he hands back to it, lit.', { kind: 'prize', mind: true }),
};
// Which of them each student can win: two apiece.
export const prizes = { hunter: ['keptcount', 'nothingleft'], shaun: ['throughline', 'runitback'], mirlande: ['unanimous', 'otherbusiness'], nidal: ['samplesize', 'replication'], sofia: ['spotter', 'wholesquad'], caleb: ['rewindnow', 'feedit'] };
for (const [id, d] of Object.entries(cards)) { d.id = id; d.art ??= d.mind ? 'm-' + id : id; }

export const starters = {
  hunter: ['tireiron', 'shove', 'shortfuse'], shaun: ['tackle', 'shoveS', 'showingoff'], mirlande: ['delegate', 'brace', 'secondguess'],
  nidal: ['showwork', 'braceN', 'overthink'], sofia: ['peptalk', 'patch', 'holditin'], caleb: ['notmine', 'patchC', 'homesick'], shared: ['lunch', 'lunch'],
};
export const pools = {
  hunter: ['crowbar', 'standbehind', 'jumpstart', 'scrap', 'codysphoto', 'grudge', 'forparts'], shaun: ['takethehit', 'rally', 'fourthq', 'handoff', 'throughme', 'warmup', 'downaman'],
  mirlande: ['seatingchart', 'motion', 'quorum', 'pointoforder', 'thelist', 'nextitem', 'fortherecord', 'requisition'], nidal: ['controlgroup', 'hypothesis', 'extracredit', 'lightmeter', 'checkedtwice', 'theory', 'scratchthat'],
  sofia: ['firstaid', 'pyramid', 'braveface', 'spiritfingers', 'cartwheel', 'kindness', 'whatsleft'], caleb: ['lullaby', 'whatitsounds', 'swallowit', 'inheritance', 'thinplace', 'humming', 'itcamefor'],
  found: ['fire', 'change', 'trophy', 'mop', 'yearbook', 'chalk', 'balloon', 'camera', 'lighter', 'firealarm', 'aidkit', 'flare', 'energy', 'granola'],
  // The fourth place on the Row is usually something lying about. If the school has put something in your deck, it is more often a clear head; now and then it is something from further down.
  clear: ['deepbreath', 'nameit', 'letgo', 'promise'], deep: ['lookdirectly', 'scream', 'dissociate'],
  // Facing something that takes cards, it is as often a way of keeping them, or something to give it instead.
  kept: ['holdonto', 'makedo', 'sparepencil', 'wallet', 'lostfound'],
};
// What a creature leaves in your deck, by the picture it fights under: [which of its moves, which card]. Once a fight.
export const leavings = {
  megaphone: [2, 'pinkslip'], chaperone: [3, 'vertigo'], mammatus: [2, 'dereal'],
  pictureday: [1, 'lethargy'], promqueen: [1, 'agony'], usher: [1, 'dread'],
  hold: [2, 'holdmusic'], tardy: [0, 'pinkslip'], substitute: [1, 'popquiz'], principal: [1, 'dread'],
};

// What this creature will leave in your deck this fight, if anything: [which of its moves, which card].
const strays = ['pinkslip', 'lethargy', 'popquiz'], spared = ['charity', 'katzthing'];
export function dealsFor(foe, random = Math.random) {
  if (leavings[foe.art]) return leavings[foe.art];
  if (['elite', 'boss', 'memory'].includes(foe.kind) || spared.includes(foe.art) || random() >= tune.strayLeave) return null;
  return [Math.floor(random() * foe.moves.length), strays[Math.floor(random() * strays.length)]];
}

// Some of them take things, and you do not get them back. By the name of the move: [how many, where from].
// 'hand' is whatever you are still holding when the turn ends, so what you have acted is safe. 'deck' is the draw pile and the discards, and nothing you do with your hand helps.
// It only ever takes what is yours: what the school left in the deck is not something it wants back.
// Only in this version: the dice game reads the same creatures and does not know the word.
export const takings = {
  // the first floor: it is shown to you gently, and the weather does it properly
  'Asks to see your pass': [1, 'hand'], 'Checks the list': [1, 'hand'], 'Gathers': [1, 'deck'],
  // the second
  'No outside food': [1, 'hand'], 'Adult swim': [1, 'hand'], 'Develops you': [1, 'deck'], 'Curtsey': [1, 'hand'], 'Tears your ticket': [1, 'deck'],
  // the third
  'Puts you on hold': [1, 'hand'], 'Rewinds you': [1, 'deck'], 'Takes attendance': [1, 'hand'], 'Sends you to the office': [1, 'deck'], 'It is all on file': [1, 'deck'], 'A word with your parents': [1, 'hand'],
  // and what is under all of it
  'your name, said wrong': [1, 'deck'],
};
const withTakings = (foe) => (foe.moves.some((mv) => takings[mv.name] && !mv.take) ? { ...foe, moves: foe.moves.map((mv) => (takings[mv.name] && !mv.take ? { ...mv, take: takings[mv.name][0], from: takings[mv.name][1] } : mv)) } : foe);
export const foeTakes = (s) => s.foe.moves.some((mv) => mv.take);

// ---------------------------------------------------------------- one card
// A card in somebody's deck: { id, up } or, for something a person gave you in a scene, { own: { name, who, fx, keep, art } , up }.
export const defOf = (inst) => inst.own ?? cards[inst.id];
export const isBad = (inst) => ['bad', 'temp'].includes(defOf(inst).kind);
const mains = ['gain', 'hitAll', 'hit', 'guard', 'heal', 'calm', 'weaken', 'burn', 'expose', 'draw', 'nerve', 'boost', 'throws', 'drawNext', 'guardPerActed', 'thorn', 'cleanse', 'rehand', 'reclaim'];
export const mainOf = (d) => mains.find((k) => d.fx[k]);
// What the card does at its level: a Spark adds 1 to its main number, or to what it is worth kept if it cannot be acted.
export function eff(inst) {
  const d = defOf(inst), up = inst.up || 0, k = mainOf(d);
  return { fx: k ? { ...d.fx, [k]: d.fx[k] + up } : d.fx, cost: d.cost ?? 0 };
}
export const upCost = (inst) => (inst.up || 0) + 1;
export const canUp = (inst) => (inst.up || 0) < tune.maxUp && defOf(inst).kind !== 'bad' && defOf(inst).kind !== 'temp' && (defOf(inst).kind !== 'prize' || !!mainOf(defOf(inst)));
const N = (n) => '<b>' + n + '</b>';
export function actText(inst, boost = 0) {
  const d = defOf(inst), { fx } = eff(inst), who = owners[d.who]?.name ?? 'They', out = [];
  if (d.cant) out.push('Cannot be acted.');
  else if (d.text) out.push(d.text);
  else {
    const k = mainOf(d), v = (key) => fx[key] + (key === k ? boost : 0);
    if (fx.gain) out.push('Nerve ' + N('+' + v('gain')) + '.');
    if (fx.gainPerBad) out.push('Nerve ' + N('+' + fx.gainPerBad) + ' for each bad card in your hand.');
    if (fx.hitAll) out.push('Spend all your Nerve. One Hit for that much, plus ' + N(v('hitAll')) + '.');
    if (fx.hit) out.push('Hit ' + N(v('hit')) + (fx.pierce ? ' through Guard' : '') + '.');
    if (fx.hitPerBad) out.push(N('+' + fx.hitPerBad) + ' for each bad card in your deck.');
    if (fx.hitPerLostMind) out.push(N('+' + fx.hitPerLostMind) + ' for each point of Sanity you are missing.');
    if (fx.hitGuard) out.push('Hit for as much as you have Guard. You keep the Guard.');
    if (fx.replay) out.push('The last card acted this turn acts again: its numbers, in full, at no cost.');
    if (fx.guard) out.push('Guard ' + N(v('guard')) + '.');
    if (fx.guardPerActed) out.push('Guard ' + N(v('guardPerActed')) + ' for each of you who has acted.');
    if (fx.heal) out.push('Mend ' + N(v('heal')) + '.');
    if (fx.healPerActed) out.push('Mend ' + N(fx.healPerActed) + ' for each of you who has acted this turn.');
    if (fx.ifAll) out.push('If the other two have already acted this turn: Nerve ' + N('+' + fx.ifAll.gain) + ' and Draw ' + N(fx.ifAll.draw) + '.');
    if (fx.weakenPerHand) out.push('Daze ' + N(fx.weakenPerHand) + ' for each card left in your hand.');
    if (fx.freeNext) out.push('The next card another of you acts this turn costs nothing.');
    if (fx.freeBuy) out.push('The next card you buy this turn costs nothing.');
    if (fx.rerow) out.push('Everything on the Row is swapped for something else.');
    if (fx.rewindFree) out.push('The tape rewinds now: your discards go back into the deck, and no Static comes of it.');
    if (fx.calm) out.push('Sanity ' + N('+' + v('calm')) + '.');
    if (fx.steady) out.push('The next thing that would cost you Sanity this turn does not.');
    if (fx.mindCost) out.push('Sanity ' + N('−' + fx.mindCost) + '.');
    if (fx.weaken > 0) out.push('Daze ' + N(v('weaken')) + '.');
    if (fx.weaken < 0) out.push('Its next hit ' + N('+' + -fx.weaken) + '.');
    if (fx.burn) out.push('Burn ' + N(v('burn')) + '.');
    if (fx.expose) out.push('Open ' + N(v('expose')) + '.');
    if (fx.perBad?.hit) out.push(N('+' + fx.perBad.hit) + ' for each bad card in your hand.');
    if (fx.perBad?.guard) out.push(N('+' + fx.perBad.guard) + ' for each bad card in your hand.');
    if (fx.low) out.push(N('+' + fx.low) + ' at half health.');
    if (fx.third) out.push(N('+' + fx.third) + ' as the third card.');
    if (fx.strip) out.push('Its Guard is gone.');
    if (fx.self) out.push('You take ' + N(fx.self) + '.');
    if (fx.draw) out.push('Draw ' + N(v('draw')) + '.');
    if (fx.drawNext) out.push('Next hand ' + N('+' + v('drawNext')) + '.');
    if (fx.boost) out.push('Next card ' + N('+' + v('boost')) + '.');
    if (fx.twice) out.push('The next card acts twice.');
    if (fx.echo) out.push('The next card acts again at half strength.');
    if (fx.again === 'self') out.push(who + ' may act again.');
    if (fx.again === 'other') out.push('Another of you may act again.');
    if (fx.nerve) out.push('Nerve ' + N('+' + v('nerve')) + '.');
    if (fx.throws) out.push('Throws hit ' + N(v('throws')) + ' this turn.');
    if (fx.badNerve) out.push('Nerve ' + N('+' + fx.badNerve) + ' for each bad card in your hand.');
    if (fx.banish) out.push('Set aside ' + N(1) + ' bad card in your hand.');
    if (fx.banishAll) out.push('Set aside every bad card in your hand.');
    if (fx.burnPerBanished) out.push('Burn ' + N(fx.burnPerBanished) + ' for each.');
    if (fx.tear) out.push('Destroy ' + N(v('tear')) + (v('tear') === 1 ? ' card' : ' cards') + ' in your hand. You choose.');
    if (fx.tearPays?.gain) out.push('If you do: Nerve ' + N('+' + fx.tearPays.gain) + '.');
    if (fx.tearPays?.stun) out.push('If you do: it does nothing this turn.');
    if (fx.ward) out.push(fx.ward > 1 ? 'Protect all.' : 'Protect ' + N(1) + '.');
    if (fx.reclaim) out.push('The last ' + (v('reclaim') === 1 ? 'card' : N(v('reclaim')) + ' cards') + ' Destroyed this fight ' + (v('reclaim') === 1 ? 'returns' : 'return') + ' to your hand. Not bad cards. Not single-use cards.');
    if (fx.perGone?.hit) out.push(N('+' + fx.perGone.hit) + ' for each card Destroyed this fight, counting ' + tune.goneCap + ' at most. Not single-use cards.');
    if (fx.perGone?.heal) out.push(N('+' + fx.perGone.heal) + ' for each card Destroyed this fight, counting ' + tune.goneCap + ' at most. Not single-use cards.');
    if (fx.buyToHand) out.push('The next card you buy this turn comes straight to your hand.');
    if (fx.rehand) out.push('Discard your hand. Draw that many, plus ' + N(v('rehand')) + '.');
    if (fx.cleanse) out.push('Destroy ' + N(v('cleanse')) + ' bad ' + (v('cleanse') === 1 ? 'card' : 'cards') + ' in your hand.');
    if (fx.addBad) out.push('Add ' + N(cards[fx.addBad].name) + ' to your deck.');
    if (fx.shortNext) out.push('Next hand ' + N('−' + fx.shortNext) + '.');
    if (fx.clearAche) out.push('Ends your Ache.');
    if (fx.benchSelf) out.push(who + ' sits out next turn.');
    if (fx.addStatic) out.push('Add Static to your deck.');
    if (fx.once) out.push('Destroyed after use.');
    if (fx.fade) out.push('Set aside after use.');
  }
  if (d.bait) out.push('Bait.');
  if (d.whenTaken?.hit) out.push('When it Destroys this: Hit ' + N(d.whenTaken.hit) + '.');
  if (d.keepHurt) out.push('In hand at end of turn: you take ' + N(d.keepHurt) + '.');
  if (d.keepHeal) out.push('In hand at end of turn: Mend ' + N(d.keepHeal) + '.');
  if (d.keepCalm) out.push('In hand at end of turn: Sanity ' + N('+' + d.keepCalm) + '.');
  if (d.keepMind) out.push('In hand at end of turn: Sanity ' + N('−' + d.keepMind) + '.');
  if (d.heldFoe) out.push('While in hand: its hits ' + N('+' + d.heldFoe) + '.');
  if (d.heldBlind) out.push('While in hand: you cannot see what it will do next.');
  if (d.keepShort) out.push('In hand at end of turn: next hand ' + N('−' + d.keepShort) + '.');
  if (d.keepFade) out.push('Then Set aside.');
  return out.join(' ');
}
// What a card does, at a glance: one or two words with a number. The rest is in the pop-up.
const glances = [['gain', 'NERVE', 'nerve', '+'], ['hitAll', 'HIT NERVE', 'hit', '+'], ['tear', 'DESTROY', 'clear'], ['hit', 'HIT', 'hit'], ['guard', 'GUARD', 'guard'], ['guardPerActed', 'GUARD', 'guard', '×'], ['heal', 'MEND', 'heal'], ['calm', 'SANITY', 'calm', '+'], ['weaken', 'DAZE', 'mind'], ['burn', 'BURN', 'hit'], ['expose', 'OPEN', 'mind'], ['draw', 'DRAW', 'mind'], ['drawNext', 'NEXT HAND', 'mind', '+'],
  ['nerve', 'NERVE', 'nerve', '+'], ['boost', 'NEXT CARD', 'mind', '+'], ['throws', 'THROWS', 'hit'], ['thorn', 'HITS BACK', 'hit']];
export function glance(inst, boost = 0) {
  const d = defOf(inst), { fx } = eff(inst), k = mainOf(d), out = [];
  if (d.cant) return { chips: [['DEAD WEIGHT', '', 'cant']], more: !!(d.keepHurt || d.keepHeal || d.keepCalm || d.keepMind || d.heldFoe || d.heldBlind || d.keepShort), cost: !!(d.keepHurt || d.keepMind) };
  for (const [key, word, cls, sign] of glances) if (fx[key] > 0) out.push([word, (sign === '+' ? '+' : sign === '×' ? '×' : '') + (fx[key] + (key === k ? boost : 0)), cls]);
  if (fx.hitGuard) out.push(['HIT', '= GUARD', 'hit']);
  if (fx.replay) out.push(['LAST CARD', 'AGAIN', 'mind']);
  if (fx.healPerActed) out.push(['MEND', '×' + fx.healPerActed, 'heal']);
  if (fx.weakenPerHand) out.push(['DAZE', '× HAND', 'mind']);
  if (fx.freeNext) out.push(['NEXT CARD', 'FREE', 'mind']);
  if (fx.freeBuy) out.push(['NEXT BUY', 'FREE', 'nerve']);
  if (fx.rerow) out.push(['NEW ROW', '', 'nerve']);
  if (fx.rewindFree) out.push(['REWIND', '', 'mind']);
  if (fx.twice) out.push(['NEXT CARD', '×2', 'mind']);
  if (fx.echo) out.push(['NEXT CARD', '+½', 'mind']);
  if (fx.again) out.push(['AGAIN', '', 'mind']);
  if (fx.steady) out.push(['STEADY', '', 'calm']);
  if (fx.cleanse) out.push(['DESTROY', (fx.cleanse + (k === 'cleanse' ? boost : 0)) + ' BAD', 'clear']);
  if (fx.banish || fx.banishAll) out.push(['SET ASIDE', fx.banishAll ? 'ALL BAD' : '1 BAD', 'clear']);
  if (fx.ward) out.push(['PROTECT', fx.ward > 1 ? 'ALL' : '1', 'clear']);
  if (fx.reclaim) out.push(['RETURN', String(fx.reclaim + (k === 'reclaim' ? boost : 0)), 'clear']);
  if (fx.rehand) out.push(['NEW HAND', '+' + (fx.rehand + (k === 'rehand' ? boost : 0)), 'mind']);
  if (fx.buyToHand) out.push(['BUY TO HAND', '', 'nerve']);
  if (fx.strip && out.length < 2) out.push(['BREAK GUARD', '', 'hit']);
  if (d.text && !out.length) out.push([d.kind === 'bad' ? 'FACE IT' : 'USE', '', 'clear']);
  const extra = out.length > 2 || !!(fx.self || fx.benchSelf || fx.addStatic || fx.addBad || fx.shortNext || fx.once || fx.fade || fx.pierce || fx.perBad || fx.low || fx.third || fx.hitPerBad || fx.hitPerLostMind || fx.ifAll || fx.burnPerBanished || fx.badNerve || fx.clearAche || fx.mindCost || fx.gainPerBad || fx.weaken < 0 || (fx.strip && out.length >= 2) || d.keepHurt || d.keepHeal || d.keepMind || fx.perGone || fx.tearPays || d.bait);
  return { chips: out.slice(0, 2), more: extra, cost: !!(fx.self || fx.benchSelf || fx.addStatic || fx.addBad || fx.shortNext || fx.mindCost || fx.weaken < 0 || d.keepHurt || d.keepMind) };
}
const escq = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
export const artOf = (d) => (d.art?.startsWith('cast:') ? './assets/isometric/tape/cast/' + d.art.slice(5) + '.webp' : './assets/isometric/tape/cards/' + d.art + '.webp');
// One card as a button. opts: { cls, attrs, price (on the Row: what it costs to buy), boost, full (rules text), say (rules and flavour) }
export const costText = (inst) => { const d = defOf(inst); return d.res || d.cant ? '' : (d.cost ?? 0) ? '◆ ' + d.cost : 'FREE'; };
export function cardHTML(inst, opts = {}) {
  const d = defOf(inst), up = inst.up || 0, g = glance(inst, opts.boost ?? 0);
  const look = escq(JSON.stringify(inst.own ? { own: inst.own, up } : { id: inst.id, up }));
  return '<button type="button" class="tcard who-' + d.who + (isBad(inst) ? ' bad' : '') + (d.res ? ' res' : '') + (d.kind === 'story' ? ' story' : '') + (d.mind ? ' mind' : '') + (d.risk ? ' risk' : '') + (d.clear ? ' clear' : '') + (d.cant ? ' cant' : '') + (up ? ' up' : '') + ' ' + (opts.cls ?? '') + '" ' + (opts.attrs ?? '') +
    ' data-look="' + look + '" style="--who:' + (owners[d.who]?.colour ?? '#e9e0c9') + (opts.style ? ';' + opts.style : '') + '" aria-label="' + escq(d.name + '. ' + actText(inst).replace(/<[^>]+>/g, '') + (d.res || d.cant ? '' : ' Costs ' + (d.cost ?? 0) + ' Nerve.') + (opts.price != null ? ' ' + opts.price + ' Nerve to buy.' : '')) + '">' +
    '<span class="tc-art' + (d.art?.startsWith('cast:') ? ' face' : '') + '" style="background-image:url(' + artOf(d) + ')"></span>' +
    '<b class="tc-name">' + escq(d.name) + (up ? ' <i class="tc-ups">' + '✦'.repeat(up) + '</i>' : '') + '</b>' +
    (opts.full || opts.say ? '<span class="tc-act">' + actText(inst, opts.boost ?? 0) + '</span>' +
      (opts.say ? '<span class="tc-say">' + escq(d.say ?? '') + '</span>' : '')
      : '<span class="tc-chips">' + g.chips.map(([word, n, cls]) => '<i class="g-' + cls + '">' + icon(chipIcon[word]) + word + (n !== '' ? ' <b>' + n + '</b>' : '') + '</i>').join('') + (g.more ? '<i class="g-more' + (g.cost ? ' cost' : '') + '" title="There is more to it">' + (g.cost ? '!' : '+') + '</i>' : '') + '</span>') +
    '<span class="tc-foot"><i class="tc-who' + (opts.by ? ' picked' : '') + '">' + escq(d.res ? 'Resource' : opts.by ? '→ ' + opts.by : owners[d.who]?.name ?? '') + '</i>' + (costText(inst) && (opts.price == null || !opts.noCost) ? '<i class="tc-cost' + (d.cost ? '' : ' free') + '">' + costText(inst) + '</i>' : '') + (opts.price != null ? '<i class="tc-buy">BUY <b>' + opts.price + '</b></i>' : '') + '</span>' +
    '</button>';
}
// The keywords. Each thing that can happen has one name, and this is the only place that says what the name means.
export const KW = {
  destroy: ['Destroy', 'Removed from your deck permanently. A destroyed card does not come back when the fight ends.'],
  aside: ['Set aside', 'Out of your deck for this fight only. It is back when the fight ends.'],
  discard: ['Discard', 'To the discard pile. It returns to the deck at the next rewind.'],
  protect: ['Protect', 'This turn it cannot destroy that many of your cards. Protect all: it cannot destroy any.'],
  bait: ['Bait', 'When it destroys a card from your hand or your deck, it destroys Bait from there first.'],
  guard: ['Guard', 'Comes off its next hit. Gone when the turn ends.'],
  daze: ['Daze', 'Its next hit is that much weaker.'],
  open: ['Open', 'Next turn, every hit on it lands that much harder.'],
  burn: ['Burn', 'Damage to it at the end of each turn: that much, then one less each turn until it is out. Its Guard takes the Burn first.'],
  ache: ['Ache', 'Damage to you at the end of every turn, the same amount each time, straight through your Guard. It does not fade: it lasts until Mend eases it, a card ends it, or the fight is over.'],
  sanity: ['Sanity', 'The second bar, ' + tune.mindMax + ' points. At nothing, something comes to look at you.'],
  bad: ['Bad card', 'Added to your deck by something else. It stays from fight to fight until it is destroyed.'],
  static: ['Static', 'A bad card for this fight only. The tape adds one each time it rewinds after the first.'],
  through: ['Through guard', 'Its Guard does not stop this.'],
  next: ['Next card', 'Spent on the next card anybody acts this turn.'],
  half: ['Half strength', 'The card happens once in full, then its numbers happen again at half, rounded down and never less than 1.'],
  again: ['Again', 'Each of you acts one card a turn. This lets one of you act a second.'],
  nexthand: ['Next hand', 'A hand is ' + tune.hand + ' cards. This changes the next one.'],
};
// The cards a card names: what it adds to your deck, or what it turns into. For showing beside it.
export function refsOf(inst) {
  const d = defOf(inst), { fx } = eff(inst), out = [];
  const add = (id) => { if (id && cards[id] && !out.includes(id)) out.push(id); };
  if (fx.addBad) add(typeof fx.addBad === 'string' ? fx.addBad : 'dread');
  if (fx.addStatic) add('static');
  if (d.faced) add(d.faced);
  return out.map((id) => ({ id, up: 0 }));
}
// How many cards of Static are in the deck now (they can be set aside or destroyed, and then they are not).
export const staticCount = (s) => [...s.pile, ...s.discard, ...s.played, ...s.hand].filter((x) => x.id === 'static').length;
// Which keywords a card uses, in the order they matter.
export function keywords(inst) {
  const d = defOf(inst), { fx } = eff(inst), out = [];
  const has = (k) => { if (!out.includes(k)) out.push(k); };
  if (fx.tear || fx.cleanse || fx.once || fx.ward || fx.reclaim || fx.perGone || d.bait || d.whenTaken) has('destroy');
  if (fx.ward) has('protect');
  if (d.bait) has('bait');
  if (fx.banish || fx.banishAll || fx.fade || d.keepFade) has('aside');
  if (fx.rehand) has('discard');
  if (fx.guard || fx.guardPerActed || fx.hitGuard) has('guard');
  if (fx.weaken > 0 || fx.weakenPerHand) has('daze');
  if (fx.expose) has('open');
  if (fx.burn || fx.burnPerBanished) has('burn');
  if (fx.clearAche) has('ache');
  if (fx.pierce) has('through');
  if (fx.boost || fx.twice || fx.echo) has('next');
  if (fx.echo) has('half');
  if (fx.again) has('again');
  if (fx.shortNext || fx.drawNext || d.keepShort) has('nexthand');
  if (fx.calm || fx.steady || fx.mindCost || d.keepCalm || d.keepMind || fx.hitPerLostMind) has('sanity');
  if (fx.addBad || fx.gainPerBad || fx.badNerve || fx.perBad || fx.hitPerBad || fx.cleanse || fx.banish || fx.banishAll || d.kind === 'bad') has('bad');
  if (fx.addStatic || fx.rewindFree || d.kind === 'temp') has('static');
  return out;
}
// The same, as lines for a pop-up: only the words somebody might not know yet.
export const kwIcon = { destroy: 'destroy', aside: 'aside', discard: 'discard', protect: 'protect', bait: 'bait', guard: 'guard', daze: 'daze', open: 'open', burn: 'burn', ache: 'ache', sanity: 'sanity', bad: 'bad', static: 'static', through: 'through', next: 'next', half: 'half', again: 'again', nexthand: 'nexthand' };
export const keywordLines = (inst, skip = ['guard', 'sanity', 'through', 'half']) => keywords(inst).filter((k) => !skip.includes(k)).map((k) => icon(kwIcon[k]) + '<b>' + KW[k][0] + '</b> ' + KW[k][1]);
// What the words on a card mean, for the long look.
export function glossary(inst) {
  const d = defOf(inst), out = keywords(inst).map((k) => KW[k].slice());
  const at = out.findIndex(([k]) => k === 'Destroy');
  if (at >= 0 && (eff(inst).fx.ward || eff(inst).fx.reclaim || eff(inst).fx.perGone || d.bait)) out.splice(at + 1, 0, ['When it destroys a card', 'You can see it coming. From your hand means whatever is still in your hand when the turn ends, so a card you have acted is safe. From your deck means the draw pile and the discards. It never destroys a bad card, and it will not destroy your last ' + tune.takeFloor + '.']);
  out.push(['Nerve', d.res ? 'Playing a resource card costs nothing and uses nobody’s turn. Its Nerve goes into one pool that pays for acting cards and for buying them, and what is not spent carries over to the next turn.' : 'One pool, filled by resource cards. It pays for acting cards and for buying them. What is not spent carries over, so it can be saved for something big.']);
  if (d.kind === 'bad') out.push(['Getting rid of it', tune.removeCost + ' Sparks destroy it. So do Name It and Let It Go. Deep Breath, Say It Out Loud and Swallow It set it aside for a fight.']);
  return out;
}

// ---------------------------------------------------------------- a deck
export const starterCards = () => Object.fromEntries(Object.entries(starters).map(([who, ids]) => [who, ids.map((id) => ({ id, up: 0 }))]));
// The deck that goes out of the door: the three who went, and what belongs to all of you.
export const deckFor = (all, party) => [...party.flatMap((id) => all[id] ?? []), ...(all.shared ?? [])];
// A new face from a dice-era scene, turned into a card somebody keeps.
export function storyCard(name, who, face) {
  const fx = {};
  for (const [k, v] of Object.entries(face)) {
    if (k === 'mend') fx.heal = v; else if (k === 'daze') fx.weaken = v; else if (k === 'encore') fx.echo = true; else if (k === 'thorn') fx.thorn = v; else fx[k] = v;
  }
  return { own: { name, who, fx, cost: 1, kind: 'story', art: 'cast:' + who, say: 'Something somebody said to you, kept.' }, up: 0 };
}
export const newRow = (party) => [...party.map((slot) => ({ slot, id: null })), { slot: 'found', id: null }];
export function refill(row, random = Math.random, fresh = false, bad = false, takes = false) {
  for (const r of row) {
    if (r.id && !(fresh && r.slot === 'found')) continue;
    const roll = random(), from = r.slot !== 'found' ? r.slot : takes && random() < tune.keepOffer ? 'kept' : bad && roll < 0.6 ? 'clear' : roll > 0.85 ? 'deep' : 'found';
    const pool = pools[from].filter((id) => !row.some((x) => x.id === id));
    r.id = pool[Math.floor(random() * pool.length)] ?? null;
  }
  return row;
}

// ---------------------------------------------------------------- a fight
const shuffle = (list, random) => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// spec: { foe, hp, maxHP, party, deck, row, guard, practice, deals: [moveIndex, cardId], first, random, shortFirst, mind, mindMax, room }
export function newFight(spec) {
  const random = spec.random ?? Math.random, foe = spec.practice || spec.noTakes ? spec.foe : withTakings(spec.foe);
  const s = {
    foe, random, party: spec.party.slice(), turn: 0, hp: spec.hp, maxHP: spec.maxHP, scale: 1,
    foeHP: foe.hp, foeMax: foe.hp, foeGuard: foe.armor ?? 0, bonus: spec.practice ? 0 : spec.sting ?? (['elite', 'boss'].includes(foe.kind) ? tune.stingBig : tune.sting), known: false, charge: 0,
    at: spec.practice ? 0 : spec.first ?? Math.floor(random() * foe.moves.length),
    opening: spec.guard ?? 0, burn: 0, ache: 0, veil: 0, hideAbove: foe.shroud ? foe.hp - Math.max(1, Math.round(foe.hp * foe.shroud)) : 0,
    pile: shuffle(spec.deck, random), hand: [], discard: [], played: [], aside: [], gone: [], added: [], bought: [], taken: [], lostLog: [], destroyedN: 0, ward: 0, stun: 0,
    row: spec.row ?? newRow(spec.party), noRow: !!spec.noRow, rewinds: 0, statics: 0, deals: spec.deals ?? null, dealtOut: false,
    seats: Object.fromEntries(spec.party.map((id) => [id, { acted: 0, allow: 1, benched: false }])),
    benchNext: [], drawNext: (spec.shortFirst ? -1 : 0) + (spec.gift?.hand ?? 0), snag: 0, exposeNext: 0, exposed: 0, log: [], rewound: false,
    mind: spec.mind ?? null, mindMax: spec.mind == null ? 0 : spec.mindMax ?? tune.mindMax, room: spec.room ?? 99,
    // One pool. Resource cards fill it; acting a card and buying a card both spend it; what is left carries over.
    nerve: (spec.nerve ?? tune.startNerve) + (spec.gift?.nerve ?? 0), pendingTear: 0, stall: !!spec.stall, double: !!spec.double, rounds: spec.rounds || 0, also: null, alsoLast: false, anyBy: new Map(), haunts: spec.haunts && spec.party.includes(spec.haunts) ? spec.haunts : null,
  };
  startTurn(s, true);
  if (spec.gift?.boost) s.boost = spec.gift.boost;
  return s;
}
export const blind = (s) => s.hand.some((x) => defOf(x).heldBlind);
export const hidden = (s) => s.veil > 0 || (s.hideAbove > 0 && s.foeHP > s.hideAbove) || blind(s);
// What a boss may do on top of its move.
// Small, and only ever for itself: a little guard or a little mending, so that it lasts longer. It never does anything to you.
export const alsos = [
  { name: 'puts up a little guard', guard: 3, tip: 'Guard 3 on it, as well as what it was going to do.' },
  { name: 'gets its breath back', heal: 2, tip: 'It mends 2, as well as what it was going to do.' },
];
// How likely a dragging fight is, this turn, to put something in your hand.
export const stallRisk = (s) => { if (!s.stall) return 0; const from = tune.stallFrom[s.foe.kind] ?? tune.stallFrom.fight; return s.turn + 1 < from ? 0 : Math.min(0.9, (s.turn + 2 - from) * tune.stallStep); };
const stallCards = ['pinkslip', 'lethargy', 'popquiz', 'holdmusic'];
export function intent(s) {
  const move = s.foe.moves[s.at % s.foe.moves.length], loops = Math.floor(s.turn / s.foe.moves.length);
  return { ...move, dmg: move.dmg ? move.dmg + s.bonus + s.charge + (s.foe.grows ? loops * s.foe.grows : 0) : 0 };
}
// How much Ache one of its moves leaves. Ache used to fade by one a turn; now that it stays, a dose is half what it was.
export const acheOf = (move) => (move.dot ? Math.ceil(move.dot / 2) : 0);
function hurt(s, n) {
  const d = Math.min(s.foeHP, Math.max(0, n));
  s.foeHP -= d;
  s.dealtTurn += d;
  if (s.veil) s.veil = Math.max(0, s.veil - d);
  return d;
}
function rewind(s) {
  s.rewinds++;
  s.rewound = true;
  s.pile = shuffle(s.discard, s.random);
  s.discard = [];
  // The first one is free. After that the tape starts to show it.
  if (s.rewinds > tune.freeRewinds) { s.pile.splice(Math.floor(s.random() * (s.pile.length + 1)), 0, { id: 'static', up: 0 }); s.statics++; }
}
function draw(s, n) {
  let got = 0;
  for (let k = 0; k < n; k++) {
    if (s.hand.length >= tune.handMax) break;
    if (!s.pile.length) { if (!s.discard.length) break; rewind(s); }
    s.hand.push(s.pile.pop());
    got++;
  }
  return got;
}
function startTurn(s, first = false) {
  for (const id of s.party) s.seats[id] = { acted: 0, allow: 1, benched: s.benchNext.includes(id), frozen: s.frozeNext === id };
  s.benchNext = [];
  s.frozeNext = null;
  s.anyBy = new Map();
  s.also = null;
  if (s.double && !first && !s.alsoLast && s.turn >= 2 && s.random() < tune.bossAlso) s.also = alsos[Math.floor(s.random() * alsos.length)];
  s.alsoLast = !!s.also;
  Object.assign(s, { guard: first ? s.opening : 0, weaken: 0, thorn: 0, boost: 0, twice: false, echo: false, steady: false, bonusActs: 0, bonusBy: null, extraUsed: false, actedCount: 0, dealtTurn: 0, exposed: s.exposeNext, exposeNext: 0, rewound: false, pendingTear: 0, last: null, freeNext: null, freeBuy: false, ward: 0, buyToHand: false, tearPays: null });
  refill(s.row, s.random, false, [...s.pile, ...s.hand, ...s.discard].some((x) => defOf(x).kind === 'bad'), foeTakes(s));
  const n = Math.min(tune.handMax, Math.max(3, tune.hand + s.drawNext - s.snag));
  s.drawNext = 0;
  s.snag = 0;
  draw(s, n);
}
export const badHeld = (s) => s.hand.filter(isBad).length;
export const badDeck = (s) => [...s.pile, ...s.hand, ...s.discard, ...s.played].filter(isBad).length;
export const nerve = (s) => s.nerve;
export const costOf = (inst) => defOf(inst).cost ?? 0;
// Whose turn a card would use: its owner's, or for a card that is anybody's, whoever is free with the least else to do.
function seatFor(s, i) {
  const d = defOf(s.hand[i]);
  const free = (id) => { const seat = s.seats[id]; return seat && !seat.benched && (seat.acted < seat.allow || (seat.acted >= 1 && s.bonusActs > 0 && s.bonusBy !== id && !s.extraUsed)); };
  if (d.who !== 'any') return s.party.includes(d.who) && free(d.who) ? d.who : null;
  // Anybody's card goes to one of whoever is free, at random. The choice holds while that one stays free, so the card says who before you click.
  const open = s.party.filter(free), inst = s.hand[i];
  s.anyBy ??= new Map();
  if (!open.includes(s.anyBy.get(inst))) { if (open.length) s.anyBy.set(inst, open[Math.floor(s.random() * open.length)]); else s.anyBy.delete(inst); }
  return s.anyBy.get(inst) ?? null;
}
// Can this card be played now, and if not, why not. Resource cards cost nothing and use nobody's turn.
export function can(s, i) {
  if (s.over) return { ok: false, why: 'over' };
  const inst = s.hand[i], d = inst && defOf(inst);
  if (!d) return { ok: false, why: 'none' };
  if (s.pendingTear) return { ok: false, why: 'tear' };
  if (d.cant) return { ok: false, why: 'cant' };
  if (d.res) return { ok: true, res: true, by: s.party.includes(d.who) ? d.who : null, cost: 0 };
  const by = seatFor(s, i), cost = s.freeNext && by && by !== s.freeNext ? 0 : costOf(inst);
  if (!by) return { ok: false, why: d.who !== 'any' && !s.party.includes(d.who) ? 'away' : d.who !== 'any' && s.seats[d.who]?.benched ? 'benched' : 'acted', who: d.who };
  if (cost > s.nerve) return { ok: false, why: 'nerve', need: cost, by };
  return { ok: true, by, cost };
}
export const whoActs = (s, i) => { const c = can(s, i); return c.ok ? c.by ?? 'any' : null; };
// Sanity goes. If something is holding it steady, that goes first. If there is none left, the body pays.
export function loseMind(s, n, out = {}) {
  if (s.mind == null || n <= 0) return 0;
  if (s.steady) { s.steady = false; out.steadied = true; return 0; }
  const take = Math.min(s.mind, n), over = n - take;
  s.mind -= take;
  out.mindLost = (out.mindLost ?? 0) + take;
  if (over > 0) { const r = Math.min(Math.max(0, s.hp - 1), over * tune.mindOverflow); if (!s.preventHpLoss?.()) s.hp -= r; out.mindHurt = (out.mindHurt ?? 0) + r; }
  return take;
}
const calmMind = (s, n, out) => { if (s.mind == null) return; const g = Math.min(s.mindMax - s.mind, n); s.mind += g; out.calmed = (out.calmed ?? 0) + g; };
function strike(s, n, pierce, out) {
  n = Math.max(0, n);
  const blocked = pierce ? 0 : Math.min(s.foeGuard, n);
  s.foeGuard -= blocked;
  out.blocked += blocked;
  out.dealt += hurt(s, n - blocked);
}
function apply(s, fx, inst, by, out, boost) {
  const d = defOf(inst), k = mainOf(d), v = (key) => (fx[key] ?? 0) + (key === k ? boost : 0), bad = badHeld(s);
  if (fx.gain) { s.nerve += v('gain'); out.gained = (out.gained ?? 0) + v('gain'); }
  if (fx.gainPerBad && bad) { s.nerve += fx.gainPerBad * bad; out.gained = (out.gained ?? 0) + fx.gainPerBad * bad; }
  if (fx.strip) { s.foeGuard = 0; s.charge = 0; }
  if (fx.hitAll) { const all = s.nerve; s.nerve = 0; out.spentAll = all; strike(s, all + v('hitAll') + s.exposed, false, out); }
  if (fx.rewindFree) { s.pile = shuffle([...s.pile, ...s.discard], s.random); s.discard = []; out.rewoundFree = true; }
  if (fx.hitGuard) strike(s, s.guard + s.exposed, false, out);
  if (fx.replay && s.last) { out.replayed = s.last.inst; apply(s, s.last.fx, s.last.inst, by, out, 0); }
  if (fx.hit) strike(s, v('hit') + s.exposed + (fx.perGone?.hit ?? 0) * goneCount(s) + (fx.hitPerBad ?? 0) * badDeck(s) + (fx.hitPerLostMind && s.mind != null ? fx.hitPerLostMind * Math.max(0, s.mindMax - s.mind) : 0) + (fx.perBad?.hit ?? 0) * bad + (fx.low && s.hp * 2 <= s.maxHP ? fx.low : 0) + (fx.third && s.actedCount === 2 ? fx.third : 0), fx.pierce, out);
  if (fx.guard) { const g = v('guard') + (fx.perBad?.guard ?? 0) * bad; s.guard += g; out.guard += g; }
  if (fx.guardPerActed) { const g = v('guardPerActed') * (s.party.filter((id) => s.seats[id].acted > 0).length); s.guard += g; out.guard += g; }
  if (fx.heal) { const more = (fx.perGone?.heal ?? 0) * goneCount(s), h = Math.min(s.maxHP - s.hp, v('heal') + more); s.hp += h; out.healed += h; const ease = Math.min(s.ache, v('heal')); s.ache -= ease; out.eased += ease; }
  if (fx.healPerActed) { const n = fx.healPerActed * s.party.filter((id) => s.seats[id].acted > 0).length, h = Math.min(s.maxHP - s.hp, n); s.hp += h; out.healed += h; const ease = Math.min(s.ache, n); s.ache -= ease; out.eased += ease; }
  if (fx.ifAll && by && s.party.every((id) => id === by || s.seats[id].acted > 0)) { out.allIn = true; apply(s, fx.ifAll, inst, by, out, 0); }
  if (fx.weakenPerHand) { const w = fx.weakenPerHand * s.hand.length; s.weaken += w; out.weakened += w; }
  if (fx.freeNext && by) s.freeNext = by;
  if (fx.freeBuy) s.freeBuy = true;
  if (fx.rerow) { rerow(s); out.rerow = true; }
  if (fx.weaken) { s.weaken += v('weaken'); out.weakened += v('weaken'); }
  if (fx.calm) calmMind(s, v('calm'), out);
  if (fx.steady) s.steady = true;
  if (fx.mindCost) loseMind(s, fx.mindCost, out);
  if (fx.burn) { s.burn += v('burn'); out.burn = s.burn; }
  if (fx.expose) s.exposeNext += v('expose');
  if (fx.thorn) s.thorn += v('thorn');
  if (fx.self) { const r = Math.min(s.hp - 1, fx.self); if (!s.preventHpLoss?.()) s.hp -= r; out.recoil += r; }
  if (fx.draw) out.drew += draw(s, v('draw'));
  if (fx.drawNext) s.drawNext += v('drawNext');
  if (fx.boost) s.boost += v('boost');
  if (fx.twice) s.twice = true;
  if (fx.echo) s.echo = true;
  if (fx.again === 'self' && !s.extraUsed && by) s.seats[by].allow = 2;
  if (fx.again === 'other' && !s.extraUsed) { s.bonusActs = 1; s.bonusBy = by; }
  if (fx.benchSelf && by) s.benchNext.push(by);
  if (fx.clearAche) s.ache = 0;
  if (fx.banish) { const j = s.hand.findIndex(isBad); if (j >= 0) { const [gone] = s.hand.splice(j, 1); s.aside.push(gone); out.banished = gone; } }
  if (fx.addStatic) { s.discard.push({ id: 'static', up: 0 }); s.statics++; }
  if (fx.banishAll) { out.banishedAll = s.hand.filter(isBad); s.hand = s.hand.filter((x) => !isBad(x)); s.aside.push(...out.banishedAll); if (fx.burnPerBanished && out.banishedAll.length) { s.burn += fx.burnPerBanished * out.banishedAll.length; out.burn = s.burn; } }
  if (fx.cleanse) for (let n = v('cleanse'); n > 0; n--) { const j = s.hand.findIndex((x) => defOf(x).kind === 'bad') >= 0 ? s.hand.findIndex((x) => defOf(x).kind === 'bad') : s.hand.findIndex(isBad); if (j < 0) break; const [gone] = s.hand.splice(j, 1); if (defOf(gone).kind === 'bad') s.gone.push(gone); if (defOf(gone).kind !== 'temp') s.destroyedN++; (out.cleansed ??= []).push(gone); }
  if (fx.addBad) { const inst2 = { id: fx.addBad, up: 0 }; s.discard.push(inst2); s.added.push(inst2); out.took = inst2; }
  if (fx.shortNext) s.snag += fx.shortNext;
  if (fx.ward) { s.ward += fx.ward; out.warding = s.ward; }
  if (fx.buyToHand) s.buyToHand = true;
  if (fx.rehand) { const n = s.hand.length; s.discard.push(...s.hand); s.hand = []; out.drew += draw(s, n + v('rehand')); out.rehanded = n; }
  if (fx.reclaim) for (let n = v('reclaim'); n > 0; n--) { const back = giveBack(s); if (!back) break; (out.reclaimed ??= []).push(back); }
  if (fx.tear && s.hand.length) { s.pendingTear += v('tear'); out.tearing = s.pendingTear; if (fx.tearPays) s.tearPays = fx.tearPays; }
}
// A card of yours has gone for good this fight, by their doing or yours. Kept in order, so the last of them can be had back.
function lose(s, inst, how) {
  const b = s.bought.find((x) => x.inst === inst), added = s.added.includes(inst);
  if (b) { s.bought = s.bought.filter((x) => x.inst !== inst); s.boughtCount = s.bought.length; s.room++; }
  if (added) s.added = s.added.filter((x) => x !== inst);
  if (!b && !added && defOf(inst).kind !== 'temp') s.gone.push(inst);
  if (defOf(inst).kind !== 'temp') { s.lostLog.push({ inst, how, bought: b ?? null, added }); s.destroyedN++; }
}
// How many cards have been destroyed this fight, as far as the cards that count them are concerned.
export const goneCount = (s) => Math.min(tune.goneCap, s.destroyedN ?? 0);
// The last of your own cards to go comes back into your hand. What the school left does not come back.
function giveBack(s) {
  for (let k = s.lostLog.length - 1; k >= 0; k--) {
    const e = s.lostLog[k];
    if (isBad(e.inst)) continue;
    s.lostLog.splice(k, 1);
    s.gone = s.gone.filter((x) => x !== e.inst); s.taken = s.taken.filter((x) => x !== e.inst);
    if (e.bought) { s.bought.push(e.bought); s.boughtCount = s.bought.length; s.room--; }
    if (s.hand.length >= tune.handMax) s.discard.push(e.inst); else s.hand.push(e.inst);
    return e.inst;
  }
  return null;
}
// It takes cards from you: n of them, from your hand or from the rest of the deck. Bait goes first. Returns what went.
export function takeCards(s, n, from, out = {}) {
  const lost = [];
  for (let k = 0; k < n; k++) {
    if (s.ward > 0) { s.ward--; out.warded = (out.warded ?? 0) + 1; continue; }
    const mine = [...s.pile, ...s.hand, ...s.discard, ...s.played].filter((x) => !isBad(x)).length;
    const zone = (from === 'deck' ? [...s.pile, ...s.discard] : s.hand).filter((x) => !isBad(x) && (defOf(x).bait || mine > tune.takeFloor));
    if (!zone.length) { out.tookNothing = true; break; }
    const bait = zone.filter((x) => defOf(x).bait), pool = bait.length ? bait : zone, inst = pool[Math.floor(s.random() * pool.length)];
    for (const list of [s.pile, s.hand, s.discard]) { const j = list.indexOf(inst); if (j >= 0) { list.splice(j, 1); break; } }
    lose(s, inst, 'taken'); s.taken.push(inst); lost.push(inst);
    const trap = defOf(inst).whenTaken;
    if (trap?.hit && s.foeHP) out.trapped = (out.trapped ?? 0) + hurt(s, Math.max(0, trap.hit - s.foeGuard));
  }
  if (lost.length) out.lostCards = lost;
  return lost;
}
// Play a card: a resource card for its Nerve, or anything else for its cost and one of your three turns. Returns what happened, or null.
export function act(s, i) {
  const c = can(s, i);
  if (!c.ok) return null;
  const inst = s.hand[i], d = defOf(inst), { fx } = eff(inst);
  const out = { by: c.by, inst, res: !!c.res, paid: c.cost, dealt: 0, blocked: 0, healed: 0, eased: 0, recoil: 0, guard: 0, weakened: 0, drew: 0, banished: null, twice: false };
  s.hand.splice(i, 1);
  if (c.res) apply(s, fx, inst, c.by, out, 0);
  else {
    const seat = s.seats[c.by];
    s.nerve -= c.cost;
    if (seat.acted >= 1) { s.extraUsed = true; if (!(seat.allow > seat.acted)) s.bonusActs = 0; }
    seat.acted++;
    const was = { boost: s.boost, twice: s.twice, echo: s.echo };
    // What the last card set up is spent on this one, unless this one is only setting up the next.
    const plain = !(fx.boost || fx.twice || fx.echo) || fx.hit || fx.guard || fx.heal;
    if (plain) { s.boost = 0; s.twice = false; s.echo = false; }
    const times = plain && was.twice ? 2 : 1;
    out.twice = times === 2;
    for (let t = 0; t < times; t++) apply(s, fx, inst, c.by, out, plain ? was.boost : 0);
    // An encore: the card's numbers once more at half strength. Nothing else about it repeats, and nothing it costs you.
    if (plain && was.echo) { const half = halved(fx); if (Object.keys(half).length) { apply(s, half, inst, c.by, out, 0); out.echo = true; } }
    if (!fx.replay) s.last = { inst, fx: halved(fx, 1) };
    if (s.freeNext && c.by !== s.freeNext) s.freeNext = null;
    s.actedCount++;
  }
  // A single-use card that has been used is gone, but it is not counted as destroyed and nothing brings it back.
  if (fx.once) { s.gone.push(inst); out.gone = true; } else if (fx.fade) s.aside.push(inst); else s.played.push(inst);
  out.won = s.foeHP === 0;
  return out;
}
// Half of a card: its numbers, rounded down, never less than 1.
const halves = ['hit', 'guard', 'heal', 'weaken', 'calm', 'burn', 'expose', 'thorn', 'draw', 'drawNext'];
export function halved(fx, part = 0.5) {
  const out = {};
  for (const k of halves) if (fx[k] > 0) out[k] = Math.max(1, Math.floor(fx[k] * part));
  if (fx.hitAll != null) out.hit = Math.max(1, Math.floor(fx.hitAll * part));
  if (out.hit && fx.pierce) out.pierce = true;
  return out;
}
// After a card that tears one out: which card in your hand goes for good. -1 to tear nothing.
export function tear(s, i) {
  if (!s.pendingTear) return null;
  if (i < 0 || !s.hand[i]) { s.pendingTear = 0; s.tearPays = null; return { inst: null }; }
  const [inst] = s.hand.splice(i, 1);
  s.pendingTear = s.hand.length ? s.pendingTear - 1 : 0;
  lose(s, inst, 'torn');
  // Some cards are paid for what is torn out.
  const paid = {}, pays = s.tearPays;
  if (pays?.gain) { s.nerve += pays.gain; paid.gain = pays.gain; }
  if (pays?.stun) { s.stun = 1; paid.stun = true; }
  if (!s.pendingTear) s.tearPays = null;
  return { inst, paid };
}
export const priceOf = (slot) => (slot?.id ? cards[slot.id].price : null);
// What it would cost right now, which is nothing if something has made the next one free.
export const buyPrice = (s, slot) => (slot?.id ? (s.freeBuy ? 0 : cards[slot.id].price) : null);
const deckBadNow = (s) => [...s.pile, ...s.hand, ...s.discard].some((x) => defOf(x).kind === 'bad');
// One card on the Row is taken away and something else put there. Returns what changed, or null.
export function rotateRow(s, k) {
  const filled = s.row.map((r, j) => j).filter((j) => s.row[j].id);
  if (!filled.length) return null;
  const j = k ?? filled[Math.floor(s.random() * filled.length)], r = s.row[j], was = r.id;
  const roll = s.random(), from = r.slot !== 'found' ? r.slot : foeTakes(s) && s.random() < tune.keepOffer ? 'kept' : deckBadNow(s) && roll < 0.6 ? 'clear' : roll > 0.85 ? 'deep' : 'found';
  const pool = pools[from].filter((id) => id !== was && !s.row.some((x) => x.id === id));
  if (!pool.length) return null;
  r.id = pool[Math.floor(s.random() * pool.length)];
  return { k: j, was, now: r.id };
}
// All of it at once.
export function rerow(s) { return s.row.map((r, j) => (r.id ? rotateRow(s, j) : null)).filter(Boolean); }
// Buy a card from the Row, now, out of the same pool. It goes to the discard and is yours from then on.
export function buy(s, k) {
  if (s.noRow) return null;
  const slot = s.row[k], price = buyPrice(s, slot);
  if (price == null || price > s.nerve || s.room <= 0 || s.pendingTear) return null;
  s.freeBuy = false;
  const inst = { id: slot.id, up: 0 };
  s.nerve -= price;
  s.room--;
  const toHand = s.buyToHand && s.hand.length < tune.handMax;
  if (toHand) { s.hand.push(inst); s.buyToHand = false; } else s.discard.push(inst);
  s.bought.push({ inst, slot: slot.slot });
  s.boughtCount = s.bought.length;
  const was = { ...slot };
  slot.id = null;
  return { inst, slot: was, price, toHand };
}
// The turn ends: what is still in your hand does what it does to you, the creature has its go, and you draw again. Nerve stays.
export function endTurn(s) {
  const out = { nerve: s.nerve, kept: s.hand.slice(), burned: 0, taken: 0, thorned: 0, ached: 0, aching: 0, benched: null, snagged: 0, veiled: 0, revealed: false, left: null, keptHurt: 0, keptHeal: 0, move: null, dealt: s.dealtTurn, won: false, lost: false };
  const was = hidden(s);
  s.pendingTear = 0;
  let held = 0;
  for (const inst of s.hand.slice()) {
    const d = defOf(inst);
    if (d.keepHurt) { const r = Math.min(s.hp - 1, d.keepHurt); if (!s.preventHpLoss?.()) s.hp -= r; out.keptHurt += r; if (d.keepFade) { s.hand.splice(s.hand.indexOf(inst), 1); s.aside.push(inst); } }
    if (d.keepMind) loseMind(s, d.keepMind, out);
    if (d.keepShort) { s.snag += d.keepShort; if (d.keepFade && s.hand.includes(inst)) { s.hand.splice(s.hand.indexOf(inst), 1); s.aside.push(inst); } }
    held += d.heldFoe ?? 0;
  }
  // Burn: its Guard takes it first, what is left gets through, and then the fire is one lower.
  if (s.foeHP && s.burn) { const eaten = Math.min(s.foeGuard, s.burn); s.foeGuard -= eaten; out.burnBlocked = eaten; out.burned = hurt(s, s.burn - eaten); s.burn--; }
  // Something was held out to it, and it took that instead of its turn.
  if (s.stun && s.foeHP && s.hp > 0) {
    s.stun = 0; out.stunned = intent(s);
    if (tune.rowTurns) out.rotated = rotateRow(s);
    s.at++; s.turn++;
  } else if (s.foeHP && s.hp > 0) {
    const move = intent(s);
    out.move = move;
    if (move.dmg) {
      const soft = Math.max(0, move.dmg + held - s.weaken);
      out.taken = move.pierce ? soft : Math.max(0, soft - s.guard);
      if (!s.preventHpLoss?.()) s.hp = Math.max(0, s.hp - out.taken);
      if (s.thorn) out.thorned = hurt(s, s.thorn);
    }
    if (move.mind && s.foeHP && s.hp > 0) { const o = {}; loseMind(s, 1, o); out.moveMind = o.mindLost ?? 0; out.moveSteadied = !!o.steadied; out.mindHurt = (out.mindHurt ?? 0) + (o.mindHurt ?? 0); }
    if (s.ache && s.foeHP && s.hp > 0) { out.ached = Math.min(Math.max(0, s.hp - 1), s.ache); if (!s.preventHpLoss?.()) s.hp -= out.ached; }
    if (s.foeHP && s.hp > 0) {
      if (move.dot) out.aching = s.ache = Math.min(tune.acheCap, s.ache + acheOf(move));
      if (move.jam) { out.benched = s.party[Math.floor(s.random() * s.party.length)]; s.benchNext.push(out.benched); }
      // Something that means too much to one of you: that one cannot act next turn. Nobody else is troubled by it.
      if (move.freeze && s.haunts && !s.benchNext.includes(s.haunts)) { out.frozen = s.frozeNext = s.haunts; s.benchNext.push(s.haunts); }
      if (move.guard) s.foeGuard += move.guard;
      if (move.heal) s.foeHP = Math.min(s.foeMax, s.foeHP + move.heal);
      if (move.veil) out.veiled = s.veil = Math.max(2, move.veil);
      if (move.snag) { out.snagged = move.snag; s.snag += move.snag; }
      // Some of them take a card, and that is the last you see of it.
      if (move.take) takeCards(s, move.take, move.from, out);
      s.charge = move.charge ? s.charge + move.charge : move.dmg ? 0 : s.charge;
      // Some of them leave something with you. It goes home in your pocket.
      if (s.deals && !s.dealtOut && s.at % s.foe.moves.length === s.deals[0]) {
        const inst = { id: s.deals[1], up: 0 };
        s.dealtOut = true; s.discard.push(inst); s.added.push(inst); out.left = inst;
      }
      // The Row moves on: one of what was on offer is gone, and something else is there.
      if (tune.rowTurns) out.rotated = rotateRow(s);
      // A boss, now and then, does a second thing.
      if (s.also) { const a = s.also; if (a.guard) s.foeGuard += a.guard; if (a.heal) s.foeHP = Math.min(s.foeMax, s.foeHP + a.heal); if (a.snag) { out.snagged += a.snag; s.snag += a.snag; } if (a.veil) out.veiled = s.veil = Math.max(2, a.veil); out.also = a; }
      // It has gone on too long: the longer it goes, the likelier that it gets into your hand. What arrives is yours to keep.
      if (s.random() < stallRisk(s)) { const inst = { id: stallCards[Math.floor(s.random() * stallCards.length)], up: 0 }; s.added.push(inst); out.stalled = inst; s.arriving = inst; }
      s.at++;
      s.turn++;
    }
  }
  out.dealt = s.dealtTurn;
  out.revealed = was && !hidden(s) && !out.veiled && s.foeHP > 0;
  out.won = s.foeHP === 0 && s.hp > 0;
  out.lost = s.hp === 0;
  // Broken up after so many turns, whoever is ahead.
  out.called = !out.won && !out.lost && s.rounds > 0 && s.turn >= s.rounds;
  if (out.called) s.over = true;
  if (!out.won && !out.lost) {
    s.discard.push(...s.played, ...s.hand);
    s.played = []; s.hand = [];
    startTurn(s);
    if (s.arriving) { if (s.hand.length >= tune.handMax) s.discard.push(s.hand.pop()); s.hand.push(s.arriving); s.arriving = null; }
    out.rewound = s.rewound;
  }
  return out;
}
// Once a turn, for a point of Luck: put the hand back and draw again.
export function redraw(s) {
  s.discard.push(...s.hand);
  const n = s.hand.length;
  s.hand = [];
  s.rewound = false;
  draw(s, n);
  return s.rewound;
}
export function spoils(s) {
  return { bought: s.bought, left: s.added, gone: s.gone, taken: s.taken, row: s.row };
}

// ---------------------------------------------------------------- playing it without a person (tests, and the automatic player)
const deckBad = (s) => [...s.pile, ...s.hand, ...s.discard, ...s.played].filter((x) => defOf(x).kind === 'bad').length;
const drawback = (fx) => !!(fx.self || fx.benchSelf || fx.mindCost || fx.weaken < 0);
export function autoMove(s) {
  // Something is being torn out: what the school left first, then the weakest thing you walked in with.
  if (s.pendingTear) {
    let j = s.hand.findIndex((x) => defOf(x).kind === 'bad');
    if (j < 0) j = s.hand.findIndex((x) => defOf(x).kind === 'starter' && defOf(x).res && (defOf(x).fx.gain ?? 0) <= 1);
    if (j < 0) j = s.hand.findIndex((x) => defOf(x).kind === 'starter' && !defOf(x).res && costOf(x) === 0);
    return { tear: j };
  }
  // Money first, if it costs nothing to take.
  for (let i = 0; i < s.hand.length; i++) { const c = can(s, i); if (c.ok && c.res && !drawback(eff(s.hand[i]).fx)) return { act: i }; }
  const move = hidden(s) ? { dmg: 5 } : intent(s), threat = Math.max(0, (move.dmg || 0) - s.weaken - s.guard), missing = s.maxHP - s.hp, bad = badHeld(s);
  const worth = (inst) => {
    const d = defOf(inst), fx = eff(inst).fx;
    const hitN = (fx.hitGuard ? s.guard + s.exposed : 0) + (fx.hit ? fx.hit + s.boost + s.exposed + (fx.perGone?.hit ?? 0) * goneCount(s) + (fx.hitPerBad ?? 0) * badDeck(s) + (fx.hitPerLostMind && s.mind != null ? fx.hitPerLostMind * (s.mindMax - s.mind) : 0) + (fx.perBad?.hit ?? 0) * bad + (fx.low && s.hp * 2 <= s.maxHP ? fx.low : 0) : 0) + (fx.hitAll ? s.nerve + fx.hitAll + s.exposed : 0);
    return Math.min(hitN, s.foeHP + (fx.pierce ? 0 : s.foeGuard)) * (hitN >= s.foeHP + s.foeGuard ? 3 : 1) +
      Math.min((fx.guard ?? 0) + (fx.perBad?.guard ?? 0) * bad + (fx.guardPerActed ?? 0) * 2 + Math.max(0, fx.weaken ?? 0), threat) * 1.1 +
      Math.min((fx.heal ?? 0) + (fx.perGone?.heal ?? 0) * goneCount(s), missing) * 0.8 + (fx.ward && move.take && !s.ward ? 4.5 : 0) + (fx.reclaim && s.lostLog.some((e) => !isBad(e.inst)) ? 4 : fx.reclaim ? -3 : 0) + (fx.rehand ? bad * 1.2 - 0.6 : 0) +
      (fx.tearPays?.gain ? (bad ? 2.5 : 0.4) : 0) + (fx.tearPays?.stun ? (threat >= 6 && s.hand.length > 1 ? threat * 0.9 : -2) : 0) + (fx.burn ?? 0) * 1.5 + (fx.expose ?? 0) * 1.1 + ((fx.draw ?? 0) + (fx.drawNext ?? 0)) * 1.0 + (fx.boost ?? 0) * 0.7 + (fx.twice ? 2 : 0) + (fx.echo ? 1.2 : 0) + (fx.again ? 1.2 : 0) +
      Math.min(fx.calm ?? 0, s.mind == null ? 0 : s.mindMax - s.mind) * 1.3 + (fx.steady && move.mind ? 1.6 : 0) - (fx.mindCost ?? 0) * (s.mind != null && s.mind <= 3 ? 3 : 1.2) +
      (fx.strip && s.foeGuard ? s.foeGuard * 0.8 : 0) + (fx.banish && bad ? 1.5 : 0) + (fx.banishAll ? bad * 1.4 : 0) + (fx.cleanse ? Math.min(fx.cleanse, bad) * 3 : 0) + (fx.tear ? (bad ? 3 : 1.2) : 0) + (fx.gainPerBad ?? 0) * bad * 0.5 - (fx.addBad ? 2.5 : 0) - (fx.shortNext ?? 0) * 0.9 +
      (fx.replay ? (s.last ? 3.5 : -5) : 0) + (fx.ifAll && s.party.every((id) => id === d.who || s.seats[id].acted > 0) ? 5 : 0) + Math.min((fx.weakenPerHand ?? 0) * (s.hand.length - 1), threat) * 1.1 + (fx.freeNext ? 0.8 : 0) + (fx.freeBuy ? 1 : 0) + (fx.rerow ? 0.3 : 0) + (fx.rewindFree ? 0.4 : 0) +
      Math.min((fx.healPerActed ?? 0) * (s.party.filter((id) => s.seats[id].acted > 0).length + 1), missing) * 0.8 + (fx.burnPerBanished ?? 0) * bad * 1.5 +
      (fx.once && d.kind === 'bad' ? 2 : 0) - (fx.self ?? 0) * 1.0 - (fx.benchSelf ? 2.2 : 0) - (fx.addStatic ? 0.6 : 0) - (fx.hitAll && hitN < s.foeHP + s.foeGuard && s.nerve < 4 ? 6 : fx.hitAll ? s.nerve * 0.5 : 0);
  };
  let best = null, short = null;
  s.hand.forEach((inst, i) => {
    const d = defOf(inst);
    if (d.res || d.cant) return;
    // Anybody's card takes the turn of whoever it lands on, so somebody playing with care acts their own cards first.
    const c = can(s, i), v = worth(inst) - costOf(inst) * 0.35 + (d.who !== 'any' ? 2.5 : 0);
    if (c.ok && (!best || v > best.v)) best = { v, i };
    else if (c.why === 'nerve' && (!short || v > short.v)) short = { v, i, need: c.need };
  });
  // Something worth doing is out of reach: take the money that hurts, if that is what it takes.
  if (short && short.v > 1.5 && (!best || short.v > best.v + 1)) {
    for (let i = 0; i < s.hand.length; i++) { const c = can(s, i), fx = eff(s.hand[i]).fx; if (c.ok && c.res && s.nerve + (fx.gain ?? 0) >= short.need && !(fx.mindCost && s.mind != null && s.mind <= 3)) return { act: i }; }
  }
  if (best && best.v > 0.35) return { act: best.i };
  // What is worth buying with what is left: the dearest thing it can afford, a way of tearing cards out if the deck needs one, nothing from further down.
  if (s.room > 0 && !s.noRow) {
    const want = (slot) => (cards[slot.id].risk ? -1 : cards[slot.id].clear ? (deckBad(s) ? 20 : cards[slot.id].fx.tear ? 5.5 : -1) : priceOf(slot));
    let k = null;
    s.row.forEach((slot, j) => { const p = buyPrice(s, slot); if (p != null && p <= s.nerve && want(slot) > 0 && (k == null || want(slot) > want(s.row[k]))) k = j; });
    if (k != null) return { buy: k };
  }
  return { end: true };
}
export function simulate(spec, limit = 60) {
  const s = newFight(spec);
  for (let guard = 0; guard < 4000; guard++) {
    const m = autoMove(s);
    if (m.tear != null) { tear(s, m.tear); continue; }
    if (m.buy != null) { if (!buy(s, m.buy)) return { won: false, hp: s.hp, turns: s.turn, stuck: true, s }; continue; }
    if (m.end) { const out = endTurn(s); if (out.won || out.lost || s.turn >= limit) return { won: out.won, hp: s.hp, turns: s.turn + 1, rewinds: s.rewinds, s }; continue; }
    const out = act(s, m.act);
    if (!out) return { won: false, hp: s.hp, turns: s.turn, stuck: true, s };
    if (out.won) return { won: true, hp: s.hp, turns: s.turn + 1, rewinds: s.rewinds, s };
  }
  return { won: false, hp: s.hp, turns: s.turn, s };
}

// Shown small on the title, so it is plain which copy a browser is running.
export const build = '29 DEC · WIDE · ICONS · 6';
