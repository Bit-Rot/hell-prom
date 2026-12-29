// The third night, as written. The door of Detention Hall opens on the front
// office: the staff room, the records, the vice principal's own door. Now and
// then the school shows them the evening they left, in sunlight, for less than
// a second. The premise and cast are the team's; the egg, Mr. Katz and
// Asomosa come from the team's pitch and Jimmy's onboarding draft.
import { perkNames, foes } from './tape-script.mjs';
import { seats, katzDesk, katzChair } from './tape.mjs';

const N = (t, o) => ['', t, o];
const has = (...ids) => (S) => ids.every((id) => S.party.includes(id));
const lacks = (id) => (S) => !S.party.includes(id);
const m = (name, dmg = 0, extra = {}) => ({ name, dmg, ...extra });
const office = (S) => S.flags.office ?? 0;
export const bondNames = { sweet: 'sweet on each other', close: 'in each other\'s corner' };

// ---------------------------------------------------------------- what lives in the front office
// The one behind the last door is staged a little: it gets bigger as the fight
// goes on, and when it is about to use the light it looks like him again.
const art = (name) => './assets/isometric/tape/' + name + '.webp';
let turns = 0;
const grown = {
  open(root) { turns = 0; root.dataset.foe = 'principal'; },
  draw(s, root) {
    const img = root.querySelector('.battle-foe img'), move = s.foe.moves[s.at % s.foe.moves.length];
    const on = !!move?.lure && s.foeHP > 0 && s.hp > 0;
    if (img && img.dataset.lure !== String(on)) { img.dataset.lure = String(on); img.src = art(on ? 'cast/katz' : 'foes/principal'); }
    root.classList.toggle('lured', on);
    root.style.setProperty('--grow', String(1 + Math.min(0.42, s.turn * 0.06)));
  },
  close(root) { delete root.dataset.foe; root.classList.remove('lured'); root.style.removeProperty('--grow'); const img = root.querySelector('.battle-foe img'); if (img) delete img.dataset.lure; },
  turn(out, a) {
    a.grow(Math.min(1, ++turns / 7));
    // She is not there for this part.
    if (a.S.flags.office === 4) a.S.flags.office = 4.5;
    if (out.move?.lure && !out.won) { a.sfx('lure'); a.sun('1111101111'); }
    if (out.move?.heal && !out.won) a.sfx('gulp');
  },
};
// What is left in the office once it is down, while you are still standing in it.
async function afterwards(a) {
  const S = a.S;
  a.music(null);
  await a.scene([
    N('It comes apart the way a filing system does: all at once, and into paper. The drawers come out of it, and the socks, and the tie with the little hornets. The stalk lets go of the strip light last.'),
    N('What is left on the rug: a lanyard. MR. KATZ · VICE PRINCIPAL · STAFF SINCE 1993. And a clipboard. SIGN-OUT SHEET. One name on it, in round handwriting: W. Ma, ' + a.clock() + '. COLLECTED BY: a ruled line.'),
    ['smarts', 'Collected by. The same line that signed for the camera, and brought the egg, and has been somebody\'s guardian for eleven years.'],
    N('The switch is still by the door. It still works. You know that without trying it.'),
  ]);
  const n = await a.ask('', 'The switch.', [{ label: 'Turn it on. Once.', note: 'SANITY CHECK 6' }, { label: 'Leave it off.' }]);
  if (n === 1) { await a.show('', 'You leave it off. You will think about that switch for the rest of your life, however long that turns out to be.'); a.mind(1, 'leaving it off'); return; }
  a.light('bell', true);
  S.flags.office = 5;
  a.music('day');
  await a.redraw();
  await a.wait(1000);
  await a.scene([
    N('The office. The sun. Mr. Katz on the edge of his desk, not looking up. And in one of the two chairs for the sent-down, with her ankles crossed and her bag on her knee, waiting to be collected: Wendy Ma.'),
    N('She is watching the door. She sees you. She gives you a small wave, the kind you give somebody from school when you run into them at the shops.'),
    ['charm', 'It is her. It is the last frame of her, and the best one. She will be sitting there every time anybody turns that light on, for as long as there is a switch.'],
    ['guts', 'You could go and sit in the other chair. That is what the other chair is for.'],
  ]);
  await a.sanity(6, 'the second chair');
  a.light('bell', false);
  a.music(null);
  await a.redraw();
  await a.show('', 'You turn it off. Somebody will always have to. That is what it costs to have a switch.');
}
Object.assign(foes, {
  hold: { name: 'Stuffhead · Please Hold', art: 'hold', model: 'hold', height: 2.7, kind: 'fight', hp: 17, sound: 'hold',
    blurb: 'A cardigan, a lanyard, sensible shoes. Where the head goes, a beige desk telephone with the handset off the hook. Every line on it is flashing. It has been about to put you through since Friday.',
    moves: [m('Your call is important', 5), m('Transfers you (SANITY 4)', 4, { mind: 1 }), m('Puts you on hold', 3, { jam: true }), m('Line two is flashing', 0, { guard: 4 })] },
  tardy: { name: 'Stuffhead · Tardy', art: 'tardy', model: 'tardy', height: 2.8, kind: 'fight', hp: 16, sound: 'tardy',
    blurb: 'A hall-duty blazer with a pink pad in the pocket. Where the head goes, a wall clock in a wire cage. The hands go whichever way suits it. You are late. You were late before you came in.',
    moves: [m('Marks you late', 5), m('Winds itself back', 0, { heal: 4 }), m('Five more minutes (SANITY 4)', 4, { mind: 1 }), m('The long hand', 7, { tell: 'swing' })] },
  cctv: { name: 'Stuffhead · Closed Circuit', art: 'stuffhead-tv', model: 'stuffhead-tv', height: 2.75, screen: [0.8, 0.5], kind: 'fight', hp: 17, sound: 'tv',
    blurb: 'The good suit again, or one like it. The set it has for a head is showing this room, from above and a little behind, a second and a half ago. You watch yourself notice.',
    moves: [m('Plays it back', 5), m('You, from behind (SANITY 5)', 4, { mind: 2 }), m('Rewinds you', 4, { snag: 1 }), m('Zooms', 0, { guard: 4 }), m('Freeze frame', 7, { tell: 'swing' })] },
  substitute: { name: 'The Substitute', art: 'substitute', model: 'substitute', height: 3.3, kind: 'elite', hp: 22, sound: 'substitute',
    blurb: 'Very tall, in a mustard cardigan, with a seating chart. Where the head goes, an apple, polished, with one bite out of it. The bite is healing. It does not know any of your names and it is going to use them anyway.',
    moves: [m('Takes attendance', 5), m('Pop quiz', 5, { jam: true }), m('Says your name nearly right (SANITY 4)', 4, { mind: 1 }), m('Polishes the apple', 0, { guard: 5 }), m('Sends you to the office', 8, { tell: 'swing' })] },
  principal: { name: 'The Vice Principal', art: 'principal', model: 'principal', height: 4.3, kind: 'boss', hp: 28, gone: 'NOTHING REMAINS?', sound: 'principal', grow: 0.34, stage: grown, after: afterwards,
    blurb: 'It has kept growing since the detention room. Somewhere in it are the tie and the comb-over and the argyle socks, a long way apart from each other now. The strip light hangs off the front of it on a stalk, the way a lure hangs off the kind of fish that lives where there is no sun.',
    moves: [m('Take a seat', 4, { jam: true }), m('It is all on file', 4, { dot: 2 }), m('THE LIGHT COMES ON (SANITY 5)', 3, { mind: 2, lure: true }), m('Makes room', 2, { guard: 3, heal: 2 }), m('A word with your parents', 4, { snag: 1 }), m('Swallows', 10, { tell: 'swing' })] },
});
Object.assign(perkNames, {});

// What they say when the evening shows itself.
export const barks3 = {
  sun: [
    ['sofia:afraid', 'Was that the car park?'], ['sofia', 'I could smell the grass. I could SMELL it.'], ['sofia:sad', "Don't. Don't show me that again."],
    ['mirlande', "It's Friday out there. It is still Friday."], ['mirlande:afraid', 'Same frame. The flag has not moved.'],
    ['hunter:sad', '...Cody.'], ['hunter', "Don't look at it. That's what it's for."],
    ['shaun:afraid', 'The sprinklers are on. On the field. Right NOW.'], ['shaun', 'Okay. That was real. Was that real?'],
    ['nidal', 'Six tenths of a second. Same as the last one.'], ['nidal:afraid', 'Nothing in it was moving. Did you see? Not one thing.'],
    ['caleb', 'It is not a window. It is a photograph somebody is holding up.'], ['caleb:sad', 'Please do not walk toward it.'],
  ],
};

