// Gambles for SCHOOL DRAFT 1: things around the school you can try your luck
// on. Each is keyed by the 3D prop it lives in (see riso-props.mjs), plus
// `remains`, offered over whatever you have just beaten. The odds are never
// shown. They lean the player's way to begin with, lean further when somebody
// who likes you knows the thing in question, and lean back when that same
// somebody is on the outs with you.
//
// friends / sour: { resident: the line the player is shown }.
// win / lose: { text, then what happens }: supplies, hp (lost), heal, spark,
//   boon { rerolls | guard } for the next fight, study 'boss' (this wing's).
import { rng } from './riso-school.mjs';

// How often a chance comes up at all: the share of dressed rooms with a live
// prop each night, and the share of enemy kinds per wing whose remains are
// worth a look.
export const often = { prop: 0.22, remains: 0.3 };
export const odds = { base: 0.58, friend: 0.77, sour: 0.42 };
// The stage asks through this which room has something live in it; the social
// code, which keeps the night's state, answers.
export const bridge = { at: null };

export const gambles = {
  vending: { title: 'Exact change', verb: 'Reach into the tray',
    look: 'The machine has taken money from four graduating classes and returned a snack to none of them. Something is wedged in the tray.',
    friends: { chet: 'Chet showed you where to kick it first.' }, sour: { chet: 'You remember what you said to Chet. The lunch line talks, and the machine is on the lunch line.' },
    win: { text: 'It lets go. A fistful of things other people paid for.', supplies: 4 },
    lose: { text: 'It lets go of nothing and keeps a little of you.', hp: 2 } },
  lockers: { title: 'A locker, ajar', verb: 'Open it',
    look: 'One locker is open by the width of a finger. It is breathing, slightly.',
    friends: { posey: 'Posey told you which ones are only lost property.' },
    win: { text: 'Gym shorts, a mixtape, and under them somebody’s entire junior year in loose change.', supplies: 5 },
    lose: { text: 'It has more room than you would think, and it takes some of your things to prove it.', supplies: -3 } },
  punch: { title: 'The punch', verb: 'Drink a cup',
    look: 'It is the colour of a bruise and it has been “just made” since 1996.',
    friends: { vesper: 'Vesper told you which ladle is safe. She was annoyed to know.' }, sour: { vesper: 'Vesper watches you pick up the wrong ladle and says nothing at all.' },
    win: { text: 'It tastes like a school dance going well. You feel better than you have a right to.', heal: 4 },
    lose: { text: 'It tastes like the gym floor. Some of it is still moving.', hp: 2 } },
  jukebox: { title: 'The jukebox', verb: 'Pick a song',
    look: 'Every title card says the same song. One of them is lying.',
    friends: { sully: 'Sully told you which button sticks.', dez: 'Something taps the glass over one button, twice, in time. You take the hint.' },
    win: { text: 'The right song. You will walk into the next fight in step.', boon: { rerolls: 1 } },
    lose: { text: 'It eats the coin and plays the bell.', supplies: -2 } },
  dj: { title: 'The decks', verb: 'Request a song',
    look: 'Nobody is at the decks. The request slip is already filled in, in your handwriting.',
    friends: { dez: 'The fader moves on its own. Dez has the booth tonight.', sully: 'Sully wrote the set list. He told you which track is the good one.' },
    win: { text: 'Your song. You will walk into the next fight in step.', boon: { rerolls: 1 } },
    lose: { text: 'Feedback. All of it, at once, at you.', hp: 2 } },
  fountain: { title: 'Drinking fountain', verb: 'Take a drink',
    look: 'It runs before you touch it. The water is very cold and only a little pink.',
    friends: { rina: 'Rina tested it this week. She tests everything.', cal: 'Cal says the left one is fine. He would know water.' },
    win: { text: 'It is water. Tonight that counts as a result.', heal: 3 },
    lose: { text: 'That was not water.', hp: 2 } },
  trophy: { title: 'Trophy case', verb: 'Take the good one',
    look: 'PARTICIPANT, forty times. One cup at the back says something else.',
    friends: { tibby: 'Tibby won half of these. She told you which one bites.', bo: 'Bo ran for that cup. He says it is lighter than it looks.', cal: 'Cal has thirty of these. He told you the trick with the catch.' },
    win: { text: 'It comes away clean. You carry it like a shield, because that is what it is now.', boon: { guard: 3 } },
    lose: { text: 'One of the participants takes it personally.', hp: 2 } },
  plinth: { title: 'The plinth', verb: 'Lift the cup',
    look: 'MOST LIKELY TO ______. The plate is blank. The cup is heavy, and it is lit from nowhere.',
    friends: { tibby: 'Tibby polished this one. She told you where the weight is.', cal: 'Cal has stood on this plinth. He told you which way it tips.', bo: 'Bo says lift with your legs. He was very serious about it.' },
    win: { text: 'It comes up easily. Something rattles inside it, and it is yours.', boon: { guard: 3 }, supplies: 2 },
    lose: { text: 'The plate fills itself in. You would rather not say with what. The cup stays.', hp: 2 } },
  oven: { title: 'The oven is on', verb: 'Try what is inside',
    look: 'Nobody has opened it since the bake sale began. The timer says four minutes. It has said four minutes for some time.',
    friends: { iggy: 'Iggy labelled the trays. You know which batch got nervous.' }, sour: { iggy: 'Iggy would have told you which tray. You did not leave things in a place where he would.' },
    win: { text: 'A corner piece, still warm, thirty years later.', heal: 5 },
    lose: { text: 'It was a decoy. The oven keeps a little of your sleeve.', hp: 3 } },
  boiler: { title: 'A valve', verb: 'Turn it',
    look: 'One valve has a tag on it. The tag says DO NOT, and then the rest has rusted away.',
    friends: { iggy: 'Iggy says left is hot and right is hotter. You turn it left.', chet: 'Chet has skated every pipe down here. He told you which one sings.' },
    win: { text: 'Warm air, the first all night. You stand in it for a minute.', heal: 4 },
    lose: { text: 'Steam. A great deal of it, and all at your height.', hp: 3 } },
  plants: { title: 'Cuttings', verb: 'Take a cutting',
    look: 'One plant on the bench is doing better than the others. It turns to look at you.',
    friends: { petra: 'Petra labelled the bench in ’98. The label on this one says “will share.”', iggy: 'Iggy’s sprinklers keep this bench alive. It likes anyone who smells of his kitchen.' }, sour: { petra: 'Petra relabelled the bench this week. Yours says “do not encourage.”' },
    win: { text: 'It lets you. In the soil where it stood there is one bright seed, and the seed is not a seed.', spark: 1 },
    lose: { text: 'It was not doing well. It was doing it on purpose.', hp: 2 } },
  roses: { title: 'Black roses', verb: 'Pick one',
    look: 'They grew through the floor. Each one is turned toward the gym.',
    friends: { vesper: 'Vesper presses these in the zine. She showed you how to hold one.' },
    win: { text: 'It comes away without complaint. You feel steadier with it in your lapel.', heal: 3 },
    lose: { text: 'It was mostly thorn.', hp: 2 } },
  filing: { title: 'Your file', verb: 'Read it',
    look: 'There is a drawer with your name on it. It is thicker than one night can explain.',
    friends: { greer: 'Greer left the drawer unlocked. They would call that a clerical error.' }, sour: { greer: 'Greer has filed something new under your name. It is not a commendation.' },
    win: { text: 'Paper-clipped to the last page, where an attendance star would go: something bright.', spark: 1 },
    lose: { text: 'A fine for an overdue something, payable now. The drawer takes it out of your pockets itself.', supplies: -3 } },
  tvcart: { title: 'The tape', verb: 'Rewind it',
    look: 'The screen shows this room, from above, a few seconds ago. There is a tape in the machine.',
    friends: { dez: 'The tracking fixes itself. Dez is good with this cart.', atlas: 'Atlas catalogued these tapes. He told you which one is tonight.' },
    win: { text: 'You watch yourself lose to the thing behind the bell door, forty times. You take notes.', study: 'boss' },
    lose: { text: 'Static, loud enough to feel in your teeth.', hp: 2 } },
  trays: { title: 'The developing tray', verb: 'Wait for it',
    look: 'A photograph is coming up in the tray. It has not decided what of.',
    friends: { dru: 'Dru showed you how long to leave it, with her hand over yours.' }, sour: { dru: 'Dru would have told you when to pull it. You are on your own with the clock.' },
    win: { text: 'It is the thing behind the bell door, mid-swing, with its weak side to the camera. You keep the print.', study: 'boss' },
    lose: { text: 'It comes up as you, from behind, in this room. The fumes do the rest.', hp: 2 } },
  shelf: { title: 'Unlabelled flasks', verb: 'Mix two',
    look: 'Forty flasks, no labels. Two of them are warm.',
    friends: { petra: 'Petra labelled these for you, in pencil, and then denied it.' }, sour: { petra: 'There were pencil labels on these. Somebody has rubbed them out, thoroughly.' },
    win: { text: 'It fizzes gold, settles, and leaves something bright at the bottom of the flask.', spark: 1 },
    lose: { text: 'It fizzes. It keeps fizzing. You step back too late.', hp: 3 } },
  bulletin: { title: 'Notice board', verb: 'Sign up',
    look: 'SIGN-UP SHEET. The pen is on a string. The string is warm.',
    friends: { tibby: 'Tibby pinned half of these. She told you which ones are a joke.', greer: 'Greer stamps every notice. They mentioned which ones are real.' },
    win: { text: 'It was the raffle. You have, apparently, already won it.', supplies: 4 },
    lose: { text: 'It was the clean-up committee. There is a deposit.', supplies: -2 } },
  desk: { title: 'A desk', verb: 'Look underneath',
    look: 'Somebody carved a heart into the top. Something else is carved under the heart, from below.',
    friends: { posey: 'Posey says things fall under that one all the time. She keeps a list.', atlas: 'Atlas says the note taped under there is a kind one. He has read it. He is sorry.' },
    win: { text: 'Taped underneath: an envelope, addressed to “whoever is next.” It rattles.', supplies: 3 },
    lose: { text: 'Gum. Old, and not done with people.', hp: 2 } },
  couch: { title: 'Down the back of the couch', verb: 'Reach down',
    look: 'The teachers’ couch has swallowed thirty years of pockets. The cushions are warm.',
    friends: { chet: 'Chet has lost a hand in this couch and got it back. He told you which side.' },
    win: { text: 'Coins, a grade book, and a hall pass signed in blank.', supplies: 5 },
    lose: { text: 'Something down there shakes your hand, firmly, and does not let go straight away.', hp: 2 } },
  rack: { title: 'Costume rack', verb: 'Try one on',
    look: 'Forty costumes and one coat that is not a costume. You cannot tell which.',
    friends: { sully: 'Sully has worn most of these on stage. He told you which one fits everyone.', tibby: 'Tibby keeps the spare uniforms here. She told you which hanger.' },
    win: { text: 'It fits. It is padded in all the right places for tonight.', boon: { guard: 3 } },
    lose: { text: 'It was the coat. It goes through your pockets while you are in it.', supplies: -3 } },
  backpacks: { title: 'Somebody’s backpack', verb: 'Go through it',
    look: 'It has been leaning there since before you enrolled. The zip is open a little, like an eye.',
    friends: { posey: 'Posey says that one has been unclaimed since 1997. Fair game.' },
    win: { text: 'A pencil case, lunch money, and a note that says GOOD LUCK in nobody’s handwriting.', supplies: 4 },
    lose: { text: 'It goes through you instead.', supplies: -2 } },
  crown: { title: 'The crown', verb: 'Try it on',
    look: 'On a cushion at the foot of the stage: the crown. Thirty years of prom courts, and nobody has ever been handed it.',
    friends: { tibby: 'Tibby has held it at every rehearsal. She told you which way round it goes.', dru: 'Dru has photographed it forty times. She says the trick is not to look straight at it.' },
    win: { text: 'It fits. For a moment the whole room looks at you the way it looks at the stage.', boon: { guard: 4, rerolls: 1 } },
    lose: { text: 'It is heavier than tinsel has any right to be, and it has views on who it belongs to.', hp: 3 } },
  remains: { title: 'What’s left', verb: 'Take a closer look',
    friends: { petra: 'Petra’s dissection notes are in your pocket. Step four is underlined twice.', atlas: 'Atlas lent you the field guide. It is overdue. He apologised for mentioning it.' },
    sour: { petra: 'Petra would have told you where to cut. You are guessing.' },
    win: { text: 'You see how it was put together, and where it comes apart.' },
    lose: [{ text: 'It was not as finished as it looked.', hp: 2 }, { text: 'It is finished. Your pockets are lighter anyway; you would rather not think about how.', supplies: -2 }] },
};
const remainsLooks = [
  'What is left of %s has stopped moving, mostly. There is a way these things are put together, and you could learn it.',
  '%s is in pieces on the floor. Some of the pieces are instructive.',
  'It is over. What used to be %s is settling. If you looked closely you might see how it worked.',
];
export const remainsLook = (name, seed) => remainsLooks[Math.floor(rng(seed + '/remains/' + name)() * remainsLooks.length)].replace('%s', name);

// Roughly every other dressed room has one live thing in it tonight: the
// first prop in the room that has a gamble, if the night's seed says so.
export function gambleIn(seed, act, room, props) {
  // The crown is always there to be tried.
  if (props.some((p) => p[0] === 'crown')) return 'crown';
  const name = props.map((p) => p[0]).find((n) => gambles[n]);
  if (!name || rng(seed + '/gamble/' + act + '/' + room)() > often.prop) return null;
  return name;
}
// Who shifts the odds. bonds: { id: { met, rapport, state } }.
export function lean(g, bonds) {
  for (const [id, line] of Object.entries(g.friends ?? {})) {
    const b = bonds[id];
    if (b?.met && b.state !== 'fought' && b.rapport >= 4) return { chance: odds.friend, who: id, line, good: true };
  }
  for (const [id, line] of Object.entries(g.sour ?? {})) if (bonds[id]?.met && bonds[id].state === 'fought') return { chance: odds.sour, who: id, line, good: false };
  return { chance: odds.base };
}
