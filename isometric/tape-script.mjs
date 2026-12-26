// The first night, as written. Premise, cast and the opening follow the
// team's own documents (the Hell Prom pitch and Jimmy's onboarding draft):
// Helmsley High, prom night 2004, detention, Vice Principal Katz and the egg.
// The three voices are the party's three dice, talking.

import { seats, katzDesk } from './tape.mjs';

export const voices = {
  guts: { name: 'GUTS' },
  smarts: { name: 'SMARTS' },
  charm: { name: 'CHARM' },
  // Caleb's. It is not a skill. It is something that knows the way home.
  weird: { name: 'WEIRD' },
};
// Which portraits exist beyond the plain one: cast/<id>-<mood>.webp.
export const moods = { sofia: ['angry', 'afraid', 'smug', 'sad'], mirlande: ['angry', 'afraid', 'smug', 'sad'], hunter: ['angry', 'afraid', 'smug', 'sad'], charity: ['angry', 'afraid', 'smug', 'sad'], wendy: ['angry', 'afraid', 'smug', 'sad'], ryan: ['angry', 'afraid', 'smug', 'sad'], shaun: ['angry', 'afraid', 'smug', 'sad'], nidal: ['angry', 'afraid', 'smug', 'sad'], caleb: ['angry', 'afraid', 'smug', 'sad'], katz: ['angry', 'afraid', 'sad'] };
// What a cracked Sanity Die carries until it is mended (the team's 12/24 notes: afflictions).
export const sins = {
  pride: { name: 'Pride', text: 'it counts for nothing in a check' },
  greed: { name: 'Greed', text: 'it costs 2 supplies whenever it is rolled' },
  lust: { name: 'Lust', text: 'it throws away its best face and rolls again' },
  envy: { name: 'Envy', text: 'whatever face it lands on goes blank for good' },
  gluttony: { name: 'Gluttony', text: 'it cannot be held through a reroll' },
  wrath: { name: 'Wrath', text: 'it costs 2 HP whenever it is rolled' },
  sloth: { name: 'Sloth', text: 'one fewer reroll in your next fight' },
};
export const knackKinds = {
  Charisma: 'Attribute', Dexterity: 'Attribute', Strength: 'Attribute', Intelligence: 'Attribute', Wisdom: 'Attribute', Constitution: 'Attribute',
  Rope: 'Mundane', Pick: 'Mundane', Hammer: 'Mundane', Fire: 'Mundane', Heal: 'Mundane', Boot: 'Mundane', Sneak: 'Mundane', Ear: 'Mundane', Eye: 'Mundane', Mask: 'Mundane',
  Demonic: 'Arcane', Angelic: 'Arcane', Divination: 'Arcane', Illusion: 'Arcane', Enchantment: 'Arcane',
};
export const perkNames = {
  letterman: "Ryan's letterman jacket · start every fight with 2 guard",
  nightlight: "Nidal's keychain torch · start every fight with 2 guard",
  mixtape: "Talia's mixtape · one more reroll every fight",
  pep: "Charity's pep talk · your first hit lands 2 harder",
  sparehand: 'A hall pass, signed · one more reroll every fight',
  backbeat: 'The fight song · every third turn hits 3 harder',
};
const m = (name, dmg = 0, extra = {}) => ({ name, dmg, ...extra });

// ---------------------------------------------------------------- what is in the rooms
export const foes = {
  duo: { name: 'Charity & Wendy', art: 'charity', also: 'wendy', model: 'charity', height: 2.04, kind: 'fight', hp: 9,
    blurb: 'Prom court, presumptive. One of them talks. The other one agrees.',
    moves: [m('Says something about your shoes', 2), m('Wendy agrees', 1), m('Checks her reflection in the trophy case', 0, { guard: 2 })] },
  katz: { name: 'What Was Mr. Katz', art: 'katzthing', model: 'katzthing', height: 3.3, kind: 'boss', hp: 15, gone: 'NOTHING REMAINS.',
    blurb: 'It has his tie and his comb-over and his argyle socks. It has kept the lanyard. It is still, in some sense, taking attendance.',
    moves: [m('Detention', 4), m('This goes on your permanent record (SANITY 4)', 3, { mind: 1 }), m('Clears several throats', 0, { guard: 4 }), m('The speech', 6, { tell: 'swing' })] },
  tv: { name: 'Stuffhead · Channel 3', art: 'stuffhead-tv', model: 'stuffhead-tv', height: 2.75, screen: [0.8, 0.5], kind: 'fight', hp: 13,
    blurb: 'A good suit with a television where the head goes. The set is not plugged into anything.',
    moves: [m('Adjusts the aerial', 4), m('Please stand by', 0, { guard: 4 }), m('Test pattern', 6, { tell: 'swing' }), m('Snow (SANITY 4)', 3, { mind: 1 })] },
  mirrorball: { name: 'Stuffhead · Last Dance', art: 'mirrorball', model: 'mirrorball', height: 2.8, kind: 'fight', hp: 14,
    blurb: 'Powder-blue tuxedo, ruffles, white gloves. Where the head goes, a mirror ball, turning. It would like this dance and all the ones after.',
    moves: [m('Slow song', 4), m('Scatters the light (SANITY 4)', 3, { mind: 1 }), m('Takes your hand', 5, { jam: true }), m('Spins', 0, { guard: 3 })] },
  megaphone: { name: 'Stuffhead · Hall Monitor', art: 'megaphone', model: 'megaphone', height: 2.6, kind: 'fight', hp: 13,
    blurb: 'An orange sash, a clipboard, and a loudspeaker horn for a head. It has never once been wrong about where you are supposed to be.',
    moves: [m('Asks to see your pass', 4), m('ATTENTION STUDENTS', 7, { tell: 'swing' }), m('Writes you up', 3, { dot: 2 }), m('Feedback (SANITY 4)', 2, { mind: 1 })] },
  projector: { name: 'Stuffhead · Overhead', art: 'projector', model: 'projector', height: 2.5, kind: 'fight', hp: 15,
    blurb: 'A cardigan and a long skirt and an overhead projector, lamp on. It has prepared transparencies. Some of them are of you.',
    moves: [m('Next slide', 4), m('Pop quiz', 5, { veil: 4 }), m('A transparency of your house (SANITY 5)', 2, { mind: 2 }), m('Adjusts the focus', 0, { guard: 4 })] },
  chaperone: { name: 'The Chaperone', art: 'chaperone', model: 'chaperone', height: 3.2, kind: 'elite', hp: 20,
    blurb: 'Floral dress, cardigan, clipboard. Its head is the punch bowl, and the punch is the wrong red. It is here to make sure nobody has a good time, or leaves.',
    moves: [m('Leave room for the Holy Spirit', 4), m('Ladles', 3, { dot: 2 }), m('Checks the list', 0, { guard: 5 }), m('Look into the bowl (SANITY 5)', 2, { mind: 2 }), m('Last call', 8, { tell: 'swing' })] },
  mammatus: { name: 'Mammatus', art: 'mammatus', model: 'mammatus', height: 3.6, kind: 'boss', hp: 25,
    blurb: 'A low cloud of grey pouches, most of them with an eye in. It rains household objects. This is the small end of it; the rest is the weather.',
    moves: [m('Rains a toaster', 5), m('Rains a lamp, lit', 4, { dot: 2 }), m('Pressure drop', 3, { jam: true }), m('Opens some of its eyes (SANITY 5)', 2, { mind: 2 }), m('Gathers', 0, { guard: 6 }), m('Downpour', 9, { tell: 'swing' })] },
  // ---- the second night: the Field House
  physed: { name: 'Stuffhead · Phys Ed', art: 'physed', model: 'physed', height: 2.7, kind: 'fight', hp: 14,
    blurb: 'A maroon tracksuit, a whistle, a clipboard, and a basketball where the head goes. It has picked teams. You are not on one.',
    moves: [m('Dodgeball', 4), m('Take a lap', 2, { jam: true }), m('Blows the whistle (SANITY 4)', 2, { mind: 1 }), m('Suicides', 6, { tell: 'swing' }), m('Checks the clipboard', 0, { guard: 3 })] },
  pictureday: { name: 'Stuffhead · Picture Day', art: 'pictureday', model: 'pictureday', height: 2.9, kind: 'fight', hp: 14,
    blurb: 'A grey suit, a bow tie, and a press camera with a flash the size of a hubcap. It would like one more. It would always like one more.',
    moves: [m('Chin up', 4), m('Flash (SANITY 5)', 3, { mind: 2 }), m('Retakes', 5, { veil: 4 }), m('Says cheese', 0, { guard: 4 }), m('Develops you', 3, { dot: 2 })] },
  lifeguard: { name: 'Stuffhead · No Running', art: 'lifeguard', model: 'lifeguard', height: 2.7, kind: 'fight', hp: 14,
    blurb: 'Red shorts, a whistle, a ring buoy where the head goes, and through the ring you can see the far wall. It has never let anybody drown. It has never let anybody out, either.',
    moves: [m('Whistle', 3), m('Holds you under', 3, { jam: true }), m('Adult swim', 0, { guard: 4 }), m('Look through the ring (SANITY 5)', 2, { mind: 2 }), m('Cannonball', 6, { tell: 'swing' })] },
  mvp: { name: 'Stuffhead · Most Valuable', art: 'mvp', model: 'mvp', height: 2.8, kind: 'fight', hp: 15,
    blurb: 'A letterman jacket with every bar and pin there is, and a trophy cup for a head. The little gold man on top is facing the wrong way and has stopped pretending not to look at you.',
    moves: [m('Varsity', 4), m('Runs up the score', 2, { dot: 2 }), m('Takes a knee', 0, { guard: 4 }), m('Victory lap', 6, { tell: 'swing' }), m('Shows you the engraving (SANITY 4)', 2, { mind: 1 })] },
  concessions: { name: 'Stuffhead · Concessions', art: 'concessions', model: 'concessions', height: 2.7, kind: 'fight', hp: 15,
    blurb: 'A striped apron, a paper cup, and a popcorn machine for a head. It is still popping. Nothing is in the kettle. It has been popping since before the school got here.',
    moves: [m('Hot oil', 2, { dot: 2 }), m('No outside food', 4), m('Refills', 0, { guard: 3 }), m('Exact change only', 2, { jam: true }), m('Butter', 6, { tell: 'swing' })] },
  promqueen: { name: 'The Queen, Announced', art: 'promqueen', model: 'promqueen', height: 3.3, kind: 'elite', hp: 20,
    blurb: 'A pink satin gown, long gloves, a bouquet, a sash, and above the collar nothing at all until the tiara, which is doing fine on its own. They did announce it after all.',
    moves: [m('Waves', 4), m('Throws the bouquet', 4, { dot: 2 }), m('First dance', 4, { jam: true }), m('Reads you the sash (SANITY 6)', 2, { mind: 3 }), m('Curtsey', 0, { guard: 5 }), m('Coronation', 8, { tell: 'swing' })] },
  usher: { name: 'The Usher', art: 'usher', model: 'usher', height: 3.7, kind: 'boss', hp: 28, sound: 'usher',
    blurb: 'A red uniform with gold buttons and white gloves and a torch. Where the head goes, a pair of little velvet curtains, parted, with a dark between them that is further away than the wall behind it. It is here to show someone to their seat.',
    moves: [m('This way, please', 5), m('Tears your ticket', 4, { jam: true }), m('Shines the torch (SANITY 5)', 3, { mind: 2 }), m('Draws the curtains', 0, { guard: 6 }), m('The feature presentation', 9, { tell: 'swing' }), m('Please remain seated', 4, { dot: 2 }), m('Opens the curtains (SANITY 7)', 2, { mind: 4 })] },
};

