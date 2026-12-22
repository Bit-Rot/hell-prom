// What people will do for you at SCHOOL DRAFT 1, once they like you enough.
// offers: what they say when they hold out two things and make you choose.
// second: the other thing (the first is the gift in riso-cast.mjs).
// assists: how they step into a fight, once a night.
// tutor: Dru Stheno's running commentary, kind and otherwise.
import { special } from './riso-dice.mjs';

export const offers = {
  dru: 'You get one. The stare, or the flash. The snakes are split five to four, so it’s on you.',
  vesper: 'I have two things I never give anyone. Choose quickly, before I remember why.',
  posey: 'I, um. I found two things that might be yours. You can only have one. That’s the rule. I made the rule.',
  bo: 'I got you something! Two somethings! I couldn’t pick, so you have to. I’m not going to look.',
  chet: 'Take one, dude. Either. They’re both attached to me less than you’d think.',
  petra: 'I have prepared two options and a comparison table. You may skip the table. Please don’t skip the table.',
  sully: 'One for the road. A-side or B-side. Choose like it matters. It’s the only way anything does.',
  atlas: 'Oh. I set two things aside for you. I’m sorry there are two. I’m sorry you have to choose. I’m sorry I keep apologising.',
  rina: '*Whistle.* Equipment issue. One item per swimmer. Choose, then sign here.',
  tibby: 'Captain’s gift! You get ONE, because a squad is about hard choices. Ready? Okay!',
  hue: 'I am giving you a piece. An original, or a copy of the original. Consider what your choice says about you. I will be.',
  greer: 'Form 12-B, Release of Property to a Student. Tick one box. One. I will know.',
  iggy: 'I made you something. Two somethings, because the first batch got nervous. Pick one? I’ll eat the other. It’s fine. It’s fine!',
  dez: '(Two things are sitting on the snare. Nobody put them there.) Take one. I’ll feel it.',
  briar: 'I grew these for you. One you may take. The other stays in the pot. Ask first.',
  cal: 'Okay. No bit. I’ve got two things I’m actually good at. Take one before I turn it into a joke.',
};

export const second = {
  dru: { die: 'smarts', face: special({ daze: 2, expose: 2 }, 'Flash Bulb'), text: 'Flash Bulb: daze 2, and next turn your damage faces each hit 2 harder.' },
  vesper: { die: 'charm', face: special({ hit: 2, burn: 2 }, 'Unsent Poem'), text: 'Unsent Poem: 2 damage and a slow burn of 2.' },
  posey: { die: 'charm', face: special({ mend: 3, daze: 2 }, 'Tourniquet'), text: 'Tourniquet: heal 3 and daze 2.' },
  bo: { die: 'guts', face: special({ encore: 1 }, 'Second Lap'), text: 'Second Lap: plays your best other die a second time.' },
  chet: { die: 'smarts', face: special({ guard: 2, thorn: 3 }, 'Hold This'), text: 'Hold This: guard 2, and 3 back at anything that attacks you.' },
  petra: { die: 'smarts', face: special({ encore: 1 }, 'Extra Credit'), text: 'Extra Credit: plays your best other die a second time.' },
  sully: { die: 'charm', face: special({ encore: 1 }, 'B-Side'), text: 'B-Side: plays your best other die a second time.' },
  atlas: { die: 'smarts', face: special({ burn: 3 }, 'Drawn to Flame'), text: 'Drawn to Flame: a slow burn of 3.' },
  rina: { die: 'guts', face: special({ guard: 1, thorn: 4 }, 'No Running'), text: 'No Running: guard 1, and 4 back at anything that attacks you.' },
  tibby: { die: 'charm', face: special({ expose: 3 }, 'Pom-Poms'), text: 'Pom-Poms: next turn your damage faces each hit 3 harder.' },
  hue: { spark: 1, rapport: -1, text: 'A photocopy of the autograph: 1 Spark. Hue will be hurt.' },
  greer: { die: 'smarts', face: special({ hit: 3, pierce: true, daze: 2 }, 'Tardy'), text: 'Tardy: 3 damage through guard and daze 2. The pigeon outranks armour.' },
  iggy: { die: 'charm', face: special({ mend: 2, burn: 2 }, 'Burnt One'), text: 'Burnt One: heal 2 and a slow burn of 2.' },
  dez: { die: 'guts', face: special({ guard: 2, expose: 2 }, 'Count-In'), text: 'Count-In: guard 2, and next turn your damage faces each hit 2 harder.' },
  briar: { die: 'charm', face: special({ mend: 2, thorn: 3 }, 'Corsage Pin'), text: 'Corsage Pin: heal 2, and 3 back at anything that attacks you.' },
  cal: { die: 'smarts', face: special({ daze: 3, thorn: 2 }, 'Wet Floor'), text: 'Wet Floor: daze 3, and 2 back at anything that attacks you.' },
};