// ---------------------------------------------------------------- the third morning
export async function camp3(a) {
  const S = a.S;
  a.music('camp');
  await a.scene([
    N('DETENTION HALL · "MORNING", AGAIN<br>' + (S.flags.water ? 'There is water now, in everything that will hold water.' : 'The water is still in the pool, with whatever sits over it.') + ' The sheet cake is finished. Somebody cut it into eleven, and nobody will say who had the last piece.'),
    ['mirlande', 'Eleven pieces, eleven people. That is one thing in here that has come out even.'],
    ['nidal', 'Mirlande. Count us.'],
    N('She counts. She is good at it; she has counted quorums since seventh grade. Sofia. Hunter. Shaun. Nidal. Caleb. Herself. Charity, Wendy, Ryan.' + (S.flags.talia ? ' Talia.' : '') + ' She gets to the end and her finger is still up.'),
    ['mirlande:afraid', (S.flags.talia ? 'Ten.' : 'Nine.') + ' I have written ELEVEN on that board for two days. I counted eleven. I would swear to it in front of the school board.'],
    ['smarts', 'You did count eleven. Both times. You count a room the way you were taught to: everybody present, including whoever is taking the minutes.'],
    N('The AV cart is in the corner, where it has been since Friday. The deck on it is running. It has been running the whole time. Nobody put a tape in it. There is one in it now, and the label says ASOMOSA in a hand that leans the wrong way.'),
    ['ryan', 'So play it.'],
    ['charity:angry', 'Do NOT play it.'],
    N('Somebody plays it. Afterwards, nobody will agree on who.'),
    (x) => x.sfx('eject'),
    N('The television shows a classroom from high up in one corner. Sunlight. Nine students at nine desks. Mr. Katz sitting on the edge of his, holding up something the size of an egg, halfway through a word. In the corner of the picture: MAY. 22 2004, ' + a.clock() + '. The numbers are not moving.'),
    ['sofia:afraid', "That's us. That's Friday."],
    ['nidal', "It isn't playing. Look at the counter. It's on pause."],
    (x) => x.sun('1111011111111111111111'),
    N('And then, for about a second, it is not on the television. It is the room. Sun through whole windows. Desks in rows. A mower, somewhere. Cut grass, which is the exact smell of being about to graduate. Then the dark comes back like a breath being let go.'),
    ['shaun:afraid', 'Okay. Everybody saw that. Tell me everybody saw that.'],
    ['wendy', "My dad's car was in the car park."],
    N('It is the first thing Wendy Ma has said in three days that Charity Brookman did not say first.'),
    ['charity', 'Wendy. Your dad\'s car is always in the car park. He picks you up from everything.'],
    ['wendy:sad', '...Yeah.'],
    ['charm', 'That was not a yeah. That was a door being closed very quietly, so as not to wake anybody.'],
    ['ryan', "It's gas. I'm serious. The boiler under the gym. My uncle had carbon monoxide one winter and he thought the dog was reading to him. We're all lying on the floor of the gym right now, and somebody is about to open a window."],
    ['nidal', 'One hallucination, with consistent geometry, shared by everyone in this room, for sixty hours. I would love that. I have run it four ways and it does not come out.'],
    ['talia', "Or it's the other thing. It's all still there, one second to eight, and we're what fell out of it.", { if: (s) => s.flags.talia }],
    ['caleb', 'It is still there. I can tell you that much. It has been stopped, the way you stop a tape, by somebody who wants to look at one frame for a long time.'],
    ['weird', 'THE FAVOURITE HAS THE REMOTE.'],
    ['mirlande', 'Fine. Then I want facts. Look at the door.'],
    N('Through the little wired window in the door of Detention Hall: a corridor with a carpet runner, and a rack of pamphlets about college. The front office. Where the files are.'),
    ['mirlande', 'Mr. Katz took that egg off somebody. He writes everything down. He wrote ME up for a banner that was two inches over regulation. So there is a form. Three people. We find out whose egg it was, and we find out who I have been counting.'],
    N('<b>THE THIRD NIGHT · THE FRONT OFFICE.</b> Talk to the room, then choose three at the door. Out there you will see it again, now and then: the evening you left, for less than a second. It costs a little to look at. And some of you have got used to each other. If two of them go out together, find them somewhere quiet: the band room, the sick bay, the lost property.'),
  ]);
  S.flags.at = 'lobby';
}

// ---------------------------------------------------------------- what the room says on the third night
export const talk3 = {
  async wendy(a, again) {
    if (again) return a.show('wendy', 'It was his car. I know his car.');
    await a.show('', 'Wendy Ma is at the window. There is nothing in the window. She is standing where you would stand if there were.');
    await a.show('wendy', 'Do you think they can see us? From in there. If we can see them.');
    await a.show('charm', 'She is not asking about "them".');
    await a.show('wendy:sad', "He was meant to pick me up at eleven. He's never late. He's been away. On business. Since March. So it couldn't have been his car.");
    await a.show('wendy', 'It was his car.');
    await a.show('', 'She has not told Charity where her father has been since March. She has just very nearly told you. You understand that this is the most she has ever trusted anybody, and that she did it by accident.');
    a.mind(1, 'being told something');
  },
  async charity(a, again) {
    if (again) return a.show('charity', 'When I wake up I am going to be so nice to people. For, like, a week.');
    await a.show('charity', "It's a hospital. That's what this is. We're in a hospital and they've got us on something, and when I wake up my mother is going to be holding my hand and wearing the wrong colour for it.");
    await a.show('charity:sad', "Wendy hasn't agreed with me since yesterday. Not once. It's like talking in a room with carpet on the walls.");
    await a.show('charm', 'For four years she has had her own voice handed back to her a second later, slightly smaller. She has only just found out what the room sounds like without it.');
    await a.show('charity', 'Whatever. Take this. I am not going out there, so my luck is just sitting here doing nothing.');
    a.luck(1);
  },
  async ryan(a, again) {
    if (again) return a.show('ryan', "Gas. I'm telling you. Somebody open a window.");
    await a.show('ryan', "If it's gas then none of it happened. You get that? Then the gym's fine. Then everybody in the gym is just... in the gym.");
    await a.show('ryan:sad', "I need it to be gas, man. I was at the punch table. I was being a jerk to some sophomore about his tie. That can't be the last thing I did to anybody.");
    await a.show('guts', 'He has been the second-biggest thing in every room for four years and it turns out there was a person in there the whole time. Bad luck for him. He would have preferred not to know.');
    await a.show('ryan', 'Take my water. I had mine.');
    a.supply(2); a.toast('+2 supplies', 'good');
  },
  async talia(a, again) {
    if (again) return a.show('talia', 'Keep the chalk on the frame. If the chalk goes, run.');
    await a.show('talia', "I've been reading them like cards. The glimpses. Same picture every time means it isn't a vision, visions wander. It's a card somebody keeps turning face up. Somebody's showing us their hand.");
    await a.show('talia:afraid', "And in tarot, when the one card you keep getting is the nice one? That's not luck. That's the reader.");
    const n = await a.ask('talia', 'I can chalk something on you before you go. It will either help or it will be a drawing on your arm.', [{ label: 'Go on, then.' }, { label: 'Save your chalk.' }]);
    if (n === 0) { await a.show('', 'She draws an eye, shut, on the inside of your wrist. It is cold for longer than chalk should be.'); if (!a.mend()) a.luck(1); }
  },
  async nidal(a, again) {
    if (again) return a.show('nidal', 'Six tenths of a second, on average. I am building a sample.');
    await a.show('nidal', "I've timed four of them. It's the same frame. Same angle on the flag, same eight tenths of a second of the mower. It isn't a window. A window would have moved on by now.");
    await a.show('nidal:afraid', "Which is worse, I think. If it had moved on, they'd be looking for us. If it's stopped, nobody has even noticed we're gone. Nobody out there has finished blinking.");
    a.luck(1);
  },
  async shaun(a, again) {
    if (again) return a.show('shaun', 'One boring Friday. That is the whole ask.');
    await a.show('shaun', 'I saw the field. Sprinklers going. I used to hate that field. Two-a-days in August, I used to lie on it and think: eleven more months, ten more months.');
    await a.show('shaun:sad', "I'd give the scholarship for one more boring Friday on it. I mean that. I'd shake on it. Who do I shake with?");
    await a.show('guts', 'Do not ask that question out loud in this building. Something will put out a hand.');
    a.heal(3);
  },
  async caleb(a, again) {
    if (again) return a.show('caleb', 'If you see a straight line where a name should be: that is where they have been.');
    await a.show('caleb', 'Asomosa is my elder. By one of your centuries, about. The one who said yes to everything, and was praised, and was not sent.');
    await a.show('caleb:sad', 'They enrolled me here. They sign the forms. I have never been to a parents\' evening where I was not also, in some sense, the parent. They are very good at being nobody in a photograph.');
    await a.show('weird', 'THEY HAVE BEEN IN THE ROOM THE WHOLE TIME. THAT IS NOT THE SAME AS BEING ONE OF THE PEOPLE IN IT.');
    await a.sanity(4, 'what Caleb calls family');
  },
  async sofia(a, again) {
    if (again) return a.show('sofia', 'Best news all week. I mean it.');
    await a.show('sofia', "If it's on pause then my parents don't know I'm gone yet. Nobody's phoned anybody. Nobody's decided what I did.");
    await a.show('sofia:smug', "Honestly? Best news all week. I'd like it noted that the best news all week was that time has stopped.");
    a.mind(1, 'the best news all week');
  },
  async mirlande(a, again) {
    if (again) return a.show('mirlande', 'I keep counting. It keeps coming out wrong in the same direction.');
    await a.show('mirlande', "I don't miscount. I want that understood. I have done every head count on every field trip since I was twelve, and nobody has ever been left at a rest stop.");
    await a.show('mirlande:afraid', 'So either I have started being wrong, or I have been right, and there is somebody in this room I can count and cannot see. I have been deciding which of those I would rather have. I have not got far.');
    a.luck(1);
  },
  async hunter(a, again) {
    if (again) return a.show('hunter', 'One second to eight. He is fine for as long as it is one second to eight.');
    await a.show('hunter', "Cody's at Mrs. Alvarez's till ten. If it's one second to eight in there, then he's on her couch with the dog, and he's fine. He stays fine for exactly as long as it stays one second to eight.");
    await a.show('hunter:sad', "You all want somebody to press play. I get it. I keep thinking I don't.");
    await a.show('guts', 'There it is. The thing under the thing. He would stay here for ever if it kept one room of the world shut.');
    a.mind(1, 'saying it');
  },
};