// ---------------------------------------------------------------- who is here
export const cast = {
  sofia: { name: 'Sofia', side: 'left' },
  mirlande: { name: 'Mirlande', side: 'left' },
  hunter: { name: 'Hunter', side: 'left' },
  katz: { name: 'Vice Principal Katz', side: 'right' },
  charity: { name: 'Charity', side: 'right',
    async talk(a, again) {
      if (again) return a.show('charity', a.S.perks.includes('pep') ? 'Go, fight, win. Whatever. Do not make me say it twice.' : 'I am not talking to the search party. I am talking near it.');
      await a.show('', 'Charity Brookman is lying on the cot nearest the door with her shoes on and her arms folded, like a saint on a tomb who is furious about it.');
      await a.show('charity', 'If I die in here I want it on record that I was going to win queen. Wendy counted. I was ahead.');
      await a.show('charm', 'She is terrified, and has decided that the scary thing is the vote. Let her have the vote. Or use it.');
      const n = await a.ask('charity', 'What.', [{ label: '"You were ahead. Everybody knew it."', note: 'CHARM' }, { label: '"Nobody is counting, Charity."' }, { label: 'Leave her to it.' }]);
      if (n === 0) {
        if (await a.check('charm', 'medium', ['You say it like a fact. She stands up straighter. Something in her locks back into place, and it is pointed away from you for once.', 'It comes out like pity. She can smell pity through a wall.'], { with: 'charity' })) {
          await a.show('charity', 'Obviously. Okay. Listen: whatever is out there, you hit it first and you hit it like it wore the same dress as you. That is the whole secret.');
          a.perk('pep', perkNames.pep);
        } else { await a.show('charity', 'Do not manage me, Kravchenko.'); a.fallout?.({ title: 'WHAT SHE HEARD', card: { name: 'Pity', fx: { heal: 3, mindCost: 1 }, art: 'cast:charity-smug', say: 'You meant it kindly. She heard the kindness, which was the problem, and handed it back. You have it left over now, and there is only one place left to spend it.' } }); }
      } else if (n === 1) {
        await a.show('charity', 'Somebody is always counting. That is what the eyes in the cloud are FOR.');
        await a.show('', 'Nobody has told Charity about any eyes. Nobody has seen any eyes. She seems to realise this a second after you do.');
        await a.sanity(5, 'what Charity said');
        a.keepsake?.({ name: 'Nobody Is Counting', who: 'any', fx: { hit: 6 }, cost: 1, keepHurt: 1, art: 'cast:charity-afraid', title: 'WHAT YOU SAID TO HER', say: 'It was true. That is not why you said it. You watched it go in, and it went in a long way, and you can use that.' });
      }
    } },
  wendy: { name: 'Wendy', side: 'right',
    async talk(a, again) {
      if (again) return a.show('wendy', 'I gave you the gum. We are not friends now.');
      await a.show('', 'Wendy Ma is standing at the edge of the quad where the pick-up lane used to be, clutch bag in both hands, the way you stand when the car is four minutes away.');
      await a.show('wendy', 'My dad is going to send a car. He always sends a car.');
      await a.show('smarts', 'There is no road. There is no "to". There is a kerb, and then there is weather. File this under things not to say out loud to Wendy Ma.');
      await a.show('wendy', 'Here. Katz missed these. If you find a phone that works, I get first call.');
      a.supply(2);
      a.toast('+2 supplies', 'good');
    } },
  ryan: { name: 'Ryan', side: 'right',
    async talk(a, again) {
      if (again) return a.show('ryan', a.S.perks.includes('letterman') ? 'Do NOT get anything on the jacket.' : 'Shut the door behind you, Bast.');
      await a.show('', "Ryan Fickman is in the custodian's closet with the door pulled to, standing behind the mop bucket.");
      await a.show('ryan', "Search party. Right. The auto-shop guy, the hall pass, and a cheerleader. I'd come, but somebody has to secure the breakers.");
      await a.show('guts', 'He has not touched the breakers. He is as far from the door as a closet allows. He is cold. He is also wearing the only warm thing in the wing.');
      const n = await a.ask('ryan', 'What are you looking at?', [{ label: '"Give me the jacket, Fickman."', note: 'GUTS' }, { label: '"Secure the breakers, then."' }]);
      if (n === 0) {
        if (await a.check('guts', 'medium', ["You don't raise your voice. You just don't move. It turns out that Ryan Fickman has been waiting four years for somebody to simply not move.", 'Your voice does a thing in the middle. He hears it.'], { with: 'ryan' })) {
          await a.show('ryan', "Fine. FINE. It's a loan. It's dry-clean only.");
          a.perk('letterman', perkNames.letterman);
        } else { await a.show('ryan', "Yeah, that's what I thought."); a.hurt(1); a.fallout?.({ rattled: true, why: 'YOUR VOICE DID A THING' }); }
      }
    } },
  shaun: { name: 'Shaun', side: 'right',
    async talk(a, again) {
      if (again) return a.show('shaun', "I've got the corridor. If you come back running, shout first. If anything else shouts first, I'm not turning round.");
      await a.show('', 'Shaun Davis has dragged a bench out of the locker bay and across the corridor, and is standing in front of it. That is not how a barricade works. Nobody is going to tell him.');
      await a.show('shaun', "I'd go with you. I should go with you. Somebody who can lift has to hold the way back, and that's not Ryan.");
      await a.show('charm', 'He means it, which is unusual tonight. He also keeps looking at Hunter to see how it landed.');
      await a.show('shaun', 'Trainer keeps a roll of this in my bag. Wrap whatever gets bit.');
      a.heal(6);
      a.toast('+6 HP', 'good');
    } },
  nidal: { name: 'Nidal', side: 'right',
    async talk(a, again) {
      if (again) return a.show('nidal', 'I am timing the lightning. Do not ask me what the intervals are. I do not like what the intervals are.');
      await a.show('', 'Nidal Hamdan is at the back bench of the lab with a light meter, a stopwatch and a page of figures, as if this were a practical and somebody were going to mark it.');
      await a.show('nidal', "I've had the meter on the window. The dark out there isn't an absence. It has grain. Like film. Like it's being recorded badly.");
      await a.show('smarts', 'They are right, and they got there in ten minutes with a window. Ask the follow-up. You know there is a follow-up.');
      const n = await a.ask('nidal', 'You want the short version or the version that will bother you?', [{ label: 'The short version.' }, { label: 'The version that will bother you.', note: 'SANITY CHECK 5' }]);
      if (n === 0) { await a.show('nidal', 'Keep a light on where you can. Take this, it is on my keys. It is not much. It is more than the dark wants you to have.'); a.perk('nightlight', perkNames.nightlight); }
      else {
        await a.show('nidal', "Things in here are only finished where they're being looked at. The corners aren't empty when the light's off. They just haven't been decided yet. Something else gets to decide.");
        await a.sanity(5, 'the long version');
        await a.show('nidal', 'So when you WANT to see what a room really has in it, turn the light off. And then turn it back on. Quickly.');
        await a.spark('Nidal showed their working.');
      }
    } },
  caleb: { name: 'Caleb', side: 'right',
    async talk(a, again) {
      if (again) return a.show('caleb', 'It knows you now. I am sorry. That was always going to be the price.');
      await a.show('', 'Caleb Elac has not moved since the room went over. He is the only one who did not fall down.');
      await a.show('caleb', 'It was not Katz. Katz was only holding it.');
      await a.show('charm', 'Every instinct you have about people slides off him like rain off a windshield. Nobody is home, or somebody very large is.');
      const n = await a.ask('caleb', 'You should not ask me what I saw.', [{ label: 'Ask him what he saw.', note: 'costs two steps of MIND', avoid: true }, { label: "Don't." }]);
      if (n === 0) {
        await a.show('caleb', 'There is a shape in the weather. It has been walking toward this school since before there was a school. It is my... it is a relative.');
        a.reveal('caleb');
        await a.wait(900);
        a.mind(-2, 'what Caleb saw');
        await a.show('caleb', 'Now you have seen it looking back. That is worth something, here. Take it.');
        a.give('smarts', { expose: 2 }, 'Second Sight');
      } else { await a.show('caleb', 'Good. That was the right answer. It will not always be.'); }
    } },
  talia: { name: 'Talia', side: 'right', art: 'talia-bust',
    async talk(a, again) {
      if (again) return a.show('talia', a.S.flags.talia ? 'I will follow the chalk line back. Go. I can hear it thinking about this room.' : '...');
      await a.show('', 'There is a ring of library candles between the stacks, and salt from the cafeteria, and in the middle of it, alive, Talia Torres.');
      await a.show('talia', "Don't step on the line. Please. I drew it out of a paperback and it WORKED. Nothing in here has ever worked before.");
      await a.show('smarts', 'A survivor. That is the entire reason you left the room. Write it down: search and rescue, one of one.');
      await a.show('talia', "I'll go back to the others. But I can do one thing for you first, and only one. The candles are almost gone.");
      const n = await a.ask('talia', 'Pick.', [{ label: 'A hex, to carry.', note: 'CHARM learns Hex: a slow burn' }, { label: 'A ward, for your head.', note: 'mends MIND, and one Sanity Die gets better for good' }]);
      if (n === 0) { a.give('charm', { burn: 3 }, 'Hex'); await a.show('talia', "It's mostly spite. Spite keeps."); }
      else { a.mind(3, 'the ward'); a.upgradeSanity('the ward'); await a.show('talia', 'Hold still. It smells like matches. That means it took.'); }
      a.perk('mixtape', perkNames.mixtape);
      await a.show('talia', "And take this. Side A is for walking. Don't play Side B.");
      a.S.flags.talia = true;
    } },
  goescia: { name: 'Goescia', side: 'right', height: 2.5,
    async talk(a) {
      await a.show('goescia', a.S.flags.goescia ? 'BACK SO SOON! The valued customer returns! Everything must go, and where it is going, well!' : 'WELCOME, WELCOME! Seniors! My favourite demographic! So much FUTURE on you, you can smell it! Goescia, pleased, charmed, delighted, licensed in several adjacent realities.');
      if (!a.S.flags.goescia) await a.show('charm', 'The drawer where its face should be is open. There is a little bell every time it finishes a sentence. It likes you. That is the alarming part.');
      a.S.flags.goescia = true;
      for (;;) {
        const have = a.supplies();
        const cracked = a.S.sanity.some((d) => d.state === 'cracked');
        // The card version: three Sparks a night and no more, and nothing for the knack rooms.
        const sparksLeft = a.cards ? Math.max(0, 3 - (a.S.seen.sparkBuys ?? 0)) : 99;
        const menu = [
          { label: 'A Spark.', note: a.cards ? (sparksLeft ? '5 supplies · ' + sparksLeft + ' left in the drawer' : 'sold out tonight') : '5 supplies', off: have < 5 || !sparksLeft },
          { label: 'A die that only lands one way.', note: '3 supplies · pick a face, use it once in a dice check', off: have < 3, hide: a.cards },
          { label: 'Take the sin off a cracked die.', note: '4 supplies', off: have < 4 || !cracked },
          a.cards
            ? { label: 'A card: Barbed Wire.', note: '6 supplies · for ' + a.whose('guts') + ' · Hit 1, and whatever hits you that turn takes 3 back', off: have < 6 || a.S.done.wire || !a.voice('guts') }
            : { label: 'Thorns, for whoever keeps getting hit.', note: '6 supplies · GUTS learns Barbed Wire', off: have < 6 || a.S.done.wire || !a.voice('guts') },
          { label: 'Just looking.' }].map((o, k) => ({ ...o, k })).filter((o) => !o.hide);
        const n = menu[await a.ask('goescia', 'What can I put you in today? I take supplies. I take other things, but we will start with supplies. <small>You have ' + have + '.</small>', menu)].k;
        if (n === 0) {
          a.spend(5); await a.spark('Goescia rings it up.');
          if (a.cards) { a.S.seen.sparkBuys = (a.S.seen.sparkBuys ?? 0) + 1; if (a.S.seen.sparkBuys >= 3) await a.show('goescia', 'AND THAT is the drawer! Three to a customer, per evening! A Spark is a rarity! I say so, and I set the prices!'); }
        }
        else if (n === 1) {
          const faces = ['Fire', 'Heal', 'Hammer', 'Pick', 'Rope', 'Illusion'];
          const k = await a.ask('goescia', 'One face, six times over! No surprises! Surprises are extra!', [...faces.map((f) => ({ label: '[' + f + ']' })), { label: 'Never mind.' }]);
          if (k < faces.length) { a.spend(3); a.buy(faces[k]); }
        }
        else if (n === 2) { a.spend(4); a.mend(); await a.show('goescia', 'There! Good as new! I will hold on to the sin for you. No charge for storage.'); }
        else if (n === 3) { a.spend(6); a.give('guts', { thorn: 3, hit: 1 }, 'Barbed Wire'); a.done('wire'); }
        else break;
      }
      await a.show('goescia', 'A PLEASURE! Tell your friends! Tell them soon!');
    } },
};