export const assists = {
  dru: { name: 'Class Photo', line: 'Hold still.', fx: { hit: 3, daze: 6 }, text: '3 damage, and 6 off its next attack. It was caught mid-blink.' },
  vesper: { name: 'Exsanguine', line: 'This will only hurt in iambs.', fx: { hit: 5, mend: 3 }, text: '5 damage, and you get 3 of it back.' },
  posey: { name: 'Field Dressing', line: 'I, um. I brought extra.', fx: { mend: 6, guard: 2 }, text: 'Heal 6 and take 2 guard for the turn.' },
  bo: { name: 'Fetch', line: 'I’ve GOT it!', fx: { hit: 8 }, text: '8 damage, delivered at a dead run.' },
  chet: { name: 'Kickflip (Landed)', line: 'Thirty years. Watch this.', fx: { hit: 6, daze: 2 }, text: '6 damage, and 2 off its next attack while it applauds.' },
  petra: { name: 'Peer Review', line: 'I have notes.', fx: { strip: true, hit: 4, pierce: true }, text: 'Dissolves all its guard, then 4 damage.' },
  sully: { name: 'The Wail', line: 'This one’s about you.', fx: { daze: 9 }, text: '9 off its next attack. It is checking its pulse.' },
  atlas: { name: 'Overdue Notice', line: 'Sorry. Sorry. Excuse me.', fx: { daze: 4, guard: 4 }, text: '4 guard for you and 4 off its next attack, with an apology.' },
  rina: { name: 'Rescue', line: 'OUT of the pool.', fx: { mend: 4, guard: 5 }, text: 'Heal 4 and take 5 guard for the turn.' },
  tibby: { name: 'Go Team', line: 'Ready? OKAY!', fx: { expose: 3 }, text: 'Every damage face you play this turn hits 3 harder.' },
  hue: { name: 'Wet Paint', line: 'It’s a statement piece.', fx: { burn: 4 }, text: 'A slow burn of 4. It will not come out.' },
  greer: { name: 'Marked Present', line: 'Present.', fx: { guard: 9 }, text: '9 guard for the turn. She has not moved since 1996.' },
  iggy: { name: 'Sprinklers', line: 'Oh no. I’m happy.', fx: { burn: 3, mend: 3 }, text: 'A slow burn of 3 on it, and 3 health for you.' },
  dez: { name: 'Drum Fill', line: '(Nobody is holding the sticks.)', fx: { hit: 3, expose: 2 }, text: '3 damage, and your damage faces each hit 2 harder this turn.' },
  briar: { name: 'The Scream', line: 'This is a boundary.', fx: { hit: 2, daze: 7 }, text: '2 damage and 7 off its next attack.' },
  cal: { name: 'Cannonball', line: 'Don’t look at me. Look at it.', fx: { hit: 5, daze: 3 }, text: '5 damage and 3 off its next attack.' },
};