// ---------------------------------------------------------------- two of them, somewhere quiet
// Who has come to mean something to whom. Where there is a choice, it is theirs
// to make and yours to make for them; nobody is sweet on two people at once.
const free = (a, ...ids) => !Object.entries(a.S.bonds ?? {}).some(([k, v]) => v === 'sweet' && ids.some((id) => k.split('+').includes(id)));
const sweet = (a, label, note = 'more than friends') => ({ label, note });
export const pairs3 = [
  { id: 'sofia-hunter', who: ['sofia', 'hunter'], async run(a, where) {
    await a.scene([
      N(where === 'dance' ? 'The slow song comes out of the band-room stereo half a tone flat. It is still, unmistakably, the slow song.' : 'It is quiet enough, for once, to hear somebody deciding to say something.'),
      ['hunter', "I don't dance."],
      ['sofia:smug', 'Nobody asked you.'],
      ['hunter', '...I was going to ask you. Friday. I had a whole thing. I moved my bag and everything.'],
      ['charm', 'He has rehearsed this exactly as far as the bag. After the bag it is open country.'],
    ]);
    const can = free(a, 'sofia', 'hunter');
    const n = await a.ask('sofia', 'Hunter Bast is looking at a music stand as if it owed him money.', [
      ...(can ? [sweet(a, 'Take his hand. "So ask."')] : []),
      { label: '"Dance with me anyway. As the friend who saves me a seat."', note: 'friends' }]);
    if (can && n === 0) {
      await a.scene([
        ['hunter', 'Will you... yeah. This. Will you do this. With me.'],
        ['sofia', "It's 2004, Hunter. You can just say prom."],
        N('They dance the way people dance in a kitchen. Not well. He counts under his breath. She lets him.'),
        (x) => x.sun('111111111111111'),
        N('For one second there is a gym, and four hundred people, and a rented light going round, and nobody in it is looking at the two of them at all, which is the kindest thing a crowd can do.'),
        ['guts', 'You said you would walk through every one of those things out there. You have just found out the list is one name longer than you thought.'],
      ]);
      a.bond('sofia', 'hunter', 'sweet');
    } else {
      await a.scene([
        N('He is relieved, and then, a second later, he works out what he is relieved about, and is a little less relieved. He dances anyway. He is terrible. It is the best four minutes of the week.'),
        ['sofia', 'You still owe me a seat. For ever. That was the deal.'],
        ['hunter', "It's a heavy bag. I'll keep moving it."],
      ]);
      a.bond('sofia', 'hunter', 'close');
    }
    a.mind(2, 'one song');
  } },
  { id: 'mirlande-nidal', who: ['mirlande', 'nidal'], async run(a, where) {
    await a.scene([
      ['nidal', "I ran the numbers on something. I'd like a second opinion."],
      ['mirlande', 'Go on.'],
      ['nidal', 'Probability that the student body president goes to the prom with somebody, given that she organised the prom. I had it at point nine. Observed value: she stood by the punch, with a clipboard, on her own.'],
      ['mirlande:sad', 'Nobody asked. It is fine. I am the kind of person who gets asked to run things.'],
      ['nidal:sad', "I didn't ask, because I assumed somebody had. That is bad methodology. I would like to correct it."],
      ['smarts', 'They are asking you to the prom. During the prom. ' + (where === 'rest' ? 'In a sick bay.' : where === 'coats' ? 'In a cupboard full of coats.' : 'With the band gone.') + ' It is the most organised thing anybody has ever done for you.'],
    ]);
    const can = free(a, 'mirlande', 'nidal');
    const n = await a.ask('mirlande', 'Nidal Hamdan has stopped breathing, for accuracy.', [
      ...(can ? [sweet(a, '"Yes. Motion carried."')] : []),
      { label: '"As my friend? Yes. Obviously yes."', note: 'friends' }]);
    if (can && n === 0) {
      await a.scene([
        ['nidal', 'Carried by what margin?'],
        ['mirlande:smug', 'Unanimous. I have the only vote.'],
        N('They hold hands the way two people sign something: carefully, and looking at it. Nidal Hamdan, who has spent a year learning how to be seen, is being looked at, on purpose, by somebody who writes things down. It is going in the minutes.'),
      ]);
      a.bond('mirlande', 'nidal', 'sweet');
    } else {
      await a.scene([
        ['nidal', 'Friend is good. Friend is a result. I can publish friend.'],
        ['mirlande', 'You are getting the cake either way. THEY, a foot high. Carrot.'],
      ]);
      a.bond('mirlande', 'nidal', 'close');
    }
    a.mind(2, 'being asked');
  } },
  { id: 'nidal-shaun', who: ['nidal', 'shaun'], async run(a) {
    await a.scene([
      ['shaun', 'Can I ask you a tutoring question?'],
      ['nidal', 'We are not in a library. There is no library. But yes.'],
      ['shaun', 'Why did you keep doing it? Tuesdays. You could have had anybody. People who would have got it faster.'],
      ['nidal', 'You brought snacks.'],
      ['shaun:sad', "Come on. It wasn't the snacks."],
      N('Nidal Hamdan takes off their glasses, cleans them on nothing, and puts them back on. It is the longest anybody has ever seen them go without a number.'),
      ['nidal:sad', 'You are the only person in that school who looked at me while I was explaining something, and not at the page. I thought that was worth a Tuesday.'],
    ]);
    const can = free(a, 'nidal', 'shaun');
    const n = await a.ask('shaun', 'Shaun Davis has won every toss he ever called. He has no idea what to call.', [
      ...(can ? [sweet(a, '"I wasn\'t looking because of the math."')] : []),
      { label: '"Best teacher I ever had. That is on the record."', note: 'friends' }]);
    if (can && n === 0) {
      await a.scene([
        ['nidal', '...I am going to need you to show your working.'],
        ['shaun:smug', "Yeah. I'm slow at the reading. Give me a few Tuesdays."],
        ['smarts', 'Revise your estimate of him again. Upward. You are running out of scale.'],
      ]);
      a.bond('nidal', 'shaun', 'sweet');
    } else {
      await a.scene([['nidal', 'On the record. Good. I will cite it.'], ['shaun', 'I still owe you about four hundred bags of chips.']]);
      a.bond('nidal', 'shaun', 'close');
    }
    a.luck(1);
  } },
  { id: 'shaun-hunter', who: ['shaun', 'hunter'], async run(a) {
    await a.scene([
      N('Shaun Davis takes a quarter out of his sock. He has carried it in his sock for every game since he was nine.'),
      ['shaun', 'Call it.'],
      ['hunter', 'For what?'],
      ['shaun', "Doesn't matter. Call it."],
      ['hunter', '...Heads.'],
      N('It comes down tails. It is the first toss anybody has ever seen Shaun Davis hand to somebody else to lose.'),
      ['shaun:smug', "There. Now you've lost one to me fair, and we can stop doing the other thing. When we're home I'm teaching Cody to throw. He's got an arm, I saw him at the shop, and nobody to throw to who hasn't got a wrench in his hand."],
      ['hunter:sad', "He'd like that. Don't tell him you're famous. He'll be weird."],
      ['guts', 'You had a rival for four years because it was easier than having a friend. Friends can be let down. You know that. Do it anyway.'],
    ]);
    a.bond('shaun', 'hunter', 'close');
    a.luck(1);
  } },
  { id: 'sofia-caleb', who: ['sofia', 'caleb'], async run(a, where) {
    await a.scene([
      ['caleb', where === 'dance' ? 'Is this the one song?' : 'You said there was one song. Out of the whole thing.'],
      ['sofia', where === 'dance' ? "It's a one song. There's more than one one song. That's sort of the secret." : "There's always one. You don't get told which until it's on."],
      ['caleb:sad', 'I would not know what to do during it.'],
      ['charm', 'Nobody does. That is the other secret. Show him the part where you pretend.'],
      ['sofia', 'Hands here. No. Here. Now you sway, and you look over my shoulder like you are thinking about something sad and expensive.'],
      N('Caleb Elac, who has not blinked in three nights, sways. He looks over her shoulder. For the length of a chorus he is, as far as anybody could tell from across a gym, a boy at a dance.'),
      ['caleb', 'I understand now why it had to be taken during this.'],
      ['weird', 'HE IS KEEPING IT. HE WILL HAVE THIS WHEN HE HAS NOTHING ELSE. THAT WAS THE FAVOURITE\'S MISTAKE: LETTING HIM STAY LONG ENOUGH TO BE ASKED.'],
    ]);
    a.bond('sofia', 'caleb', 'close');
    a.give('caleb', { mend: 3, guard: 2 }, 'One Song');
  } },
  { id: 'mirlande-shaun', who: ['mirlande', 'shaun'], async run(a) {
    await a.scene([
      ['shaun', 'They put us on the same page. In the yearbook. Most Likely To Succeed. Did you see?'],
      ['mirlande', 'I laid out the page.'],
      ['shaun', 'Four years. I do not think we have ever had a conversation that was not about a fundraiser.'],
      ['mirlande:sad', 'We were busy. Succeeding.'],
      N('The two people in Helmsley High who were always going to be fine look at each other across a room in which nobody is fine.'),
      ['shaun:sad', 'Do you ever get tired? Of being the one it works out for?'],
      ['mirlande', 'Every day since seventh grade. I have it scheduled for after graduation.'],
      ['smarts', 'A coalition. You have built enough of them to know one when it sits down next to you.'],
      ['shaun', 'Co-chairs, then. Of whatever this is.'],
      ['mirlande:smug', 'I will draw up something.'],
    ]);
    a.bond('mirlande', 'shaun', 'close');
    a.mind(1, 'co-chairs');
  } },
  { id: 'hunter-caleb', who: ['hunter', 'caleb'], async run(a) {
    await a.scene([
      ['caleb', 'I stood up. One time. As you said.'],
      ['hunter', 'Yeah? To Fickman?'],
      ['caleb', 'To the thing in the bell tower that had come to fetch me. It was larger than Ryan.'],
      ['hunter', '...Yeah. That counts.'],
      ['caleb:sad', 'It found a softer chair. You were right. I did not expect you to be right about my family.'],
      N('Hunter Bast does the thing he does instead of hugging people, which is to check that their jacket is zipped.'),
      ['hunter', "When this is over you're coming to the shop. Cody'll ask you nine hundred questions. Answer the first three honestly and then make stuff up. That's how you do it."],
      ['guts', 'You have just adopted the son of whatever ate the school. You would do it again.'],
    ]);
    a.bond('hunter', 'caleb', 'close');
    a.mind(1, 'the shop');
  } },
  { id: 'sofia-mirlande', who: ['sofia', 'mirlande'], async run(a, where) {
    await a.scene([
      ['mirlande', 'Hold still.'],
      ['sofia', 'What are you... is that a safety pin?'],
      ['mirlande', 'Your strap has been going since the Field House. I carry four. I carry four of everything.'],
      N('The student body president fixes the cheerleader\'s dress' + (where === 'coats' ? ', among thirty years of other people\'s coats,' : '') + ' with the concentration of somebody defusing something.'),
      ['sofia:sad', 'You know nobody has ever done that for me without telling me what I owed them.'],
      ['mirlande', 'You owe me a new line about my shoes. A good one. I have been waiting since tenth grade.'],
      ['sofia:smug', 'Your shoes look like they have a five-year plan.'],
      ['mirlande:smug', 'They do. Thank you.'],
      ['charm', 'That is it. That is the other thing. You have done it.'],
    ]);
    a.bond('sofia', 'mirlande', 'close');
    a.mind(2, 'a safety pin');
  } },
];
// Somewhere quiet. Whoever of the three have something to say to each other say it, once each.
async function quiet(a, where) {
  const scene = a.together(pairs3);
  if (!scene) {
    if (a.S.done['n3-quiet']) return;
    a.done('n3-quiet');
    await a.show('', 'Nobody says anything for a while. They have got good at it. It is not the same silence as on the first night.');
    a.mind(1, 'the quiet');
    return;
  }
  a.done('pair3-' + scene.id);
  a.music('camp');
  await scene.run(a, where);
  a.music('night');
}