// ---------------------------------------------------------------- the rooms of the West Wing
const N = (t) => ['', t];
// Night one: the class is together until the search party is named, and then it is not.
const together = (S) => !S.flags.intro && !S.flags.scattered;
const away = (S) => !!S.flags.intro || !!S.flags.scattered;
const seenRooms = (S) => Object.keys(S.seen).length;
// Nobody stays where you left them. Each of these happens while your back is turned: you are never in the room they leave.
export const moves = [
  { flag: 'ryanCake', from: 'utility', when: (S, g) => S.done['talk1-ryan'] && g.w.cleared.includes('cafe') },
  { flag: 'nidalMath', from: 'science', when: (S, g) => S.done['talk1-nidal'] && g.w.cleared.includes('math') },
  { flag: 'wendyPhone', from: 'courtyard', when: (S, g) => S.done['talk1-wendy'] && g.w.cleared.includes('security') },
  { flag: 'charityArch', from: 'nurse', when: (S) => S.done['talk1-charity'] && seenRooms(S) >= 6 },
  { flag: 'shaunBack', from: 'hall', when: (S) => S.done['talk1-shaun'] && S.flags.talia },
];
export const rooms = {
  lobby: { name: 'Detention Hall',
    // Before: everybody at a desk, and the vice principal sitting on his.
    before: [
      ...Object.entries(seats).map(([id, [x, z]]) => ({ id, at: [x / 4, (z + 0.62) / 4], turn: Math.PI, clip: 'sit', seated: true, looks: false, talk: false })),
      { id: 'katz', model: 'katz', at: [(katzDesk[0] + 0.15) / 4, (katzDesk[1] + 0.62) / 4], turn: 0.25, clip: 'perch', lift: 0.38, seated: true, looks: false, talk: false, height: 2.0, egg: [-0.5, 0.35] },
    ],
    people: [
      // Until the search party is named, everybody. After it, they do not stay put (see `away`).
      { id: 'charity', at: [-0.52, 0.1], when: together }, { id: 'wendy', at: [-0.3, 0.3], when: together }, { id: 'ryan', at: [0.6, 0.2], when: together },
      { id: 'shaun', at: [0.7, -0.25], when: together }, { id: 'nidal', at: [-0.72, -0.2], when: together }, { id: 'caleb', at: [0.66, -0.7] },
      { id: 'talia', at: [-0.1, 0.66], when: (S) => S.flags.talia },
      // Shaun, once there is somebody to walk back.
      { id: 'shaun', at: [0.7, -0.25], when: (S) => away(S) && S.flags.shaunBack, key: 'back', main: false, async say(a, again) {
        if (again) return a.show('shaun', "Go on. I've got them.");
        await a.show('shaun', "Torres came down the corridor on her own, following a chalk line I couldn't see. I walked her the last bit anyway.");
        await a.show('', 'He says it like a confession.');
        await a.show('shaun:sad', "She didn't need me to. Nobody's needed me to, all night. I keep standing in front of things.");
        await a.show('charm', 'Golden boys are not built for waiting rooms. He will be all right as soon as somebody hands him something heavy.');
        await a.show('shaun', 'Hold still. That wrap is a mess. Who did that? I did that. Hold still.');
        a.heal(4); a.toast('+4 HP', 'good');
      } },
      // What gets up behind the desk, until it is put down.
      { id: 'katzthing', model: 'katzthing', at: [-0.42, -0.62], height: 3.3, turn: 0.6, talk: false, looks: false, when: (S) => S.flags.turned && !S.flags.katzDown },
    ],
    beats: [
      { id: 'window', at: [-0.96, 0.1, 1.6], label: 'Look out of the window', async run(a) {
        await a.show('', 'There is no parking lot. The school is sitting on a piece of its own foundation in a red sky, and the other pieces are drifting off, slowly, like a class photo being torn up.');
        a.lightning();
        await a.wait(700);
        await a.show('guts', 'Do not stand at the glass. Everything in you that ever flinched at a dodgeball is telling you: do not stand at the glass.');
        await a.sanity(4, 'the view');
        a.done('window');
      } },
      { id: 'bin', at: [0.1, -0.86, 1.0], label: "Katz's bin of confiscated things", needs: 'light', async run(a) {
        await a.show('', "The bin survived. Four clutch bags, a pager, somebody's Discman, and under all of it, the egg. It has stopped glowing. It has not stopped.");
        a.supply(2);
        await a.show('smarts', 'The writing on it is not a language you were offered as an elective. You can nearly read it anyway. That is not a good sign about the writing, or about you.');
        const n = await a.ask('', 'The egg is warm.', [{ label: 'Leave it in the bin.' }, { label: 'Read what it says.', note: 'costs a step of MIND', avoid: true }]);
        if (n === 1) {
          a.mind(-1, 'the egg');
          await a.show('smarts', 'VOSSASSOV. It is a name, and an address, and an instruction, and you understand one third of each. The third you understand is how to hit something where it is thinnest.');
          a.give('smarts', { hit: 3, pierce: true }, 'Vossassov');
        }
        a.done('bin');
      } },
    ] },
  hall: { name: 'Main Hallway',
    enter: [N('The hallway is dressed for prom: crepe paper, a banner, a balloon arch that has come down on one side. The lockers along the left wall end where the wall does.'),
      ['guts', 'Count the doors. Know which one you came in by. That is the whole of tactics, and nobody ever taught it to you because it is not on the test.'],
      N('Doors are the brackets. The red marker on a wall is a light switch. Some things are only there in the dark, and some can only be read in the light. The dark is not free: it asks your head a question every time. Walk with WASD or the arrows; E uses whatever is nearest.')],
    people: [
      { id: 'shaun', at: [-0.62, 0.42], when: (S) => away(S) && !S.flags.shaunBack },
      { id: 'charity', at: [-0.5, -0.5], when: (S) => S.flags.charityArch, key: 'arch', main: false, async say(a, again) {
        if (again) return a.show('charity', 'The left side is higher. I know it is higher. Do not say it.');
        await a.show('', 'Charity Brookman is in the main hallway, standing on a chair, tying the fallen side of the balloon arch back up with a hair elastic.');
        await a.show('charity', 'Somebody paid forty dollars for this arch. I paid forty dollars for this arch. It is going to be up when they find us.');
        await a.show('charm', 'She cannot fix the sky, so she is fixing the one thing tonight that was her job. It is the sanest thing you have seen anybody do in an hour.');
        const n = await a.ask('charity', 'Well?', [{ label: 'Hold the chair.' }, { label: '"It looks good, Charity."' }]);
        if (n === 0) { await a.show('', 'You hold the chair. She does not thank you. When she gets down she straightens your collar, hard, like an attack.'); a.luck(1); }
        else { await a.show('charity:smug', 'It looks correct. Good is for people who did not plan.'); a.mind(1, 'one thing put back'); }
      } },
    ],
    beats: [
      { id: 'vent', at: [0.3, -0.9, 0.5], label: 'The heating vent', async run(a) {
        await a.show('', 'The vent by the trophy case, where the red light was. The light is gone. The chanting is not, quite: it has the shape of a tune now, the way a tap dripping does.');
        if (await a.check('guts', 'medium', ['You get your fingers under the grille and pull. The screws were never screws. Behind it, wedged in the duct, something small and bright that was not meant to be found by anyone with hands.', 'The grille does not move. Your fingers do, in a direction they should not.'])) await a.spark('Behind the grille.');
        else a.hurt(2);
        a.done('vent');
      } },
      { id: 'banner', at: [-0.3, -0.92, 2.1], label: 'The prom banner', needs: 'dark', async run(a) {
        await a.show('', 'With the lights on it said HELMSLEY HIGH PROM 2004 · A NIGHT TO REMEMBER. In the dark the glitter has rearranged. It says A NIGHT TO BE REMEMBERED BY.');
        await a.show('charm', 'Somebody is going to be told about tonight, and it will be told in a way that flatters them. You know how that works. You can do that too.');
        await a.sanity(5, 'the banner');
        a.give('charm', { daze: 4 }, 'Good Impression');
        a.done('banner');
      } },
    ] },
  cafe: { name: 'Cafeteria', foe: 'mirrorball',
    enter: [N('After-prom was going to be in here. Folding tables, a sheet cake, a rented light. The light is still going round. It is not on a stand.'),
      ['charm', 'It wants to dance. You have been asked to dance by worse. You have never been asked by anything that would not stop.']],
    people: [{ id: 'ryan', at: [0.2, 0.55], when: (S) => S.flags.ryanCake, key: 'cake', main: false, async say(a, again) {
      if (again) return a.show('ryan', 'There is none of the corner left. Do not look for the corner.');
      await a.show('', 'Ryan Fickman is at the cake table with a plastic fork. He waited until the thing in here was dead, and then he came out, and he has started on the corner piece, the one with the most frosting.');
      await a.show('ryan', "What. You killed it. It's dead. I'm allowed to have cake.");
      await a.show('guts', 'He came the whole length of the wing by himself for this. In the dark. Past whatever else is out here. There is something in him after all, and it is hungry.');
      const n = await a.ask('ryan', 'WHAT.', [{ label: '"Cut some for the others and take it back."' }, { label: '"Is it good?"' }]);
      if (n === 0) { await a.show('ryan:afraid', "...I was going to. Obviously I was going to. Here, take the end piece. I'm not carrying yours."); a.supply(1); a.toast('+1 supplies', 'good'); }
      else { await a.show('ryan:sad', "It tastes like my cousin's graduation. I don't know why that's the worst thing that's happened tonight."); a.mind(1, 'Ryan, briefly a person'); }
    } }],
    won: [N('The tuxedo folds up on the linoleum, empty, like it was returned. The mirror ball rolls under a table and keeps turning there.'),
      ['smarts', 'Note for the record: they come apart. Whatever else is true tonight, they come apart.']],
    beats: [{ id: 'cake', at: [0.5, 0.3, 0.9], label: 'The sheet cake', needs: 'light', async run(a) {
      await a.show('', 'CONGRATULATIONS CLASS OF 2004 in blue gel. Nobody has cut it. The roses are the good kind, the hard sugar kind.');
      await a.show('guts', 'Eat the cake. You have been hit by a vice principal. Eat the cake.');
      a.heal(5); a.supply(1); a.toast('+5 HP · +1 supplies', 'good');
      a.done('cake');
    } }] },
  nurse: { name: "Nurse's Office", choice: 'Four cots with hospital corners, and a cabinet that is, by some oversight, still a cabinet.',
    enter: [N("The nurse's office is the only room so far that smells the way it did this afternoon. Rubbing alcohol. Cherry lozenges."),
      ['smarts', 'A room that has not changed is either safe or patient. Use it either way.']],
    people: [{ id: 'charity', at: [0.5, 0.3], when: (S) => away(S) && !S.flags.charityArch }],
    beats: [{ id: 'cot', at: [-0.5, -0.4, 0.7], label: 'Lie down for one minute', needs: 'light', async run(a) {
      await a.show('', 'One minute. Shoes on. The ceiling tiles have the same water stain they have had since ninth grade, the one shaped like Ohio.');
      await a.show('charm', 'You are allowed to be nobody in charge of anything for sixty seconds. Go.');
      const n = await a.ask('', 'A rest. It will mend one thing, not both.', [{ label: 'Rest the body.', note: '+10 HP' }, { label: 'Rest the head.', note: 'mends three steps of MIND' }]);
      if (n === 0) a.heal(10); else a.mind(3, 'sixty seconds');
      a.done('cot');
    } },
    // The card version: one cabinet, and it matters whether you can read the labels. Once, either way.
    { id: 'cabinet', at: [0.62, -0.55, 1.0], label: 'The medicine cabinet', when: (S, a) => !!a.cards, async run(a) {
      if (!a.lit('nurse')) {
        await a.show('', 'The cabinet is unlocked. In the dark it is a row of small cold shapes: bottles, a tin, a roll of something. Every one of them has a label. You cannot read a single one.');
        await a.show('smarts', 'This is a medicine cabinet. It is exactly the thing you do not do by feel. There is a switch by the door.');
        const n = await a.ask('', 'You could take something anyway.', [{ label: 'Take one by feel.', note: 'you will not know what it is until it is too late to put back', avoid: true }, { label: 'Leave it until you can see.', note: 'the light switch is by the door' }]);
        if (n === 1) return;
        const roll = Math.random();
        if (roll < 0.3) { await a.show('', 'A tin. It rattles like plasters. It is plasters. You have been lucky, and you know that is what it was.'); a.item('aid'); a.toast('FIRST-AID KIT · carried · use it from the top left', 'good'); }
        else if (roll < 0.55) { await a.show('', 'A roll of bandage. You use some of it on the worst of tonight, by feel, badly.'); a.heal(4); }
        else { a.sfx('gulp'); await a.show('', 'A small bottle. You take two of whatever it is, because that is what you do with small bottles. It was not for that. Everything arrives a little late and from further off.'); await a.show('guts', 'You cannot feel your teeth. You are going to be carrying this around for a while.'); a.fallout?.({ id: 'lethargy', title: 'YOU COULD NOT READ THE LABEL' }); }
        await a.show('', 'Your elbow takes the rest of the shelf with it. Glass, in the dark, for some time. Whatever else was in there is on the floor now, and nobody is going to be reading those labels.');
        a.done('cabinet');
        return;
      }
      await a.show('', 'With the light on it is the most ordinary thing you have seen all night. Every label is in the nurse\'s capitals, and every one of them means what it says.');
      await a.show('smarts', 'Read. Choose. This is what the light is for.');
      const n = await a.ask('', 'There is room in your pockets for one thing.', [
        { label: 'The first-aid tin.', note: 'carried · +8 HP when you use it, any time' },
        { label: 'The bottle marked FOR NERVES.', note: 'SANITY +2, now' },
        { label: 'The smelling salts.', note: 'LUCK +1' },
        { label: 'Shut it. Come back.' }]);
      if (n === 3) return;
      if (n === 0) { a.item('aid'); a.toast('FIRST-AID KIT · carried · use it from the top left', 'good'); }
      else if (n === 1) a.mind(2, 'for nerves');
      else a.luck(1);
      await a.show('', 'You shut the cabinet properly, the way you were taught. It stays shut.');
      a.done('cabinet');
    } }] },
  math: { name: 'Math Classroom', foe: 'projector',
    enter: [N('The desks have slid to one end of the room, because that end of the room is lower now. On the board: a proof, in chalk, that takes up the whole board and then continues on the wall.'),
      ['smarts', 'It is correct. Every line of it is correct. You very much do not want to get to the last line.']],
    people: [{ id: 'nidal', at: [0.45, -0.5], when: (S) => S.flags.nidalMath, key: 'proof', main: false, async say(a, again) {
      if (again) return a.show('nidal', 'Line nine. I mean it.');
      await a.show('', 'Nidal Hamdan is at the board in the math room with their nose a foot from the chalk, reading the proof the way you read a letter from the bank.');
      await a.show('nidal', "It's right. I've checked it twice. I'm not checking it a third time, because of what happened to my pencil.");
      await a.show('smarts', 'They got exactly as far as you would have. They stopped where you should.');
      if (a.S.done.proof) { await a.show('nidal:sad', "You read it. I can tell. You're standing like the room has more than four sides."); a.mind(1, 'not the only one who read it'); }
      else { await a.show('nidal', "If you're going to read it, don't read line nine. Go round. I've marked where."); a.luck(1); }
    } }],
    won: [N('The lamp goes out. The transparencies scatter. The top one is the detention hall from above, tonight, with ten small figures in it. There should be nine.')],
    beats: [{ id: 'proof', at: [0.0, -0.94, 1.5], label: 'The proof on the board', needs: 'light', async run(a) {
      if (await a.check('smarts', 'hard', ['You follow it to the end. The last line is a statement about how many sides the school has. It is not four. Knowing it, you can see where things are standing before they have decided to be there.', 'You lose the thread at the ninth line, and the thread, annoyed, loses you back.'])) a.give('smarts', { guard: 3, daze: 2 }, 'Proof');
      else a.mind(-1, 'the proof');
      a.done('proof');
    } }] },
  english: { name: 'English Classroom', foe: 'tv', watcher: true,
    enter: [N('Somebody wheeled the AV cart in here for the last week of term. The television is gone from it. The cart has four clean circles in the dust where the feet were.'),
      ['guts', 'It walked. Things on carts do not walk. Decide right now that you are fine with that or you are going to be no use to anybody.']],
    beats: [{ id: 'journal', at: [0.5, -0.5, 0.9], label: 'A composition book', needs: 'light', async run(a) {
      await a.show('', 'A senior journal assignment: WHERE DO YOU SEE YOURSELF IN FIVE YEARS. The name on the cover is Caleb Elac. Every page says the same thing, neatly: here.');
      await a.sanity(4, "Caleb's journal");
      await a.spark('It was tucked in the back cover.');
      a.done('journal');
    } }] },
  library: { name: 'Library', choice: 'The stacks have been pushed into a kind of wall. Somebody did that on purpose, from the inside.', watcher: true,
    enter: [N('The library is dark the way a held breath is quiet. There is candlelight at the back, low down, between the stacks.'),
      ['charm', 'Somebody is in here and is trying very hard to be nobody. You would know that posture anywhere. You invented that posture in tenth grade.']],
    people: [{ id: 'talia', at: [0.45, -0.45], when: (S) => !S.flags.talia }] },
  shop: { name: 'Woodshop',
    enter: [N('The woodshop has a customer-facing counter now. It did not have one this afternoon. There is a bell on it, and a sign: OPEN, in a handwriting that leans forward.')],
    people: [{ id: 'goescia', at: [0.2, -0.5] }] },
  security: { name: 'Security Office', foe: 'megaphone',
    enter: [N("The PA console is in here, and the wall of little grey monitors. Every monitor shows a room you have been in. In each one you are still there."),
      ['smarts', 'A recording. A delay. There is a sensible explanation and you are going to hold on to it with both hands.']],
    people: [{ id: 'wendy', at: [-0.5, 0.4], when: (S) => S.flags.wendyPhone, key: 'phone', main: false, async say(a, again) {
      if (again) return a.show('wendy', "It's still ringing. I am not going to be the one who hangs up.");
      await a.show('', 'Wendy Ma is at the security desk with the handset of the office phone against her ear. The cord comes out of the handset and stops, cut clean, about a foot down.');
      await a.show('wendy:afraid', "It's ringing.");
      await a.show('', 'It is. You can hear it from here.');
      const held = await a.sanity(4, 'the phone');
      await a.show('wendy', "Somebody picked up. They didn't say anything. They're still not saying it.");
      if (held) { await a.show('smarts', 'A dead line that answers. Put it with the tapes and the monitors: this building has been listened to for a long time. Listening is not reaching. Not yet.'); a.luck(1); }
    } }],
    won: [N('The horn hits the floor and lets out one last flat note of feedback. On the monitors, the other yous all look up at once, and then the screens are only rooms.')],
    beats: [{ id: 'tapes', at: [0.6, -0.6, 1.1], label: 'The tape shelf', needs: 'light', async run(a) {
      await a.show('', 'VHS tapes, one for every day of the year, labelled in the custodian\'s capitals. The last one is MAY 22. It is already full.');
      if (await a.check('smarts', 'medium', ["You don't play it. You read the counter instead: it has been recording for eleven years. That is useful. That means this was waited for, and anything that waits can be made to wait longer.", 'You play eight seconds of it. You are in it. You are older.'])) a.perk('sparehand', perkNames.sparehand);
      else a.mind(-1, 'eight seconds of tape');
      a.done('tapes');
    } }] },
  science: { name: 'Science Lab', choice: 'The gas taps are all open. Nothing is coming out of them, and it is coming out quite fast.',
    enter: [N('The periodic table on the wall has more rows than it had. The new ones are not in alphabet.'),
      ['smarts', 'Do not learn them. You will want them on the AP exam and there is not going to be an AP exam.']],
    people: [{ id: 'nidal', at: [0.5, 0.35], when: (S) => away(S) && !S.flags.nidalMath }],
    beats: [{ id: 'jar', at: [-0.55, -0.55, 1.0], label: 'A specimen jar', needs: 'dark', async run(a) {
      await a.show('', 'In the light it was a frog in formalin. In the dark it glows the green of a hall-pass, and it is not a frog, and it turns over to look at you.');
      const n = await a.ask('guts', 'It is in a jar. You are not. Those are good odds.', [{ label: 'Open the jar.', note: 'GUTS · risky' }, { label: 'Put it back on the shelf.' }]);
      if (n === 0) {
        if (await a.check('guts', 'medium', ['It goes up your sleeve like cold water and then it is simply part of how hard you can hit. You decide not to think about that until college.', 'It goes up your sleeve like cold water. You get the lid back on most of it.'])) a.give('guts', { hit: 5, self: 1 }, 'Not A Frog');
        else { a.hurt(3); a.mind(-1, 'the jar'); }
      }
      a.done('jar');
    } }] },
  courtyard: { name: 'The Quad',
    enter: [N('The quad is outside, which tonight is a much bigger word. The flagpole is still here. The flag is standing straight out, and there is no wind.'),
      (a) => { a.reveal('quad'); return a.wait(1500); },
      ['sofia', 'wh... what was that?'],
      ['smarts', 'Lightning. Categorically lightning. Do not write down what was standing in it.'],
      (a) => a.sanity(5, 'the sky')],
    people: [{ id: 'wendy', at: [0.62, 0.6], when: (S) => away(S) && !S.flags.wendyPhone }],
    beats: [{ id: 'flag', at: [0.0, 0.0, 1.8], label: 'The flagpole', async run(a) {
      await a.show('', "Somebody has run the Helmsley Hornets pennant up under the flag. It is the one thing out here that is the right colour.");
      if (await a.check('guts', 'hard', ['You get it down. It takes both hands and a noise you did not know you made. You tie it round your arm. The fight song has never once been good and it is going round your head and it is HELPING.', 'The halyard burns your palms and the pennant stays where it is, snapping in no wind.'])) a.perk('backbeat', perkNames.backbeat);
      else a.hurt(2);
      a.done('flag');
    } }] },
  utility: { name: "Custodian's Closet",
    enter: [N("The custodian's closet. A mop bucket, a breaker panel, a calendar from a tyre place, and a folding chair facing the panel as if somebody has been sitting watching it.")],
    people: [{ id: 'ryan', at: [-0.45, 0.35], when: (S) => away(S) && !S.flags.ryanCake }],
    beats: [{ id: 'breaker', at: [0.6, -0.7, 1.4], label: 'The breaker panel', async run(a) {
      await a.show('guts', 'Every switch is off. Throw them. All of them. There is no situation that is improved by the lights being off except the ones that are.');
      const n = await a.ask('', 'WEST WING · MAIN.', [{ label: 'Throw the breakers. Lights on, everywhere you have been.' }, { label: 'Leave the wing dark.' }]);
      if (n === 0) { a.power(); await a.show('', 'The whole wing comes up in that flat green-white. Things that were standing in corners are not standing in them. You do not know where they went instead.'); a.done('breaker'); }
    } }] },
  music: { name: 'Music Room', choice: 'The instrument cases are closed. One of them is breathing, slowly, like something asleep.', watcher: true,
    enter: [N('The risers, the upright piano, forty music stands all turned to face the door.')],
    beats: [{ id: 'piano', at: [-0.5, -0.6, 1.0], label: 'The piano', needs: 'dark', async run(a) {
      await a.show('', 'In the dark the piano is playing. It is playing the slow song from the gym, half a beat behind, the way you would play it if you had only heard it through a wall.');
      if (await a.check('charm', 'medium', ['You hum the bit it keeps getting wrong. It stops. It tries again, right. It is pleased with you, and something that is pleased with you will do a thing twice if you ask.', 'You hum the bit it keeps getting wrong. It did not want to be corrected.'])) a.give('charm', { encore: 1 }, 'Encore');
      else a.mind(-1, 'the piano');
      a.done('piano');
    } }] },
  auditorium: { name: 'Auditorium', foe: 'chaperone',
    enter: [N('The auditorium was set for graduation rehearsal: four hundred folding chairs, a lectern, a banner. Something tall is walking the rows with a clipboard, counting the chairs, and getting a number it does not like.'),
      ['charm', 'A chaperone. Of course. It is not here to hurt you. It is here to make sure you do not leave, which it has always thought of as the same thing as keeping you safe.']],
    won: [N('The bowl comes down the aisle steps one at a time and does not break. The punch does not spill. Behind the stage, the door to the bell tower stairs is open.'),
      ['guts', 'Up. The weather is up there. You have hit everything else tonight.']] },
  bell: { name: 'Bell Tower', foe: 'mammatus' },
};