// Dru at the sign-in desk. A practice bout nobody can lose anything in.
export const sparring = {
  name: 'Dru (sparring)', blurb: 'A friendly bout across the sign-in desk. Nothing in it leaves a mark.', hp: 16,
  moves: [{ name: 'Strike a Pose', dmg: 3 }, { name: 'Coil Up', dmg: 0, guard: 3 }, { name: 'Flash', dmg: 5 }],
};
export const tutor = {
  flirt: {
    start: [['happy', 'Ground rules. Nobody gets turned to stone, nothing leaves a mark, and you tell me if the snakes are distracting. *Roll.*']],
    rolled: [['neutral', 'Three dice, one face each. *Guts* hits. *Smarts* guards. *Charm* does a little of both and kisses it better. Click the ones you like to lock them.']],
    locked: [['happy', 'Locked. Decisive. Brenda approves. Now *Reroll* throws the rest again. You get five for the whole fight, so don’t be free with them.']],
    rerolled: [['neutral', 'See the card by my head? That is what I am about to do to you. I say so first. It’s only polite, and not everybody in this building is. *Guard* and *daze* take the sting out. Then *Commit*, and find out.']],
    spent: [['neutral', 'That’s all five. From here you play what you roll. *Commit*, and let’s see what you’re made of.']],
    hitSmall: [['happy', 'Oh! You do bite. A little.'], ['neutral', 'Mm. Again, and mean it this time. Hover over anything you don’t recognise. It’ll explain itself.'], ['happy', 'There you go. The snakes are taking notes.']],
    hitBig: [['happy', '*Oh.* Do that again. Slower. I want it for the yearbook.'], ['happy', 'Look at you. Stacey has stopped pretending not to watch.']],
    blocked: [['happy', 'You stopped all of it? Rude. Attractive, but rude.'], ['neutral', 'Nothing got through. I’d sulk, but I’m impressed.']],
    took: [['neutral', 'That one landed. Sorry. Not very sorry. Next time, keep a guard or a daze when my card shows damage.'], ['happy', 'Got you. Don’t worry, I’m only allowed to keep the photo.']],
    whiff: [['neutral', 'Nothing? A blank does nothing at all. We’ve all had dates like that. Reroll those.'], ['neutral', 'All shield, no sword. Safe. Dull, but safe.']],
    healed: [['happy', 'Charm, mending. Kiss it better. I’d offer, but the snakes would talk.']],
    herGuard: [['neutral', 'I’m coiled up now. Your hits chew through my guard before they reach me. So chew.']],
    win: [['happy', 'And down I go. Gracefully. Somebody photograph this.']],
    lose: [['happy', 'That’s you on the floor. It’s a good angle for you. Nothing lost. We go again whenever you like.']],
  },
  hurt: {
    start: [['angry', 'No pointers tonight. You said what you said. *Roll.*']],
    rolled: [['angry', 'Guts, Smarts, Charm. You’re running short on two of those. Lock something.']],
    locked: [['sulk', 'Keeping that? Bold. Stacey is laughing. Stacey never laughs.']],
    rerolled: [['angry', 'Read my card. It says what I’m about to do to you. I want you to know it’s coming.']],
    spent: [['angry', 'Out of rerolls. All five. Commit. I’ll wait. I’m good at standing still.']],
    hitSmall: [['angry', 'That’s it? I’ve had worse from the snakes.'], ['sulk', 'You hit like you apologise. Barely.']],
    hitBig: [['sulk', 'Ow. Fine. That one I felt. Don’t look pleased.'], ['angry', 'Oh, *now* you’re paying attention to me.']],
    blocked: [['angry', 'Hiding behind a shield. From me. After that mouth on you.'], ['sulk', 'Stopped it. Good. I didn’t want to hurt you. Much.']],
    took: [['angry', 'That’s for what you said.'], ['angry', 'And that’s for saying it in front of Brenda.']],
    whiff: [['angry', 'Nothing. Like the look on your face when you said it.']],
    healed: [['sulk', 'Patch yourself up, then. Somebody should.']],
    herGuard: [['angry', 'I’m guarding. You’ll have to get through that first. You never were good at getting through to me.']],
    win: [['sulk', 'Fine. You win. I was going easy. I was not going easy.']],
    lose: [['angry', 'There. Now we’ve both had a bad night.']],
  },
};