// ---------------------------------------------------------------- the rooms of the front office
const selves = (S) => !!S.flags.selves;
export const rooms = {
  lobby: { name: 'Detention Hall',
    people: [
      { id: 'charity', at: [-0.52, 0.1] }, { id: 'wendy', at: [-0.88, -0.1], turn: -1.2, looks: false, when: (S) => office(S) < 1 }, { id: 'ryan', at: [0.6, 0.2] },
      { id: 'shaun', at: [0.7, -0.25] }, { id: 'nidal', at: [-0.72, -0.4] }, { id: 'caleb', at: [0.66, -0.7] },
      { id: 'talia', at: [-0.1, 0.66], when: (S) => S.flags.talia },
      { id: 'sofia', at: [0.1, -0.3] }, { id: 'mirlande', at: [-0.2, -0.45] }, { id: 'hunter', at: [0.35, 0.55] },
      // Once you have seen the monitors: in the glances, the desks are not empty.
      ...Object.entries(seats).map(([id, [x, z]]) => ({ id: 'then-' + id, model: id, at: [x / 4, (z + 0.62) / 4], turn: Math.PI, clip: 'sit', seated: true, looks: false, talk: false, sun: 'day', when: selves })),
      { id: 'then-katz', model: 'katz', at: [(katzDesk[0] + 0.15) / 4, (katzDesk[1] + 0.62) / 4], turn: 0.25, clip: 'perch', lift: 0.38, seated: true, looks: false, talk: false, height: 2.0, sun: 'day', when: selves },
    ],
    beats: [
      { id: 'n3-deck', at: [0.82, 0.78, 1.3], label: 'The tape deck', async run(a) {
        await a.show('', 'ASOMOSA, on pause. Nine students. One vice principal. One egg. The frame shivers a little, the way paused tape does, as if it were being held still by hand.');
        const n = await a.ask('', 'There is a PLAY button. It is the largest button on the deck.', [{ label: 'Leave it.' }, { label: 'Press PLAY.', note: 'SANITY CHECK 6', avoid: true }]);
        if (n === 1) {
          await a.sun('1');
          await a.show('', 'The picture moves on by one frame. In that one frame every student at every desk has turned their head to look straight up into the corner, at the camera. Then it is on pause again, and you cannot find the button with your thumb.');
          if (await a.sanity(6, 'the next frame')) { await a.show('smarts', 'One frame. So it can be moved. Whoever has the remote is not the only one who can press things. Remember that.'); await a.spark('One frame further on.'); }
        }
        a.done('n3-deck');
      } },
    ] },
  hall: { name: 'Front Hall', watcher: true,
    enter: [N('The front hall. The trophy case, the mural (GO HORNETS, with the stinger repainted every year), and the double doors to the outside, with their push bars and their wired glass.'),
      N('Through the glass: nothing. A red and black nothing with a slow weather in it.'),
      (a) => a.sun('11110111111111111111111111'),
      N('And then the car park. Nine cars and a bus. The flag halfway through a ripple, and not finishing it. Balloons on the rail. It holds for longer than the others have, as if somebody wanted you to get a proper look.'),
      ['guts', 'The doors are right there. They have push bars. They were designed so that a crowd of children could get out of them without thinking.'],
      ['hunter:afraid', 'Nobody touch the doors. I mean it. Not yet.', { if: has('hunter') }],
      ['nidal', 'The flag. It is the same ripple as on the tape. It is one frame. We are being shown a slide.', { if: has('nidal') }],
      ['caleb', 'That is its best picture of your world. It has been practising on it.', { if: has('caleb') }]],
    beats: [
      // The card version: one first-aid kit to carry on this floor.
      { id: 'n3-aid', at: [0.72, -0.62, 1.25], label: 'The first-aid tin', icon: 'heal', needs: 'light', when: (S, a) => !!a.cards, async run(a) {
        await a.show('', 'Behind the visitors\' desk, a first-aid tin with a log sheet taped to the lid. The last entry is from 1997: "paper cut (staff)". There is a column for a signature.');
        await a.show('guts', 'Take the tin. Do not sign for it. Nobody is coming to audit this.');
        a.item('aid'); a.toast('FIRST-AID KIT · carried · use it from the top left', 'good');
        a.done('n3-aid');
      } },
      { id: 'n3-doors', at: [0.0, 0.92, 1.2], label: 'The front doors', async run(a) {
        await a.show('', 'The push bar is cold. Past the glass the nothing goes on a long way down, and a flight of stairs carries on into it after the building stops.');
        const n = await a.ask('', 'You could hold the door open and wait for it to be Friday.', [{ label: 'Hold it open. Wait.', note: 'SANITY CHECK 6' }, { label: 'Take your hand off the bar.' }]);
        if (n === 0) {
          await a.sun('111111111111111111');
          if (await a.sanity(6, 'the open door')) {
            await a.show('', 'It comes. One second of evening. You put your arm out into it, up to the shoulder, and it is warm, and something small lands in your palm and you close your hand and pull it back into the dark.');
            await a.show('', 'A helium balloon\'s worth of ribbon, and a blade of mown grass. The grass is green. In the lamp it stays green.');
            await a.show('smarts', 'So it is not a picture. A picture does not have grass in it that you can take away. It is a place, and it is stopped, and things can cross.', { if: (S) => S.party.some((p) => ['mirlande', 'nidal'].includes(p)) });
            a.S.flags.grass = true;
            a.luck(2);
          } else {
            await a.show('', 'It comes. One second of evening, and you are leaning into it with your whole weight before you know you have decided to, and somebody has you by the belt.');
            await a.show('guts', 'That was not you. That was every Friday you ever had, pulling.');
          }
        }
        a.done('n3-doors');
      } },
      { id: 'n3-mural', at: [-0.94, -0.2, 1.5], label: 'The mural', needs: 'dark', async run(a) {
        await a.show('', 'In the dark the hornet on the mural has been gone over in the green that only shows in the dark. Somebody has given it a second pair of wings, and then a third, and then stopped counting, and under it, in careful capitals: GO.');
        await a.show('weird', 'IT IS NOT A CHEER. IT IS ADVICE.');
        if (await a.sanity(4, 'the mural')) a.luck(1);
        a.done('n3-mural');
      } },
    ] },
  cafe: { name: 'Staff Room', foe: 'hold',
    choice: 'A kettle, a fridge with names on everything in it, and a telephone on the wall that has been ringing since Friday.',
    enter: [N('The staff room. You have never been in here. Nobody has. It is smaller than the rumours: a sofa that has given up, a kettle, a fridge with names on things, a noticeboard about a retirement collection. A telephone on the wall, ringing.'),
      ['charm', 'It is the saddest room in the school and they kept it from you for four years as if it were treasure.'],
      ['smarts', 'It has been ringing for sixty hours. Somebody on the other end is very patient or very large.']],
    won: [N('The handset swings on its cord and the ringing stops. In the quiet you can hear the dial tone, and under the dial tone, very small, a recorded voice saying that your call is important.'),
      N('You go through the fridge. Everything in it has a name on it, and the names are all in the past tense now, and you take it anyway.'),
      (a) => { a.supply(4); a.toast('+4 supplies', 'good'); }],
    beats: [
      { id: 'n3-memo', at: [-0.6, -0.92, 1.5], label: "Mr. Katz's pigeonhole", needs: 'light', async run(a) {
        await a.show('', 'KATZ, in his own square capitals. One memo in it, typed, a carbon: RE: RECURRING ITEM (ORNAMENTAL EGG, WARM). FOURTH NOTICE. "I have now confiscated this object on ten separate occasions. It is collected each June by a party signing as guardian. I can find no record of what student it is taken from. Please advise."');
        await a.show('', 'Stapled to it, the reply from the principal\'s office. A rubber stamp: NO SUCH STUDENT ON ROLL. And under the stamp, in pencil, in the same square capitals, much smaller: THEN WHO KEEPS BRINGING IT.');
        if (a.voice('smarts')) { if (await a.check('smarts', 'medium', ['Ten times. Every May. He wrote it up fresh each year and each year it slid out of his head by September. He was not the villain of this building. He was its smoke alarm, and nobody ever changed his battery.', 'You read it three times and each time the number of occasions is different.'])) await a.spark('He asked the right question.'); else await a.sanity(4, 'the memo'); }
        else await a.sanity(4, 'the memo');
        a.S.flags.memo = true;
        a.done('n3-memo');
      } },
      { id: 'n3-mugs', at: [0.6, -0.9, 1.2], label: 'The mug rack', needs: 'dark', async run(a) {
        await a.show('', 'Hooks, with a name over each in label tape. In the dark there is one more hook than there are names, and a mug on it, and on the mug, in the green: WORLD\'S BEST. It does not say what.');
        if (await a.sanity(5, 'the extra mug')) { await a.show('guts', 'You drink out of it. You do not know why. The water tastes of being picked first.'); a.heal(6); }
        a.done('n3-mugs');
      } },
    ] },
  council: { name: 'Front Office',
    enter: [N('The front office. The long counter, the bell you ring for service, a wall of late slips in three colours. A visitors\' book on a little chain. A microphone on a bendy stalk, for the announcements.'),
      ['smarts', 'Every school is run from a room like this by somebody who is not the principal. Read what is on the counter. It is all on the counter.']],
    beats: [
      { id: 'n3-book', at: [-0.3, -0.3, 1.1], label: 'The visitors\' book', needs: 'light', async run(a) {
        await a.show('', 'VISITORS · FRIDAY MAY 22. Six parents, a florist, the man about the ice. And the last line. TIME IN: 7:40 PM. NAME: a straight line, ruled. TO SEE: MR. KATZ. PURPOSE OF VISIT: RETURNING LOST PROPERTY. TIME OUT: left blank.');
        await a.show('smarts', 'Seven forty. That is the minute the camcorder was signed out of the AV closet. Same ruled line. Somebody walked in the front door of this school with an egg and a camera, and signed for both, and never signed out.', { if: (S) => S.done.signout });
        await a.show('smarts', 'A ruled line where a name goes. Somebody signed in to bring Mr. Katz the egg, on the night he would finally hold it up in front of a room. And never signed out.', { if: (S) => !S.done.signout });
        a.S.flags.book = true;
        a.luck(1);
        a.done('n3-book');
      } },
      { id: 'n3-ink', at: [-0.3, -0.05, 1.1], label: 'The visitors\' book, in the dark', needs: 'dark', async run(a) {
        await a.show('', 'With the light off the ruled line has something under it, in the green. The name it was standing in for. A. SOMOSA. And in the next column, which is headed RELATIONSHIP TO STUDENT: GUARDIAN. STUDENT: C. ELAC.');
        await a.show('caleb:sad', 'They always sign for me. It is the one thing they have ever done that a family does. I used to think it was kind.', { if: has('caleb') });
        await a.show('guts', 'Somebody you are going back to that room to sit next to has a guardian, and the guardian was here on Friday, and is still here.', { if: lacks('caleb') });
        if (await a.sanity(5, 'the name under the line')) a.upgradeSanity('you read it and kept reading');
        a.done('n3-ink');
      } },
      { id: 'n3-pa', at: [0.5, -0.35, 1.2], label: 'The announcements microphone', async run(a) {
        const n = await a.ask('', 'The light on the microphone is red. It is live. It goes to every room in the school, and there are a great many more rooms in the school than there used to be.', [a.opt('"Attention, students."', 'charm'), { label: 'Tap it twice and listen.' }, { label: 'Leave it.' }]);
        if (n === 0) {
          if (await a.check('charm', 'medium', ['Your own voice comes back from every room at once, a second late, saying that everybody is accounted for and to walk, not run. It is unexpectedly convincing. You very nearly walk.', 'Your own voice comes back from every room at once, a second late. It has added a sentence. You did not say the last sentence.'])) a.mind(2, 'the announcements');
          else await a.sanity(5, 'the last sentence');
        } else if (n === 1) { await a.show('', 'Tap. Tap. And from somewhere a long way into the building, on the same circuit, somebody taps back. Three times.'); await a.sanity(4, 'three taps'); a.luck(1); }
        a.done('n3-pa');
      } },
    ] },
  music: { name: 'Band Room',
    choice: 'Chairs in a horseshoe, stands, cases along the wall. Somebody left the stereo on.',
    enter: [N('The band room. Chairs in a horseshoe, and on every stand the same sheet of music: the slow song, the one they were playing in the gym at one second to eight.'),
      ['charm', 'There is a stereo. There is a floor. Nothing in here wants to hurt you. You are allowed to notice that.']],
    beats: [
      { id: 'n3-stereo', at: [0.5, -0.5, 1.0], label: 'The stereo', async run(a) {
        await a.show('', 'A school stereo, the kind with a handle. The disc in it is the prom committee\'s. Track nine has a ring of biro round it.');
        a.sfx('needle');
        await a.wait(900);
        await quiet(a, 'dance');
        a.done('n3-stereo');
        if (a.together(pairs3)) await a.show('', 'The disc goes round to track nine again by itself. There is time for one more, later, if somebody wants one.');
      } },
      { id: 'n3-stereo2', at: [0.5, -0.5, 1.0], label: 'The stereo, again', when: (S, a) => S.done['n3-stereo'] && !!a.together(pairs3), async run(a) {
        a.sfx('needle');
        await a.wait(900);
        await quiet(a, 'dance');
        a.done('n3-stereo2');
      } },
      { id: 'n3-chair', at: [-0.5, 0.3, 0.7], label: 'First chair, clarinets', needs: 'dark', async run(a) {
        await a.show('', 'In the dark every chair in the horseshoe has an instrument lying across it, except one. On that one there is a camcorder case, open, with the foam cut to the shape of the thing that is not in it.');
        await a.show('smarts', 'Whoever it is sat in on rehearsals. For years. Third row. Nobody ever asked what they played.');
        if (await a.sanity(5, 'the empty case')) await a.spark('You looked in the case.');
        a.done('n3-chair');
      } },
    ] },
  nurse: { name: 'Sick Bay',
    choice: 'Two cots with paper sheets, a locked cabinet, a poster about posture. It is quiet in the way that rooms for lying down are.',
    enter: [N('The sick bay. The cots are made. On the pillow of one, a hall pass, filled in: REASON: "does not feel like herself". The name has been torn off.'),
      ['guts', 'Lie down. I mean it. You have been upright for three days out of spite.']],
    beats: [{ id: 'n3-cot', at: [-0.4, -0.3, 0.8], label: 'The cots', needs: 'light', async run(a) {
      const n = await a.ask('', 'A rest. It will mend one thing, not both.', [{ label: 'Bandages, and the good scissors.', note: '+12 HP' }, { label: 'Lie down and look at the posture poster.', note: 'mends three steps of MIND' }]);
      if (n === 0) a.heal(12); else a.mind(3, 'lying down');
      await quiet(a, 'rest');
      a.done('n3-cot');
    } }] },
  utility: { name: 'Lost Property',
    enter: [N('Lost property. A rail of coats that goes back further than the cupboard does. Thirty years of them: duffels, denim, a letterman from when the Hornets were the Wasps. Under the rail, a tide-line of single gloves.'),
      ['charm', 'Every one of these was somebody\'s favourite, once, for about a term.']],
    beats: [
      { id: 'n3-coats', at: [0.3, -0.5, 1.2], label: 'The rail of coats', async run(a) {
        if ((await a.challenge('THE RAIL', 'Somebody could go through the pockets. Thirty years of pockets. It would take patience, and somebody who is not afraid to put their hand in.', [
          { need: [], label: 'Lint, a bus ticket, and the feeling of a hand in the other pocket', run: async (x) => { await x.show('', 'Lint. A bus ticket. And in the last pocket, already in there when your hand goes in, another hand, which shakes yours once, politely, and is gone.'); await x.sanity(4, 'the other hand'); } },
          { need: ['Mundane'], label: 'Somebody\'s emergency money', run: async (x) => { await x.show('', 'A zipped pocket in a ski jacket: a first-aid pouch and a roll of quarters for the payphone that was taken out in 1999.'); x.supply(3); x.luck(1); x.toast('+3 supplies', 'good'); } },
          { need: ['Mundane', 'Arcane'], label: 'A coat with your name in it', run: async (x) => { await x.show('', 'At the very back, on a wooden hanger, a coat in your size, with your name sewn into the collar in your mother\'s stitching. You have never owned it. It is warm, as if somebody had just taken it off.'); x.supply(3); x.heal(6); x.upgradeSanity('the coat fits'); } },
        ])) === -1) return;
        await quiet(a, 'coats');
        a.done('n3-coats');
      } },
    ] },
  english: { name: 'Room 12', foe: 'tardy',
    enter: [N('Room 12. English. Thirty desks, a board, a poster of a kitten hanging off a branch. On the board, in a teacher\'s round hand: TODAY IS FRIDAY, MAY 22. PLEASE WRITE THE DATE IN YOUR BOOKS.'),
      ['smarts', 'A board. Chalk. A room you can see both versions of. That is a laboratory. Somebody should run a test.']],
    won: [N('The cage rolls off under a desk, and the hands inside it go round once, fast, the right way, and stop on one second to eight.'), (a) => { a.luck(1); }],
    beats: [
      { id: 'n3-board', at: [0.0, -0.94, 1.5], label: 'The board', needs: 'light', async run(a) {
        const lines = ['WE ARE STILL HERE', 'WHO IS HOLDING THE CAMERA', 'PRESS PLAY'], back = ['WE KNOW.', 'SMILE.', 'NOT YET. ONE OF YOU HAS NOT SIGNED OUT.'];
        const n = await a.ask('', 'There is chalk in the tray. Write something, and wait, and see whether the board in the sun says it too.', [...lines.map((l) => ({ label: 'Write: ' + l })), { label: 'Leave the board alone.' }]);
        if (n > 2) return;
        a.sfx('chalk');
        await a.show('', 'You write it under the date. Then you stand there with the chalk, feeling stupid, the way you do in any experiment before the result.');
        await a.sun('1111111111111111111');
        await a.show('', 'There. Sun on the board, and under the date, in your handwriting, in the sunlit room where you are not: ' + lines[n] + '. So it is the same board. So you did not dream the chalk.');
        await a.show('nidal', 'One room. Two states. Whatever we do in this one happens in that one. That is the first good news I have been able to prove.', { if: has('nidal') });
        await a.show('', 'And under your line, in the sun, in a hand that leans the wrong way, there was an answer. It is not there now. You all read it. ' + back[n]);
        if (await a.sanity(5, 'the answer on the board')) await a.spark('You ran the test.');
        a.S.flags.board = n + 1;
        a.done('n3-board');
      } },
      { id: 'n3-desk', at: [0.5, 0.4, 0.9], label: 'A desk at the back', needs: 'dark', async run(a) {
        await a.show('', 'Carved into the lid, in the green that only shows in the dark, thirty years of initials. And one set done eleven times, a year apart, each a little neater: C.E. C.E. C.E. Somebody practising having a name.');
        await a.show('caleb', 'I was told to blend in. I did not know that carving it was the blending in. I thought I was doing something wrong.', { if: has('caleb') });
        a.mind(1, 'eleven sets of initials');
        a.done('n3-desk');
      } },
    ] },
  security: { name: 'Security Office', foe: 'cctv',
    enter: [N('The security office. A desk, a thermos, nine monitors in a bank. Every one of them is showing a room in sunlight, and every one of them is on pause.'),
      ['guts', 'Something in here is standing with its back to you, watching you on television.']],
    won: (S) => [N('The set goes dark. The nine monitors do not.'),
      N('MONITOR 4 · DETENTION. Nine desks, nine students, Mr. Katz with the egg held up. You find yourself. You are slumped, bored, drawing on your hand. You are right there. You have been right there the whole time.'),
      ['sofia:afraid', "That's me. That's my jacket. I'm... I'm still in there.", { if: has('sofia') }],
      ['nidal:afraid', 'Then nobody is missing. Out there. There is nobody to miss. We are all present.', { if: has('nidal') }],
      ['hunter', 'So which one of me goes home?', { if: has('hunter') }],
      ['shaun:afraid', "If that's me, then what am I?", { if: has('shaun') }],
      ['mirlande:afraid', 'Nine of us at nine desks. And I am standing here. So I do count double. I was right about that, at least.', { if: has('mirlande') }],
      ['caleb', 'You are you. I promise it. That is what it wants you to doubt. A thing that thinks it is a copy does not fight to go home.', { if: has('caleb') }],
      N('MONITOR 9 · SECURITY. This room. From above, and a little behind. Three people looking at a bank of monitors. It is not sunlit and it is not on pause. It is now.'),
      N('On the screen, one of the three turns round to look up at the camera. Then, a second and a half later, one of you does.'),
      ['smarts', 'There is no camera in that corner. You are looking at it. There is nothing there. And you can feel it not looking away.'],
      (a) => { S.flags.selves = true; S.flags.camera = true; return a.sanity(5, 'monitor nine'); },
      (a) => a.spark('You know where the eleventh one stands.')],
    beats: [
      { id: 'n3-tapes', at: [0.6, -0.6, 1.3], label: 'A shelf of tapes', needs: 'dark', async run(a) {
        await a.show('', 'In the dark the shelf over the desk has labels in the green. 1993. 1994. One a year, eleven of them, and each is labelled ELAC, C. The last is labelled in a different word, and you know the word. The slot after it is empty, and dusted.');
        const n = await a.ask('', 'There is a tape for every year he has been here.', [{ label: 'Take 1993.', note: 'SANITY CHECK 5' }, { label: 'Leave them on the shelf.' }]);
        if (n === 0) {
          await a.show('', 'There is nothing to play it on, so you hold it up to the lamp and pull out a loop. Frame after frame of a small boy on a first day of school, seen from across a playground, not blinking, holding nobody\'s hand.');
          if (await a.sanity(5, 'the first tape')) { await a.show('charm', 'Somebody filmed him every day for eleven years and never once walked over. You know what that is. Half the school has parents like that.'); a.luck(2); }
        }
        a.done('n3-tapes');
      } },
    ] },
  art: { name: 'Yearbook Room', foe: 'pictureday',
    enter: [N('The yearbook room. Paste-up boards, a light table, a guillotine nobody was allowed to use. The darkroom door, with its red bulb. The Hornet \'04, three days from the printer, laid out page by page along the wall.'),
      ['charm', 'It is the last thing any of you made on purpose. Somebody stayed late for this. Somebody cared about the kerning.']],
    won: [N('The flash goes off one last time and what comes out of the pocket is not a strip of photographs. It is one. The class of 2004, on the bleachers. It was taken on Friday. You were all in detention on Friday. You are all in it.')],
    beats: [
      { id: 'n3-proofs', at: [-0.92, 0.1, 1.4], label: 'The superlatives page', needs: 'light', async run(a) {
        const sweet_ = Object.entries(a.S.bonds ?? {}).find(([, v]) => v === 'sweet');
        await a.show('', 'SENIOR SUPERLATIVES. MOST LIKELY TO SUCCEED: S. Davis, M. Saint. BEST DRESSED: C. Brookman. MOST LIKELY TO AGREE: W. Ma. MOST CHANGED: left blank, with a note: "ask Nidal if this is OK". QUIETEST: C. Elac, with no photograph, and a caption: "photo not available (again)".');
        if (sweet_) await a.show('', 'CUTEST COUPLE was left empty, with a sticky note: "TBD AFTER PROM". Somebody has since pencilled two names in. It is not the handwriting of either of them. It leans the wrong way. It is, annoyingly, correct.');
        else await a.show('', 'CUTEST COUPLE was left empty, with a sticky note: "TBD AFTER PROM".');
        await a.show('', 'And at the foot of the page, a category nobody on the committee wrote: MOST LIKELY TO BE HOLDING THE CAMERA. The box for the photograph is black. It is not a missing photograph. It is a photograph of the inside of a lens cap.');
        await a.sanity(4, 'the last superlative');
        a.luck(1);
        a.done('n3-proofs');
      } },
      { id: 'n3-darkroom', at: [0.6, -0.7, 1.1], label: 'The darkroom tray', needs: 'dark', async run(a) {
        await a.show('', 'Something is coming up in the tray. A room, nine desks, a man with an egg. Friday, from the corner. And in the window glass behind the vice principal, small and backwards, the reflection of whoever is taking the picture.');
        const n = await a.ask('', 'It is still developing.', [{ label: 'Wait for the reflection to come up.', note: 'SANITY CHECK 6' }, { label: 'Take it out now.' }]);
        if (n === 0) {
          if (await a.sanity(6, 'the reflection')) { await a.show('', 'It comes up. A figure your height, in a prom suit that fits, with a camcorder where a face would be looking through one. It is waving. It has, you realise, been waving in every photograph you have ever been in.'); await a.spark('You saw who took it.'); }
          else await a.show('', 'It comes up and you look away at exactly the wrong moment, and when you look back it has gone over to black, the whole sheet, edge to edge.');
        } else { await a.show('', 'You take it out half done. The reflection is a pale thumbprint. You keep it anyway. It is the only picture of the eleventh there is.'); a.luck(1); }
        a.done('n3-darkroom');
      } },
    ] },
  shop: { name: 'Print Shop',
    enter: [N('The print shop, where the Hornet and the programmes and the detention slips come from. The big press is running. There is a counter across the paper store, and a bell, and a sign: STILL OPEN. STILL!'),
      ['smarts', 'It is printing something. Nobody set the type.']],
    people: [{ id: 'goescia', at: [0.2, -0.5] }],
    beats: [
      { id: 'n3-press', at: [-0.5, 0.2, 1.0], label: 'What the press is printing', needs: 'light', async run(a) {
        await a.show('', 'THE HELMSLEY HORNET · MONDAY, MAY 25. "A NIGHT TO REMEMBER." A photograph of the gym: the court on the little stage, and a tiara going on to Charity Brookman, who is crying in the practised way. Behind her, clapping harder than anybody, Wendy Ma.');
        await a.show('smarts', 'Monday\'s paper. It is reporting a prom that finished. In there, it finishes. In there, she wins.');
        const n = await a.ask('', 'The copies are coming off warm.', [{ label: 'Take one for Charity.' }, { label: 'Leave it. Nobody should have to read that.' }]);
        if (n === 0) { a.S.flags.paper = true; a.toast('Monday\'s paper, folded small', 'good'); } else a.mind(1, 'leaving it');
        a.done('n3-press');
      } },
    ] },
  science: { name: 'Biology Lab',
    choice: 'Benches, gas taps, a skeleton on a stand wearing somebody\'s mortarboard. The specimen jars have all turned to face the door.',
    enter: [N('The biology lab. Frogs in jars, every one of them turned to face the door. A row of microscopes under dust covers. On the teacher\'s bench, a note in a hurry: "back in 5".'),
      ['smarts', 'It has been five minutes for three days. Somewhere there is a teacher who is still about to be back.']],
    beats: [
      { id: 'n3-scope', at: [0.5, -0.3, 1.0], label: 'A microscope', needs: 'light', async run(a) {
        if (!a.S.flags.grass) { await a.show('', 'A good microscope, with nothing under it worth the trouble. If you had a piece of that other evening, a real piece, this is where you would bring it.'); return; }
        await a.show('', 'You put the blade of grass on a slide. It is still green. It should not be: nothing has been green in here since Friday.');
        if (a.voice('smarts')) {
          if (await a.check('smarts', 'hard', ['Cells. Walls. Chloroplasts going round and round like cars looking for a space. It is alive. It is Friday\'s grass and it is alive on Monday night, and that means there is a Friday to go back to, and it means things survive the crossing.', 'You get it in focus, and it is alive, and then it notices the lamp and goes grey from the tip down while you watch.'])) a.give('smarts', { expose: 2, hit: 3 }, 'Peer Review');
          else await a.sanity(4, 'the grass going grey');
        } else { await a.show('guts', 'You do not need the microscope. You put it in your mouth. It tastes of the field. You could cry, and you do not, and it takes most of what you have got.'); a.heal(8); }
        a.done('n3-scope');
      } },
      { id: 'n3-skeleton', at: [-0.7, -0.8, 1.6], label: 'The skeleton', needs: 'dark', async run(a) {
        await a.show('', 'In the dark the skeleton on the stand has a name bracelet, the hospital kind. It says KATZ, and a date eleven years ago, and under that: SUBSTITUTE UNTIL FURTHER NOTICE.');
        await a.show('weird', 'HE WAS NOT THE FIRST ONE THEY HANDED IT TO. HE WAS THE ONE WHO KEPT GIVING IT BACK.');
        if (await a.sanity(5, 'the bracelet')) a.luck(1);
        a.done('n3-skeleton');
      } },
    ] },
  library: { name: 'Records Room', watcher: true,
    choice: 'Drawers from the floor to where the ceiling was. A to Z, and then on.',
    enter: [N('Permanent records. The room nobody is ever shown, and everybody is threatened with. The drawers go A to Z along one wall, and then they keep going, in letters that are not letters.'),
      ['smarts', 'Every one of you is in here. Everything you did. He meant it, about the permanent record. It was the one promise this school kept.']],
    beats: [
      { id: 'n3-ledger', at: [0.5, -0.6, 1.2], label: 'The confiscations ledger', needs: 'light', async run(a) {
        await a.show('', 'CONFISCATED ITEMS. Mr. Katz\'s own ledger, eleven years of it, ruled by hand. Yo-yos. A ferret. Fireworks. And every May, in fresh ink and fresh surprise: "one (1) ornamental egg, warm to the touch. Found unattended. Owner unknown." Every June: "returned to guardian."');
        await a.show('', 'Ten times. He found it, wrote it up, locked it in the bin, and handed it back in June to somebody whose face he could not have described by July. And then the last entry. May 22, this year. "One (1) ornamental egg. Will use as an example in detention. Something has to get through to these people."');
        await a.show('smarts', 'It did not wait eleven years for him to pick it up. He picked it up every year. It waited eleven years for him to pick it up in front of a room.');
        await a.show('charm', 'And the room it wanted was the one with the boy in it. It needed him to be watching. It needed him to have somebody to lose.', { if: (S) => S.party.includes('sofia') });
        a.S.flags.ledger = true;
        await a.spark('Eleven years of his handwriting.');
        a.done('n3-ledger');
      } },
      { id: 'n3-file', at: [-0.9, 0.3, 1.4], label: 'A drawer marked E', needs: 'dark', async run(a) {
        await a.show('', 'ELAC, C. Enrolled 1993. The photograph on the front is this year\'s. So is the one from 1993. He has had the same school picture eleven times. PARENT OR GUARDIAN: a ruled line. IN CASE OF EMERGENCY, CONTACT: "I will already be there."');
        await a.show('caleb:sad', 'I asked once if I could have a new photograph. They said: why, you have a perfectly good one.', { if: has('caleb') });
        if (await a.sanity(5, 'the emergency contact')) a.luck(1);
        const who = a.S.party.find((p) => p !== 'caleb');
        if (who) await a.show('', 'Your own file is two drawers along. You do not open it. The last page of it is sticking out a little, and it is dated tomorrow.');
        a.done('n3-file');
      } },
    ] },
  auditorium: { name: 'Assembly Hall', foe: 'substitute',
    enter: [N('The assembly hall. Four hundred folding chairs facing a lectern, and a strip of masking tape on the back of every chair with a name on it. Somebody very tall is at the lectern, working down a list.'),
      N('It is taking attendance. It reads a name, waits, and makes a mark. Four hundred names. Nobody answers. It makes the same mark every time.'),
      ['guts', 'Do not say "here". Whatever it calls. Do not say "here".'],
      ['smarts', 'It is nearly at the end of the list. It has ten names left, and then one that it cannot seem to read.']],
    won: [N('The apple rolls down the aisle and comes to rest against your shoe, bite upward. The list is still on the lectern. Four hundred names, each with the same small mark: ABSENT.'),
      N('The ten of you at the bottom have no mark at all. And under the ten, added in a hand that leans the wrong way, an eleventh line, and against it, the only tick on the whole sheet: PRESENT.'),
      (a) => { a.luck(1); }] },
  bell: { name: "Vice Principal's Office", foe: 'principal', lure: true,
    hideFoe: (S) => office(S) < 4,
    // If the tape is stopped halfway through what happens in here, it happens again from the door.
    replay: (S) => office(S) < 4,
    tune: (S, foe) => (S.flags.ledger && S.flags.memo ? { ...foe, hp: foe.hp - 4 } : foe),
    people: [
      // Wendy: at the door, then at his desk, then where she was standing.
      { id: 'wendy-door', model: 'wendy', at: [0.62, 0.5], turn: -2.2, talk: false, looks: false, sun: 'both', when: (S) => office(S) === 1 || office(S) === 2 },
      { id: 'wendy-desk', model: 'wendy', at: [(katzChair[0] + 0.95) / 4, (katzChair[1] + 1.25) / 4], turn: -2.6, talk: false, looks: false, sun: 'both', when: (S) => office(S) === 3 },
      { id: 'wendy-held', model: 'wendy', at: [-0.2, 0.26], turn: 0.9, clip: 'hang', lift: 0.55, talk: false, looks: false, sun: 'night', meal: true, when: (S) => office(S) === 4 },
      { id: 'wendy-chair', model: 'wendy', at: [(katzChair[0] + 0.75) / 4, (katzChair[1] + 1.52) / 4], turn: Math.PI, clip: 'sit', seated: true, talk: false, looks: false, sun: 'day', when: (S) => office(S) >= 5 },
      // The vice principal, as he was at one second to eight. Only the light shows him.
      { id: 'katz-then', model: 'katz', at: [(katzChair[0] + 0.15) / 4, (katzChair[1] + 0.72) / 4], turn: 0.5, clip: 'perch', lift: 0.4, seated: true, talk: false, looks: false, height: 2.0, sun: 'day', when: (S) => office(S) >= 2 },
    ],
    enter: (S, a) => [
      N('The door says VICE PRINCIPAL. Somebody scraped at the VICE, years ago, and gave up halfway. It is not locked. He liked to say that his door was always open, and to keep it shut.'),
      N('Dark. The lamp gets as far as the edge of a rug and stops there, the way a lamp stops at water. The room smells of pencil shavings, and of something that has been breathing in here with the windows closed.'),
      ['guts', 'There is a great deal of it. Whatever it is. You can feel how little room is left in the room.'],
      N('Behind you, in the corridor, a shoe. Wendy Ma has followed you all the way from Detention Hall, twelve steps back, the way she has followed somebody every day for four years.'),
      async (x) => { S.flags.office = 1; await x.redraw(); },
      ['wendy', "I'm not going back on my own. And I'm not asking."],
      ['charm', 'She has never once in her life said "I am not asking". She found it somewhere on the way here.'],
      N('There is a switch by the door. An ordinary switch plate, cream, a little grey where eleven years of one thumb have landed on it.'),
      async (x) => {
        const n = await x.ask('', 'The switch.', [{ label: 'Turn the light on.' }, { label: 'Leave it off. Go in by the lamp.', note: 'SANITY CHECK 6', avoid: true }]);
        if (n === 1) {
          await x.show('', 'Three steps on to the rug. It is not dry. The lamp finds a shoe: a man\'s shoe, an argyle sock. It is a long way up from the shoe to the knee, and the knee bends the other way.');
          await x.sanity(6, 'what the lamp found');
          await x.show('', 'Then the light comes on by itself. You did not touch it. Something wanted you to see the room properly.');
        }
        x.light('bell', true);
        S.flags.office = 2;
        x.music('day');
        await x.redraw();
        await x.wait(1100);
      },
      N('And it is the office.'),
      N('Sun through the blinds. A maroon rug. Diplomas, a ficus, the flag. Out of the window: the lawn, the car park, nine cars and a bus, the long shadows of a May evening. On the wall clock: ' + a.clock() + '. The second hand is not moving. Neither is the ficus, or the dust hanging in the sun.'),
      N('Mr. Katz is sitting on the edge of his desk with his reading glasses pushed up into the comb-over. The lanyard. The tie with the little hornets on it. He looks up. He looks, if anything, pleased to see you.'),
      ['katz', 'There you are. I was about to send somebody. Come in, come in, don\'t hover. Nobody is in trouble.'],
      ['guts', 'He has never said that. In four years. To anybody.'],
      ['katz', 'I will be honest with you: I do not know what got into me earlier. I was hard on you people. End of term. You know how it is. Sit down, we will straighten this out, and you can all get back to your dance.'],
      ['sofia:afraid', 'Mr. Katz. What day is it?', { if: has('sofia') }],
      ['katz', 'Friday, Miss Kravchenko. It has been Friday all day.', { if: has('sofia') }],
      ['mirlande:afraid', 'Sir, we watched you... you were...', { if: has('mirlande') }],
      ['katz', 'I was what, Miss Saint?', { if: has('mirlande') }],
      N('Mirlande Saint has taken the minutes of four years of meetings. She has no word for what he was.', { if: has('mirlande') }),
      ['hunter', 'My brother.', { if: has('hunter') }],
      ['katz', 'The front desk rang his sitter, Mr. Bast. He is fine. He is watching cartoons. You will be home by ten.', { if: has('hunter') }],
      ['guts', 'That is exactly what you wanted him to say. Word for word. Ask yourself where he got the words.', { if: has('hunter') }],
      ['shaun', 'Coach is going to kill me if I miss the bus Saturday.', { if: has('shaun') }],
      ['katz', 'Nobody is missing any bus, Mr. Davis. Nobody is missing anything.', { if: has('shaun') }],
      ['nidal:afraid', 'The dust. Look at the dust in the light. It is not falling. He is the only thing in this room that is moving.', { if: has('nidal') }],
      ['caleb', 'That is not him. That is the last frame of him, and something is standing behind it working the mouth.', { if: has('caleb') }],
      ['weird', 'IT HAS HIS FACE OPEN AND IS HOLDING IT STILL. THAT IS ALL A FACE IS, FROM THE INSIDE.'],
      ['smarts', 'The clock. The ficus. The dust. Everything in here is stopped except the man and his voice. A stopped room does not talk. So what is doing the talking?'],
      ['katz', 'Miss Ma. Good, you are here too. Your father is out front. He came to collect you early; he has been waiting twenty minutes. He said to tell you it was all a misunderstanding, and it has been sorted out. All of it.'],
      N('Wendy Ma makes a sound that is not a word.'),
      ['wendy:sad', 'He said that? He said "all of it"?'],
      ['katz', 'His exact words. Come and sign yourself out, and off you go.'],
      async (x) => {
        const told = S.done['talk3-wendy'];
        const n = await x.ask('', 'Wendy is already walking.', [
          x.opt('"Wendy. Don\'t."', 'charm'), x.opt('Catch her sleeve.', 'guts'),
          ...(told ? [{ label: '"Wendy. He has been away since March. You told me."' }] : []),
          { label: 'Say nothing.' }]);
        const last = told ? 3 : 2;
        if (n === 0 && x.voice('charm')) await x.show('wendy', 'Why not? Because you said? I have done what somebody said for four years. This is the first thing I have wanted by myself.');
        else if (n === 1 && x.voice('guts')) await x.show('', 'She looks at your hand on her sleeve the way you look at weather. Then she takes it off, one finger at a time, quite gently, and gives it back to you. You could hold on harder. You find that you do not.');
        else if (told && n === 2) await x.show('wendy:sad', 'I know. I know where he has been. That is how I know it is better in there. In there he was never anywhere.');
        else if (n === last) await x.show('', 'Nobody says anything. It is the last thing any of you could have done for her, and none of you does it, and you will all know that.');
        await x.show('wendy', 'You can come too. I think that is the whole point. I think anybody can.');
        S.flags.office = 3;
        await x.redraw();
        await x.wait(700);
      },
      N('She crosses the rug. Mr. Katz holds out a clipboard, and a pen on a little chain, and she signs.'),
      N('Then he opens his arms, the way a vice principal is not allowed to, and Wendy Ma walks straight into them and holds on. She stands there in the sun with her eyes shut and her face in his lapel, like somebody at the end of a long drive.'),
      ['wendy:smug', "It's warm. Charity, it's..."],
      N('She looks round for Charity. It is a reflex. Charity is four rooms away.'),
      ['katz', 'And the rest of you. There is room. There is so much room.'],
      async (x) => {
        const offers = [
          ['hunter', 'Mr. Bast. Your brother is in the front hall. He walked here. He says he can\'t sleep till you\'re in.'],
          ['sofia', 'Miss Kravchenko. I have spoken to your parents. They are not angry. They asked me to say that they are not angry.'],
          ['mirlande', 'Miss Saint. The committee wanted you to have this. They asked. They all asked. It was unanimous.'],
          ['shaun', 'Mr. Davis. I have a letter here that says you do not have to take it. Any of it. You can just go home.'],
          ['nidal', 'Mx. Hamdan. Your mother rang. She said she is ready to have the conversation. She has made a cake.'],
          ['caleb', 'Mr. Elac. Nobody has come for you. Nobody is going to. You can stay as long as you like.'],
        ].filter(([id]) => S.party.includes(id));
        for (let stay = 0; ; stay++) {
          const n = stay >= offers.length || stay >= 2 ? 0 : await x.ask('', 'The light is on. It is ' + x.clock() + ' on a Friday in May. The switch is by your hand.', [{ label: 'Turn the light off.' }, { label: 'Stay a moment.', note: 'it is warm in here', avoid: true }]);
          if (n === 0) { if (stay >= 2) await x.show('', 'Your hand does it. You watch your hand do it.'); break; }
          await x.show('katz', offers[stay][1]);
          await x.sanity(5 + stay, 'how much you wanted it');
        }
        x.light('bell', false);
        x.tear('loss');
        x.music(null);
        S.flags.office = 4;
        await x.redraw();
        x.cry('principal');
        await x.wait(1300);
      },
      N('Dark.'),
      N('The lamp. The edge of the rug, which is wet, and ridged, and goes all the way under what is standing on it.'),
      N('It has kept growing since the detention room. It has grown into the corner, and up the wall, and across where the ceiling was. Somewhere in it are the tie and the comb-over and the argyle socks, a long way apart from one another now. The strip light hangs off the front of it on a stalk, the way a lure hangs off the kind of fish that lives where there is no sun.'),
      N('Wendy Ma is where she was standing, and its arms are still round her. There are more of them than there were, and none of them ends in a hand.'),
      (x) => { x.eat(0.35); x.tear('hit'); x.sfx('gulp'); return x.wait(500); },
      N('It is eating her. There is no other word for it, and nobody in the room reaches for one. It began at the shoulder, and it has not hurried, and there is already a good deal less of Wendy Ma than walked in.'),
      (x) => { x.eat(0.6); x.tear('hit'); x.sfx('gulp'); },
      N('Her eyes are shut. She is smiling. She is still holding on. She is not here for the next part, and you find that you are grateful, and then ashamed of being grateful.'),
      ['weird', 'SHE SIGNED OUT.'],
      ['smarts', 'She signed out. That is all the clipboard was for. It needed her to do it herself.', { if: lacks('caleb') }],
      ['sofia:afraid', 'WENDY!', { if: has('sofia') }],
      ['mirlande:afraid', 'No. No, I had her on the list. I had her on the LIST.', { if: has('mirlande') }],
      ['hunter:angry', 'Lamp on it. On IT. Not on her.', { if: has('hunter') }],
      ['shaun:afraid', 'Put her down. PUT HER DOWN.', { if: has('shaun') }],
      ['nidal:afraid', 'The light. It was the light. The whole office was the end of a fishing line.', { if: has('nidal') }],
      ['caleb:sad', 'I am sorry. It learned that from my family. Show them the nice thing, and hold very still.', { if: has('caleb') }],
      ['guts', 'Do not look for her. There is nothing left over to look for. Look at IT.'],
      (x) => { x.grow(0.15); x.eat(0.8); return x.sun('1'); },
      N('The light on the stalk comes on. Not the office light: its own, the yellow of a fridge left open. It shows you what it is doing, plainly, the way you would hold something up to be looked at. It is most of the way through her, and it has not stopped to do this.'),
      (x) => { x.eat(1); x.tear('hit'); x.sfx('gulp'); return x.wait(900); },
      N('There is no Wendy Ma. The arms close on one another, and settle.'),
      N('Then the stalk bends. The light swings round to you, and flickers, and for one frame there are diplomas.'),
      N('It says, with every drawer in the room: <b>TAKE A SEAT.</b>'),
    ] },
};