// ---------------------------------------------------------------- things people say without being asked
export const barks = {
  reveal: [['sofia', 'wh... what was that?'], ['mirlande', "Ohh, my head. I can't..."], ['hunter', "Don't look at it. Keep walking."], ['sofia', 'Did the sky just... no. No.'], ['mirlande', 'That was lightning. That was only lightning.'], ['hunter', '...you saw that too. Okay. Okay.']],
  dark: [['hunter', 'Something moved. Light. Now.'], ['sofia', "I don't like how quiet it got."], ['mirlande', "The dark has a texture. That's not a thing. Is that a thing?"]],
};

// ---------------------------------------------------------------- the opening
// Jimmy's onboarding draft, beat for beat: the hallway, the practice fight,
// detention, the egg, what was Mr. Katz, the window, the search party. The
// room is an ordinary classroom on an ordinary evening until the egg lights.
const six = ['charity', 'wendy', 'ryan', 'shaun', 'nidal', 'caleb'];
export async function intro(a) {
  a.music('day');
  a.S.flags.cardUp = true;
  a.card('HELMSLEY HIGH SCHOOL<br><small>MAY 22, 2004 · PROM NIGHT · 7:40 PM</small>');
  await a.scene([
    N('The gym doors are propped open with a chair, and the prom is leaking out: a slow song, a rented light, four hundred people pretending tonight is their last. The sun is just beginning to set.'),
    N('Sofia Kravchenko has come out for air. The scent inside is floor wax and cucumber-melon body spray.'),
    ['charity:smug', 'Oh my God, Sofia. Did that dime-store dress come with the jacket, or did the jacket come with herpes?'],
    ['sofia:smug', "It's 2004, Charity. You can just say you don't like it."],
    ['wendy:smug', "She doesn't like it."],
    ['charm', 'Wendy Ma has repeated and affirmed every opinion Charity Brookman has ever said, without fail, for four years straight. It might be the most stable relationship in the building.'],
    ['sofia', "Dime-store, Wendy? Dime stores don't exist any more. If they did, everything in one would still cost more than your IQ."],
    ['wendy:angry', "Oh... Oh yeah... well! Your IQ is about to not exist. Once I'm done with you!"],
    ['mirlande:angry', 'Leave her alone, you two. As student body president, it is within my authority to...'],
    ['charity:angry', "Stay out of it, Mirlande. This isn't a bake sale."],
    ['guts', 'There it is. That is the bell. Somebody is getting a corsage rearranged.'],
    N('<b>THREE DICE.</b> One for each of you. Hunter hits, Mirlande guards, Sofia mends. Each of them can do a little of what the other two do, and each die has one blank face. Click a die to keep it, reroll the rest, then commit. This one is only a hallway fight. Nothing here leaves a mark.'),
  ]);
  // Hunter is in detention already: this one is Sofia and Mirlande, and it is broken up after three rounds whoever is ahead.
  await a.fight('duo', { practice: true, party: ['sofia', 'mirlande'], rounds: 3, teach: true, hold: true, keeps: true });
  a.sfx('bell');
  await a.scene([
    ['katz:angry', 'Brookman! Ma! Kravchenko! Saint! No fighting in the hallway. Detention. NOW.'],
    ['charity:afraid', "WHAT? It's PROM. They haven't even announced queen."],
    ['sofia:sad', 'Vice Principal Katz, Mirlande and I were just defending ourselves.'],
    ['mirlande:afraid', 'Please do not put this on my permanent record.'],
    ['katz', 'No excuses, ladies. All of you. And I am confiscating your personal effects.'],
  ]);
  a.card(null);
  a.S.flags.cardUp = false;
  await a.redraw();
  await a.scene([
    N('Detention Hall. Room 104. The sun is going down over the staff car park and coming in flat through the west windows, and it is quite crowded in here for a prom night.'),
    N('Hunter Bast, who is always here. Nidal Hamdan, arms crossed. Shaun Davis and Ryan Fickman, troublemaker meatheads. And in the back corner, Caleb Elac, as still and silent as always.'),
    ['ryan:smug', 'Wow. Miss Model UN, slumming it with the delinquents.'],
    ['mirlande:afraid', "I'm already into Yale. Early decision is legally binding. I'm already into Yale. Early decision is legally binding."],
    ['sofia', 'Those appear to be the only words she has right now.'],
    ['wendy:smug', 'Move. Back left is ours.'],
    ['nidal:angry', "I'm not... you know what? Whatever. You aren't worth it."],
    ['charity:smug', 'You too, Area 51. Time to move.'],
    ['caleb:sad', 'I...'],
    ['sofia', 'Hey, Hunter.'],
    ['hunter', 'Hey.'],
    ['charm', 'One syllable, and he moved his bag off the next chair before he said it. Hunter Bast has been saving you a seat in detention since October and would die before admitting it.'],
    ['wendy', "Hiiii, Shaun. How'd you get stuck in here?"],
    ['shaun:sad', 'Ryan got us caught spiking the punch. Again.'],
    ['ryan:smug', 'Worth it, bro. Ms. Lopez is already telling Principal Williams about her divorce.'],
    ['katz:angry', 'QUIET. All of you.'],
    N('The vice principal shuts the door behind him, sits on the edge of his desk with his bin of confiscated things, and begins a speech he has given before. His hand goes looking in the bin for something to hold.'),
    (x) => { x.egg(0.25); x.sfx('hum', { dur: 3 }); },
    N('It finds a small egg-like object. Glinting in the setting sun. He turns it over without looking at it, the way you would a stapler.'),
    ['katz:sad', 'To think that I have to discipline you on prom night. Before the DJ even got to the Hootie song I requested.'],
    ['katz:sad', "I can't even begin to tell you how disappointed I am in each of you."],
    ['katz', "You're all supposed to be prepared for graduation next week."],
    (x) => { x.egg(0.6); },
    ['katz:angry', "But if any of you think you're ready for the kind of challenges you are about to face, then you've got anoth..."],
    (x) => { x.egg(1); x.sfx('hum', { dur: 2 }); return x.wait(900); },
    ['katz:afraid', 'Huh?'],
  ]);
  // The egg goes off. The evening flickers, and then it is the other place and always was.
  a.wave();
  a.tear('loss');
  setTimeout(() => a.reveal('orb'), 1500);
  a.S.flags.turned = true;
  for (const id of six) a.pose(id, id === 'caleb' ? 'idle' : id === 'ryan' || id === 'wendy' ? 'fallen' : 'cower');
  for (const id of ['sofia', 'mirlande', 'hunter']) a.pose(id, 'startle', 4);
  a.pose('katz', 'startle', 6);
  await a.turn();
  a.egg(0);
  await a.scene([
    N('The room goes over. Everybody is on the floor except Caleb Elac, who did not fall down.'),
    N('The chalkboard is running. The walls stop at different heights, because they are finished being walls. There is a colour under the door that the art department does not stock.'),
    N('What gets up behind the desk has his tie, and his comb-over, and his argyle socks, and far too much else.'),
    ['wendy:afraid', 'AAAAAAAAAAAHHH!'],
    ['mirlande:afraid', 'V... Vice Principal Katz?!'],
    ['shaun:afraid', "Uh. I don't think that's Vice Principal Katz any more."],
    ['hunter:angry', "It'll kill us if we don't do something right now."],
    ['guts', 'Finally. An adult you are allowed to hit.'],
  ]);
  let won = (await a.fight('katz')).won;
  while (!won) {
    await a.scene([N('The tape jumps. You are on the floor of Detention Hall and it is getting up behind the desk again, exactly as it did before.'), ['smarts', 'Keep the guard die when it is winding up. Guard does not carry over, so spend it on the turn that needs it.']]);
    won = (await a.fight('katz')).won;
  }
  a.S.flags.katzDown = true;
  for (const id of six) a.pose(id, null);
  await a.redraw();
  await a.scene([
    ['sofia:sad', 'Is everyone... okay?'],
    ['charity:angry', 'Obviously not. I cannot believe you just killed Vice Principal Katz.'],
    ['mirlande:sad', "N-no. We didn't. We couldn't..."],
    ['hunter', 'We had to. It was us or that.'],
    ['caleb', 'It was not Katz.'],
    ['ryan:afraid', 'Then what the hell was it? What the hell is happening?'],
    ['nidal', 'Hell is about right. Look.'],
    N('Out of the window there is no car park and no town. There is a red sky with a black sun in it where the real one was, and the school, on a raft of its own foundations, going nowhere in particular.'),
    (x) => { x.reveal('window'); return x.wait(1500); },
    ['hunter:afraid', 'Jesus.'],
    ['nidal:sad', "I don't know where we are, but it doesn't look like anywhere he'd go."],
    ['sofia:afraid', 'wh... what was that? In the sky. Behind the lightning.'],
    N('<b>MIND.</b> Top left: five Sanity Dice. When something gets at you, you roll all of them against a number. Fall short and one cracks, and a cracked die carries a sin until it is mended. Crack it again and it is gone. Lose all five and nobody is holding the camera.'),
    (x) => x.sanity(3, 'what was standing in the lightning'),
    ['smarts', 'Lightning. You are choosing to believe it was lightning, and that choice is going to get more expensive as the night goes on.'],
    ['shaun', 'We need to find out what is going on.'],
    ['mirlande', 'What we need is a search party. Somebody else might have survived... whatever that was.'],
    ['wendy:afraid', 'You want some of us to go OUT there? With more of those?'],
    ['charity:smug', 'I nominate you, Student Body President.'],
    ['mirlande:afraid', 'I...'],
    ['sofia', "I'll go with you, Mirlande. I'd rather die out there than die waiting in here."],
    ['hunter', 'Me too.'],
    ...(!a.cards ? [
      ['mirlande', 'Just us three, then. Let’s start with the door by the copier. Shaun, keep everybody else here.'],
      ['shaun', 'Give me a yell if you need me.'],
    ] : [
      ['shaun', "Then I'll take the corridor. Anything that comes down it gets me first."],
      ['nidal', 'The lab has instruments. I want a number for that sky.'],
      ['charity', "I am going to lie down in the nurse's office, and nobody is going to say one word about it."],
      N('Wendy has already gone, quickly, the way you leave to meet a car. Ryan has gone too, in the other direction, faster.'),
      (x) => { x.S.flags.scattered = true; x.tear('hit'); return x.redraw(); },
      N('When the picture steadies, Detention Hall is mostly desks. Caleb has not moved.'),
      N('<b>SEARCH AND RESCUE.</b> Find anyone who is left. Find the way up to the bell tower, where the weather is coming from. The class has not stayed put: you will come across them around the wing, some of them more than once, and some of them have something for you. <small>LUCK rerolls a dice check. You have three.</small>'),
    ]),
  ]);
  a.S.flags.at = 'lobby';
}

// ---------------------------------------------------------------- the ends
export const outro = {
  // The last Sanity Die goes, and what is underneath the picture is looking at you.
  bottom: [N('The last of the dice goes. The picture goes with it.'), N('For a while there is nobody holding the camera.'), N('Then there is something where the picture was, and it has been waiting for the tape to run out.')],
  // If you get through it.
  back: (S) => [N('Detention Hall. Your own hands. The camcorder is on the floor, still running, pointed at a ceiling tile.'),
    ['mirlande:afraid', "Ohh, my head. I can't... how long was I... don't tell me how long."],
    ['caleb', S.flags.met > 1 ? 'It lets you go again. It is learning what you look like.' : 'You looked at it and you came back. Nobody does that. I did not think anybody could do that.'],
    N('Your head is your own again, all of it. You would rather not think about what it cost to have that noticed.')],
  // Dying here does not take (the pitch: an inexplicable rebirth, face down at your desk).
  dead: (S) => [N('The picture rolls once and holds on blue.'), N('VIDEO LOSS · AV CART 3'),
    N('You are face down on a desk in Detention Hall. The clock over the door says it is earlier than it was. Everybody is looking at you, and nobody will say what they saw.'),
    ['caleb', S.flags.died ? 'Again. It does not like to keep you. I do not know why it is like that for us and not for the others.' : 'You came back. The chaperones did not. I do not know why it is different for us.']],
  cleared: (S, a) => [
    N('The cloud comes apart into a rain of ordinary things: a toaster, a lamp, a rotary phone, landing on the roof of Helmsley High with the sound of a kitchen being dropped.'),
    N('From the bell tower you can see all of it. The school on its raft. The other rafts, going away. And very far off, where the lightning lives, the thing that the cloud was the smallest part of, which has stopped walking, and has turned.'),
    ['smarts', 'It knows where the school is now. On the other hand, so do you. That is the first true thing anyone has learned tonight.'],
    ...(a && !a.cards ? [
      N('A latch lifts behind you. Through the door, a vending machine hums beside another flight of stairs. Somewhere below, a whistle blows.'),
    ] : [
      S.flags.talia ? ['hunter', 'We found one. Torres. That is one more than they thought we would.'] : ['hunter', 'We did not find anybody. We go again tomorrow. Whatever tomorrow is here.'],
      ['sofia:sad', "Back to detention, then. God. I can't believe that's the good news."],
      N('<b>END OF TAPE · NIGHT ONE</b><br><small>The tape is changed. The next one is already labelled.</small>'),
    ]),
  ],
};