// ---------------------------------------------------------------- the end of the third tape
export const outro3 = {
  cleared: (S, a) => [
    N('You go back the way you came. The corridor is shorter than it was. It only ever wanted you to get there.'),
    N('Detention Hall. Mirlande Saint counts everybody in through the door, out loud, pointing, the way you count children on to a bus. She stops one short.'),
    ['charity', 'Where is she.'],
    N('Nobody has ever had to tell Charity Brookman anything. She has always known it already, and said it first, and had it agreed with.'),
    ['charity:sad', "She was right behind me. She's always right..."],
    N('It is very quiet. Nothing in the room says it back.'),
    S.flags.paper ? N('You had Monday\'s paper folded small in your pocket: the gym, the little stage, the tiara, and behind it Wendy Ma, clapping harder than anybody. You give it to her. She reads it for a long time. She does not ask where it is from.') : N('She sits down where she is, on the floor, in the dress, with her hand a little out to one side, palm up, as if she were waiting to be passed something.'),
    S.flags.gym ? N('Mirlande Saint, who had gum put in her hair in sixth grade by exactly this person, crosses the room and puts a tiara down on the desk in front of her. Then, having no agenda item for what comes next, she sits down beside her.') : N('Mirlande Saint, who had gum put in her hair in sixth grade by exactly this person, crosses the room, and, having no agenda item for it, sits down beside her.'),
    ...(S.flags.gym ? [['mirlande', 'You won. On Friday. By eleven votes. I counted. I was not going to tell you.'], ['charity:sad', "...Was Wendy's one of them?"], ['mirlande', "Wendy's was all eleven. She had a system."]] : [['mirlande', 'I had her on the list. I want you to know that. I had her on every list.']]),
    N('On the AV cart, the deck stops. EJECT. The tape that comes out is labelled WENDY. The tape that goes in, by itself, has no label yet.'),
    ['nidal', 'One tape a night. Somebody is keeping them. Somebody is choosing what goes on them.'],
    ['caleb:sad', 'They will want me to watch it. That is what it is for. They are making me a reason to say yes.'],
    N('Mirlande counts the room once more. She points at each of them. And then, because she is thorough, and because she has finally decided which of the two things she would rather be, she points one more time: up, into the corner where there is nothing, straight down the lens.'),
    ['mirlande', 'And you.'],
    N('The picture does not move. It cannot. It is being held.'),
    N('<b>END OF TAPE · NIGHT THREE</b><br><small>The next tape is already in the camera.</small>'),
  ],
};
