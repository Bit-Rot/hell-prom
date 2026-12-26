// The second night, as written. The door of Detention Hall opens on the
// Field House now: lockers, the pool, the gym where the prom was. Three go
// out of six. The premise, the cast's histories, the pair scenes and the
// three dice events (the abandoned campfire, the infernal forge, the supply
// crate) come from the team's pitch and 12/24 design notes.
import { perkNames } from './tape-script.mjs';

const N = (t) => ['', t];
const has = (...ids) => (S) => ids.every((id) => S.party.includes(id));
const lacks = (id) => (S) => !S.party.includes(id);
Object.assign(perkNames, {
  tripod: 'A tripod from the AV closet · one more reroll every fight',
  tiara: 'The tiara · start every fight with 2 guard',
  stub: 'ADMIT ONE · every third turn hits 3 harder',
  whistle: "The coach's whistle · your first hit lands 2 harder",
});

// ---------------------------------------------------------------- the morning, such as it is
export async function camp(a) {
  a.music('camp');
  await a.scene([
    N("DETENTION HALL · \"MORNING\"<br>Nobody slept so much as stopped. The black sun has not moved. Nidal's watch says it is 9:47 PM. It has said so for eleven hours."),
    ['mirlande', 'Eleven people. One sheet cake. Four bottles of water, from the machine Shaun opened with his shoulder. I did the math. Then I did it again, because I did not like it.'],
    ['smarts', 'Two days. Three if nobody cries, and somebody is going to cry.'],
    ['charity:angry', 'So send them out again.'],
    ['nidal', 'Not "again". Look at the door.'],
    N('Yesterday the door of Detention Hall opened on the main hallway. Through the little wired window in it now there is a corridor of lockers painted Hornet maroon. That is the Field House. The Field House is across the car park. There is no car park.'),
    ['talia', "It moves when nobody is looking at it. Like a tide. I chalked the doorframe and the chalk is still here, so the ROOM is the same. It's the school that's being shuffled.", { if: (S) => S.flags.talia }],
    ['shaun', "The pool's in the Field House. That's water. That's a lot of water."],
    ['ryan:sad', 'And the gym. Where... everybody was.'],
    N('Nobody says anything for a while. The prom was in the gym. Four hundred people were in the gym.'),
    ['mirlande', 'Then that is the job. Water, and we find out what happened in the gym. Three people. Who?'],
    ['shaun', "I'm going this time. I sat one out. I've never sat one out in my life and I hated it."],
    ['caleb', 'I should go.'],
    ['charity:angry', 'Absolutely not. He will get them all killed.'],
    ['caleb', 'The things out there will not hurt me first. That is worth something to whoever is standing next to me.'],
    ['guts', 'He said "first".'],
    N('<b>THE SECOND NIGHT · WATER.</b> Talk to the room. At the door you choose three of six: Sofia, Mirlande, Hunter, Shaun, Nidal, Caleb. Each is one die and one voice, and each is good at different things when a room asks for a roll. Some of them will only say certain things to each other out there.'),
  ]);
  a.S.flags.at = 'lobby';
}

// ---------------------------------------------------------------- what the room says on the second night
export const talk2 = {
  async shaun(a, again) {
    if (again) return a.show('shaun', 'Shout first. Same as before. I mean it about the shouting.');
    await a.show('shaun', "I had it all lined up, you know? Brown. Early. A coach who already knows my name. Eleven days and I'm out of this town, and now I'm out of this town and it's WORSE.");
    await a.show('charm', 'He has never once in his life been somewhere he was not the best at being. He does not know how to stand in this room.');
    await a.show('shaun:sad', "Bast thinks I'm a tourist. In detention, in... this. Maybe. But I can lift, and I can run, and I don't quit. Take this. I've won every toss I ever called with it.");
    a.luck(1);
  },
  async nidal(a, again) {
    if (again) return a.show('nidal', 'Five. It is always five dice. I hate that it is dice.');
    await a.show('nidal', "I've been keeping score of what my head does when something out there gets at it. I wanted it to be a curve. It isn't a curve.");
    await a.show('nidal:sad', "It's dice. Five of them. Small numbers. And when one of them breaks it doesn't just break, it picks up a... habit. Mine kept costing me things. I called it Greed, as a joke, and then it answered to it.");
    const n = await a.ask('nidal', 'You want the working, or you want the cheat?', [a.opt('The working.', 'smarts'), { label: 'The cheat.' }]);
    if (n === 0) {
      if (await a.check('smarts', 'medium', ['You follow it. Hold one, throw the rest: the expected value is better than it has any right to be. You can do that on purpose now.', 'You follow it for a page and a half and then the numbers start looking back.'], { with: 'nidal' })) a.luck(2);
      else if (a.fallout) a.fallout({ id: 'popquiz', title: 'THE NUMBERS LOOKED BACK' });
      else await a.sanity(4, "Nidal's working");
    } else { await a.show('nidal', "The cheat is: rest your head OR your body. Never assume you'll get both. And when the last door asks for a number, go and see more of the school first. The number comes down."); a.luck(1); }
  },
  async caleb(a, again) {
    if (again) return a.show('caleb', 'It will be polite. Do not be polite back.');
    await a.show('', 'Caleb Elac is standing where he stood all of yesterday. Somebody has put a prom jacket round his shoulders. He has not put his arms in it.');
    await a.show('caleb', 'Something has been sent for me. I can hear it asking for directions. It is very patient, and it has my name right.');
    await a.show('weird', 'ASOMOSA SENT IT. THE FAVOURITE. THE ONE WHO DID NOT SAY NO.');
    const n = await a.ask('caleb:sad', 'You may ask me one thing. I will try to answer it in a way you can keep.', [{ label: '"Whose name is on the egg?"', note: 'SANITY CHECK 5' }, { label: '"Are you all right?"' }, { label: 'Leave him be.' }]);
    if (n === 0) {
      await a.show('caleb', 'My parent\'s. It is how you address a letter home. Mr. Katz was only holding it when it was answered.');
      if (await a.sanity(5, 'whose name is on the egg')) { await a.show('caleb', 'You heard that and you are still standing there. Then take this. It is a way of seeing where a thing is thin.'); a.give('smarts', { expose: 3 }, 'Return Address'); }
    } else if (n === 1) {
      a.keepsake?.({ name: 'Somebody Asked', who: 'any', fx: { heal: 3, guard: 2, calm: 1 }, cost: 1, art: 'cast:caleb-sad', title: 'WHAT IT COST YOU: FOUR WORDS', say: 'Nobody had asked him, in that building, in four years. He answered as if it were a question with an answer. You keep finding that you are steadier for it.' });
      await a.show('caleb:sad', 'Nobody has asked me that in this building. I was told it would be easy to let it be eaten. Then somebody shared their fries with me. In ninth grade. It was not even a nice somebody.');
      a.mind(1, 'Caleb, of all people');
    }
  },
  async charity(a, again) {
    if (again) return a.show('charity', a.S.flags.askedQueen ? 'The ballot box. Ticket table. I just want to know.' : 'What.');
    await a.show('charity', "If you are going to the gym. There was a ballot box. On the ticket table, with the little pencils. I am not asking you to bring me the crown. I'm not insane.");
    await a.show('charity:sad', 'I just want to know. I did everything right for four years so that one thing would have my name on it. I would like to know if it did.');
    a.S.flags.askedQueen = true;
    const n = await a.ask('charity', 'What.', [a.opt('"You and Mirlande used to be friends."', 'charm'), { label: '"I\'ll look."' }]);
    if (n === 0) {
      if (await a.check('charm', 'medium', ["You don't make it a question. She looks at the board, where Mirlande's handwriting is.", 'It lands like a thing you were told and should not have repeated.'], { with: 'charity' })) {
        await a.show('charity:sad', 'We were nine. Then my mom married a man with a boat, and she sat me down and said we don\'t know those people now. So I didn\'t. I was really good at it. Don\'t tell her I remember her phone number.');
        a.mind(1, 'something true');
        a.S.flags.charityTold = true;
      } else { await a.show('charity:angry', 'We were never anything. Go and count my votes.'); a.fallout?.({ title: 'WHAT YOU SHOULD NOT HAVE REPEATED', card: { name: 'Something You Were Told', fx: { expose: 2, self: 2 }, keepHurt: 1, art: 'cast:charity-angry', say: 'It was given to somebody to keep, and it reached you, and you spent it. It still works. That is the worst thing about it.' } }); }
    }
  },
  async wendy(a, again) {
    if (again) return a.show('wendy', 'They were my grandmother\'s. If the cash register thing lowballs you, walk.');
    await a.show('wendy', 'No car came.');
    await a.show('wendy:sad', "I knew it wouldn't. There's no car. There hasn't been a car since February. There's a guy in a suit who comes on Tuesdays and puts stickers on things. Nobody here knows that. You don't know that.");
    await a.show('charm', 'The richest girl in school has been taking the bus since February and doing her make-up on it so nobody could tell. That took more nerve than anything you saw yesterday.');
    await a.show('wendy', 'Here. Trade them. They are real. Everything I have left that is real fits in one ear.');
    a.supply(4);
    a.toast('+4 supplies', 'good');
  },
  async ryan(a, again) {
    if (again) return a.show('ryan', a.S.flags.ryanDown ? 'I said I was done. I\'m done.' : 'What are you looking at?');
    await a.show('ryan:smug', "Hey, Area 51. Ask your real mom if she can beam us up. Oh wait. She's the reason we're HERE, isn't she. Look at him. He's not even mad. Say something, freak.");
    await a.show('', 'Caleb says nothing. He has the look of somebody waiting for weather to pass.');
    await a.show('charm', "Ryan Fickman says it exactly the way it gets said to him at his own dinner table, in his father's voice. He does not know he is doing an impression.");
    const n = await a.ask('', 'Somebody should do something.', [a.opt('Stand between them.', 'guts'), a.opt('"Who talks to you like that, Ryan?"', 'charm'), { label: 'Stay out of it.' }]);
    if (n === 0) {
      if (await a.check('guts', 'medium', ['You do not say anything. You just go and stand there. It turns out to be a wall.', 'You go and stand there, and he looks at how you are standing, and laughs.'], { with: 'ryan' })) {
        await a.show('ryan:afraid', "Whatever. I'm done. It was a joke.");
        await a.show('caleb', 'You did not have to. I did not know that people did that when they did not have to.');
        a.S.flags.ryanDown = true;
        a.give('caleb', { guard: 3, hit: 2 }, 'Somebody Stood There');
      } else { a.hurt(2); a.fallout?.({ title: 'HOW YOU WERE STANDING', card: { name: 'He Laughed', fx: { once: true }, cost: 1, heldFoe: 1, text: 'Stand there again, properly. It is gone for good.', art: 'cast:ryan-smug', say: 'He looked at how you were standing, and he laughed, and now you know how you were standing. So does everything else in the building.' } }); }
    } else if (n === 1) {
      if (await a.check('charm', 'hard', ['He opens his mouth for the comeback and it is not there. Something else is, for a second, and it is much older than the jacket.', 'He has a comeback for that. He has had it ready for years.'], { with: 'ryan' })) {
        await a.show('ryan:sad', "...Shut up. Nobody. Shut UP.");
        a.keepsake?.({ name: 'The Right Question', who: 'any', fx: { weaken: 4, expose: 2 }, cost: 1, art: 'cast:ryan-sad', title: 'WHAT YOU SAW IN HIM', say: 'You asked it kindly, which was the cruel part. For one second there was a boy at a dinner table. You know where to look for that, now, in anything.' });
        a.S.flags.ryanDown = true;
        a.mind(1, 'the right question');
        a.luck(1);
      } else { await a.show('ryan:smug', "Nobody talks to me like anything. I'm fine. Worry about the freak."); a.fallout?.({ id: 'holdmusic', title: 'HIS COMEBACK, WHICH HE HAS HAD READY FOR YEARS' }); }
    } else a.keepsake?.({ name: 'You Looked Away', who: 'any', fx: { gain: 3, mindCost: 1 }, cost: 0, res: true, art: 'cast:caleb', title: 'WHAT YOU DID NOT DO', say: 'It was not your business. It is very light to carry, and it buys things. Caleb did not look at you either, afterwards. He was being polite.' });
  },
  async talia(a, again) {
    if (again) return a.show('talia', 'Side B is still not for playing.');
    await a.show('talia', "It works here. All of it. The salt, the chalk, the stuff I read out of a paperback with a wolf on the cover. At home it was a hobby. Here it's just... physics.");
    await a.show('talia:sad', 'My abuela would have been so smug.');
    const n = await a.ask('talia', 'I can do one thing before you go. Small. The big ones want paying for.', [{ label: 'Read the cards for the way ahead.', note: 'LUCK +2' }, { label: 'Take the sin off something.', note: 'mends a cracked Sanity Die', off: !a.S.sanity.some((d) => d.state === 'cracked') }, { label: 'Nothing. Save it.' }]);
    if (n === 0) { a.luck(2); await a.show('talia', 'The Tower, reversed. Then the Tower again. Then a card that is not in this deck. So: lucky, I guess?'); }
    else if (n === 1) { a.mend(); await a.show('talia', 'There. It went somewhere. I did not look where.'); }
  },
  sofia: (a) => a.show('sofia', "Go. I'll keep Charity from eating anybody."),
  mirlande: (a) => a.show('mirlande', 'I am making a rota. If you are not back by the time I finish it I am putting you on it anyway.'),
  hunter: (a) => a.show('hunter', "I've got the door."),
};

// ---------------------------------------------------------------- scenes between two people (the pitch: who you send unlocks who talks)
export const pairs = [
  { id: 'hunter-caleb', who: ['hunter', 'caleb'], lines: [
    ['hunter', 'Fickman been on you long?'],
    ['caleb', 'Since I arrived. It is all right. He is only saying what was said to him.'],
    ['hunter', "Yeah. That's how it works. Doesn't make it all right."],
    N("Hunter Bast looks at his own hands for a while. They are a mechanic's hands, and have been since he was fifteen."),
    ['hunter:sad', "My dad was like that. Louder. You know what I worked out? You don't have to win. You just have to stop being the easiest thing in the room. You stand up one time and they go find a softer chair."],
    ['caleb', 'My parent is also like that. Larger.'],
    ['guts', 'He is not joking. You have never heard anybody not joke so hard.'],
    ['hunter', 'Then stand up one time.'],
    (a) => { a.give('caleb', { hit: 4, guard: 2 }, 'One Time'); a.mind(1, 'saying it out loud'); },
  ] },
  { id: 'mirlande-nidal', who: ['mirlande', 'nidal'], lines: [
    ['nidal', 'Can I tell you something that is not on the agenda?'],
    ['mirlande', 'There is no agenda. I mean, there is. It is in my head. Go on.'],
    ['nidal:sad', "I told my parents in March. About me. They/them, all of it. My mother said \"we will discuss it after exams\". It is after exams. I'm here. I keep thinking: well, that is one way to not have the conversation."],
    ['mirlande:sad', 'Nidal.'],
    ['nidal', 'It is fine. It is statistically fine.'],
    ['smarts', 'It is not fine, and they have worked out exactly how not fine to four decimal places, and that is what they do instead of crying.'],
    ['mirlande', 'When we get back, and we are getting back, I have authority over the bake sale. I am told it is all I have. You are getting a cake that says THEY on it in letters a foot high.'],
    ['nidal', '...Carrot?'],
    ['mirlande', 'Obviously carrot.'],
    (a) => { a.mind(2, 'carrot cake'); },
  ] },
  { id: 'mirlande-caleb', who: ['mirlande', 'caleb'], lines: [
    ['mirlande', 'They put gum in my hair in sixth grade. Charity held my arms. I ran for president the next year out of spite and I have not stopped.'],
    ['caleb', 'My parent expects a great deal of me also.'],
    ['mirlande', "Mine want Yale. What do yours want?"],
    ['caleb:sad', 'Everything. I was sent ahead to say when it was ready.'],
    N('Mirlande Saint has chaired four years of meetings. She knows what it sounds like when somebody tells the truth by accident.'),
    ['smarts', 'He has not blinked since the fire was lit. His shadow is pointing toward the fire. The writing on the egg was in the same hand as his English homework.'],
    ['mirlande:afraid', 'Caleb. When did you say you transferred here?'],
    ['caleb', 'I did not say. Nobody asked. You are the first person who has asked me anything and then waited.'],
    (a) => a.sanity(5, 'what Mirlande is putting together'),
    (a) => { a.give('mirlande', { expose: 2, guard: 3 }, 'Minutes Of The Meeting'); },
  ] },
  { id: 'shaun-hunter', who: ['shaun', 'hunter'], lines: [
    ['shaun', 'So are we going to talk about it?'],
    ['hunter', 'No.'],
    ['shaun', 'She went out with both of us, man. At one point in the same week.'],
    ['hunter', "That's a Charity problem. I don't have a you problem."],
    ['shaun:angry', 'You have had a me problem since freshman year!'],
    ['hunter:sad', "I have a brother. Cody. He's ten. If I'm not home he goes to our dad, and I would walk through every one of those things out there before I let that happen. That's my whole problem. You're just a guy who's good at sports."],
    N('Shaun Davis, who has been the most important person in every room he has ever stood in, sits with that.'),
    ['shaun:sad', "...I've got a scholarship I don't even want that bad. I just never thought about not taking it. Okay. Cody. We get you home first. I'll call it. I always win the toss."],
    ['guts', 'Two of you now. It is twice as loud in here and, somehow, twice as steady.'],
    (a) => { a.luck(1); return a.spark('A truce, of sorts.'); },
  ] },
  { id: 'sofia-hunter', who: ['sofia', 'hunter'], lines: [
    ['sofia', 'You save me a seat. In detention. Every time.'],
    ['hunter', 'No I don\'t.'],
    ['sofia:smug', 'You move your bag.'],
    ['hunter', "...It's a heavy bag."],
    ['charm', 'Let him have the bag. The bag is doing a lot of work for him.'],
    ['sofia:sad', "My parents are going to think I ran. That's what they'll decide happened. People in my family who go missing aren't missing, they're in trouble. I keep trying to work out if being here is worse than going home and explaining."],
    ['hunter', "Then don't explain. Come to the shop. Nobody asks anybody anything at the shop."],
    (a) => { a.mind(2, 'a seat saved'); },
  ] },
  { id: 'sofia-mirlande', who: ['sofia', 'mirlande'], lines: [
    ['sofia', "You know that last year I'd have been standing next to Charity. In that hallway. I'd have had a line ready."],
    ['mirlande', 'I know. You had one in tenth grade. About my shoes.'],
    ['sofia:sad', 'You remember it.'],
    ['mirlande', 'I am the kind of person who remembers it. It is why I win elections and why I do not get invited to things.'],
    ['charm', 'You could apologise. It would be true, and she would write it down, and it would be worth nothing. Do the other thing.'],
    ['sofia', "They were fine shoes. I was just scared of what'd happen if I wasn't the one saying it."],
    ['mirlande:smug', 'They were excellent shoes.'],
    (a) => { a.give('sofia', { daze: 3, mend: 3 }, 'The Other Thing'); },
  ] },
  { id: 'nidal-shaun', who: ['nidal', 'shaun'], lines: [
    ['shaun', "You're not going to tell anybody about the tutoring."],
    ['nidal', 'Who would I tell? Everybody I know is in one room.'],
    ['shaun:sad', 'Four years of straight As. I just want it on the record that I could do the reading. I just did it slower, and you sat there, and you never once made the face.'],
    ['nidal', 'You brought snacks. Nobody else I taught brought snacks.'],
    ['smarts', 'The golden child worked twice as hard as anybody knew and hid it, because effort was not part of the brand. Revise your estimate of him. Upward.'],
    (a) => { a.luck(1); a.mind(1, 'on the record'); },
  ] },
  { id: 'sofia-caleb', who: ['sofia', 'caleb'], lines: [
    ['caleb', 'What was it like? The dance.'],
    ['sofia', 'You were at the dance.'],
    ['caleb', 'I was in the building. I am asking what it was like.'],
    ['charm', 'Everything you know about people slides off him. So tell him the truth. There is nothing else that will stick.'],
    ['sofia:sad', 'Hot. Loud. Everybody pretending to have a better time than they were, and then for about one song, actually having it. One song. Out of the whole thing.'],
    ['caleb:sad', 'I would like to have been there for the one song.'],
    ['weird', 'IT WAS NEVER GOING TO BE ALLOWED. THAT IS WHY THE SCHOOL WAS TAKEN DURING IT.'],
    (a) => a.sanity(4, 'what Caleb let slip'),
    (a) => { a.mind(1, 'one song'); },
  ] },
];
// Whoever of the three have something to say to each other, once each.
async function fireside(a) {
  const scene = pairs.find((p) => !a.S.done['pair-' + p.id] && p.who.every((id) => a.here(id)));
  if (!scene) {
    if (a.S.done.quiet) return;
    a.done('quiet');
    await a.show('', 'Nobody says anything for a while. That is also a thing people can do for each other.');
    a.mind(1, 'the quiet');
    return;
  }
  a.done('pair-' + scene.id);
  a.music('camp');
  await a.scene(scene.lines);
  a.music('night');
}

// ---------------------------------------------------------------- the rooms of the Field House
// Night two: everybody is in Detention Hall until three have gone out of the door. Then most of the rest find something to do
// with themselves somewhere in the Field House (`out` is set the first time the party walks into another room).
const home = (S) => !S.flags.out;
const out = (S) => !!S.flags.out;
export const moves = [{ flag: 'out', from: 'lobby', when: (S) => !!S.flags.left }];
export const rooms = {
  lobby: { name: 'Detention Hall',
    people: [
      // These four stay: what they have to say is about this room and who is in it.
      { id: 'charity', at: [-0.52, 0.1] }, { id: 'ryan', at: [0.6, 0.2] }, { id: 'caleb', at: [0.66, -0.7] }, { id: 'mirlande', at: [-0.2, -0.45] },
      { id: 'wendy', at: [-0.3, 0.3], when: home }, { id: 'shaun', at: [0.7, -0.25], when: home }, { id: 'nidal', at: [-0.72, -0.2], when: home },
      { id: 'talia', at: [-0.1, 0.66], when: (S) => S.flags.talia && home(S) },
      { id: 'sofia', at: [0.1, -0.3], when: home }, { id: 'hunter', at: [0.35, 0.55], when: home },
    ],
    beats: [
      { id: 'list', at: [-0.6, -0.92, 1.6], label: "Mirlande's list, on the board", needs: 'light', async run(a) {
        await a.show('', 'The chalk has stopped running. Over what it left, in block capitals: WATER. FOOD. WHO IS HURT. WHO IS MISSING. The last column is very long and she has started abbreviating.');
        await a.show('smarts', 'Under all of it, small, where she thought nobody would look: HOME?');
        a.luck(1);
        a.done('list');
      } },
    ] },
  hall: { name: 'Locker Corridor',
    enter: [N('Lockers, Hornet maroon, both sides, further than the building is long. Every one of them is open exactly one inch.'),
      ['guts', 'Do not look in the gaps. You will only want to look in the next one.'],
      ['weird', 'THEY ARE NOT OPEN. THEY ARE LISTENING.'],
      ['nidal', 'This corridor was sixty metres yesterday. I ran it for the fitness test. I am not going to tell you what it is now.', { if: has('nidal') }],
      N('<b>DICE CHECKS.</b> Some things in the rooms ask the party for a roll. Everybody rolls the die of what they are good at, and the room wants particular faces. Anything bought from Goescia always lands its own way, once.')],
    people: [{ id: 'wendy', at: [-0.6, 0.45], when: out, key: 'locker', async say(a, again) {
      if (again) return a.show('wendy', 'Twelve, thirty, six. It still works. I do not know what that means either.');
      await a.show('', 'Wendy Ma is at her own locker. It is open one inch, like all the rest. She is doing the combination anyway, because it is hers.');
      await a.show('wendy', 'Twelve, thirty, six. Same as it has always been.');
      await a.show('', 'It opens the rest of the way. On the inside of the door, over the magazine pictures, there is a white label with a bar code and a date in February.');
      await a.show('wendy:sad', 'He came to school. The man with the stickers. He did my locker.');
      if (await a.sanity(4, 'the sticker')) {
        await a.show('', 'She peels it off, folds it in half with the sticky side in, and puts it in your hand like a tip.');
        await a.show('wendy', "Don't lose that. It is the only thing in this building that anybody definitely owns.");
        a.luck(1);
      }
    } }],
    beats: [
      { id: 'crate', at: [0.4, 0.3, 0.6], label: 'A lost-property crate', async run(a) {
        if ((await a.challenge('THE CRATE', 'A plywood crate, nailed shut, stencilled LOST PROPERTY 1987 TO PRESENT. It is heavy in the way that a full thing is heavy.', [
          { need: [], label: 'It comes apart, and so does what was in it', run: async (x) => { await x.show('', 'It comes apart in your hands like wet cake. Whatever was in it has been in there too long to be anything.'); } },
          { need: ['Mundane'], label: 'One thing worth carrying', run: async (x) => { await x.show('', 'Somebody gets it open properly. A coach\'s first-aid tin, still sealed.'); x.supply(3); x.toast('+3 supplies', 'good'); } },
          { need: ['Mundane', 'Mundane'], label: 'Two things worth carrying', run: async (x) => { await x.show('', 'Open, and sorted, and under the first-aid tin there is a varsity scarf wrapped round something that rattles like luck.'); x.supply(5); x.luck(1); x.toast('+5 supplies', 'good'); } },
        ])) === -1) return;
        a.done('crate');
      } },
      { id: 'locker', at: [-0.94, -0.3, 1.3], label: 'Locker 104', needs: 'dark', async run(a) {
        await a.show('', 'In the dark one locker has a name on it in the green that only shows in the dark. C. ELAC. It is the only one that is shut.');
        await a.show('caleb', 'Please do not. There is nothing in it. That is the problem. I never worked out what to put in it.', { if: has('caleb') });
        const n = await a.ask('', 'It is not locked.', [{ label: 'Open it.', note: 'SANITY CHECK 5' }, { label: 'Leave it.' }]);
        if (n === 0) {
          await a.show('', 'A class photograph, taped inside the door. Every senior in Helmsley High, in four rows, and in every single face the same polite, careful expression, as if one person had practised it in the mirror four hundred times.');
          if (await a.sanity(5, 'the class photograph')) await a.spark('You looked at all of them.');
        }
        a.done('locker');
      } },
    ] },
  courtyard: { name: 'The Track',
    enter: [N('The running track, and the field inside it, and the sky all the way round. The bleachers go up further than bleachers do. Something burned in the middle of the field, not long ago.'),
      (a) => { a.reveal('track'); return a.wait(1500); },
      ['shaun:afraid', 'What WAS that?', { if: has('shaun') }],
      ['sofia:afraid', 'It is closer than last night.', { if: has('sofia') }],
      ['caleb', 'That one is not it. That is only what it is standing in.', { if: has('caleb') }],
      (a) => a.sanity(4, 'the sky over the track')],
    people: [{ id: 'nidal', at: [0.6, -0.5], when: out, key: 'track', async say(a, again) {
      if (again) return a.show('nidal', 'Four hundred. Four hundred. Four hundred. Do not make me say it again.');
      await a.show('', 'Nidal Hamdan is walking lane one with a trundle wheel out of the equipment cage, counting the clicks under their breath.');
      await a.show('nidal', 'Lane one is four hundred metres. Lane eight is four hundred metres. That is not how circles work.');
      await a.show('smarts', 'Either the outside is the same size as the inside, or distance is being issued here per person. You cannot fix either with a trundle wheel. It is still better to know.');
      await a.show('nidal:sad', "I ran this for the fitness test and came last. I'd come last again. It is the only measurement out here that came out the same.");
      await a.show('nidal', 'Take the short way wherever there is one. I do not think the long way is longer. I think it is just more.');
      a.luck(1);
    } }],
    beats: [
      { id: 'bonfire', at: [0.0, 0.1, 0.5], label: 'What is left of a bonfire', async run(a) {
        if ((await a.challenge('THE ABANDONED CAMPFIRE', 'The homecoming bonfire pit. Somebody relit it recently and left in a hurry: a blanket, a thermos, a ring of folding chairs facing the ash. It could be a place to rest, if anybody here can get it going and patch people up.', [
          { need: [], label: 'Cold ash, and the feeling of having been expected', run: async (x) => { await x.show('', 'Nobody can get it to catch. You sit in the cold chairs anyway, and after a minute you all notice that there is one chair more than there are of you.'); await x.sanity(3, 'the extra chair'); } },
          { need: ['Fire', 'Heal'], label: 'A proper rest: body or head', run: async (x) => {
            x.sfx('fire');
            const n = await x.ask('', 'It catches. Somebody finds the first-aid things in the thermos bag. A rest will mend one thing, not both.', [{ label: 'Rest the body.', note: '+12 HP' }, { label: 'Rest the head.', note: 'mends three steps of MIND' }]);
            if (n === 0) x.heal(12); else x.mind(3, 'the fire');
          } },
          { need: ['Fire', 'Heal', 'Arcane'], label: 'A proper rest: body and head', run: async (x) => { x.sfx('fire'); await x.show('', 'It catches, and burns a colour that is only nearly orange, and for once that is a comfort. Whatever is in the thermos is still hot.'); x.heal(12); x.mind(3, 'the fire'); } },
        ])) === -1) return;
        await fireside(a);
        a.done('bonfire');
      } },
    ] },
  science: { name: 'Weight Room',
    choice: 'Every machine in here has been left mid-rep. The weights are up. Nothing is holding them.',
    enter: [N('The weight room smells the way it always did: rubber, chalk, somebody else. The mirrors along one wall are showing the room a half-second late.'),
      ['guts', 'You know this room. You are good in this room. Do not let it be good at you.']],
    people: [{ id: 'shaun', at: [-0.35, -0.5], when: out, key: 'weights', async say(a, again) {
      if (again) return a.show('shaun', "Go. I'll have finished by the time you're back. It's the only thing in here I know how to finish.");
      await a.show('', 'Shaun Davis is in the weight room, doing the one thing he knows how to do with a bad day. The mirror is showing him half a second late, and he has turned his back on it.');
      await a.show('shaun', "Spot me. Thirty seconds. I can't do the last one with nobody watching. I never could. Don't tell anybody.");
      const n = await a.ask('shaun', 'Please.', [{ label: 'Spot him.' }, a.opt('"You do not have to earn being here, Davis."', 'charm')]);
      if (n === 0) {
        await a.show('', 'You stand at the bar. He does the last one. In the mirror, half a second later, somebody else is standing where you are, and Shaun does not look round.');
        await a.show('shaun', 'Thanks. Give me your hands. No, both. Trainer taught me to tape them properly and it is the only first aid I have.');
        a.heal(4); a.toast('+4 HP', 'good');
      } else if (await a.check('charm', 'medium', ['He racks the bar and sits there with his hands on his knees for a while.', 'He laughs, a little too fast, and gets back under the bar.'], { with: 'shaun' })) {
        await a.show('shaun:sad', "...Say that again in a week. I can't hear it yet. But say it again.");
        a.mind(1, 'something true, said out loud');
      } else { await a.show('shaun', 'Sure. Spot me anyway.'); if (a.fallout) { await a.show('', 'You spot him. He does four more sets than a person should, to prove something to nobody in particular, and you hold the bar through all of them.'); a.fallout({ short: true, why: 'ARMS LIKE WET ROPE' }); } }
    } }],
    beats: [
      { id: 'bench', at: [0.3, 0.2, 0.9], label: 'The bench, loaded', async run(a) {
        await a.show('', 'The bar is loaded with every plate in the room and a few that do not belong to the set. It wants a spotter.');
        if (!a.voice('guts')) { await a.show('smarts', 'Nobody here is going to lift that. Write it down and walk on.'); a.done('bench'); return; }
        if (await a.check('guts', 'hard', ['It goes up. It should not, and it goes up, and something that was sitting on the other end of it lets go and leaves.', 'It does not go up. It comes down, slowly, and you get out from under most of it.'])) a.give('guts', { hit: 4, guard: 2 }, 'Spotter');
        else a.hurt(4);
        a.done('bench');
      } },
      { id: 'mirror', at: [-0.94, 0.2, 1.4], label: 'The mirror wall', needs: 'dark', async run(a) {
        await a.show('', 'In the dark the mirror catches up. It shows the three of you, and behind you a fourth, your height, standing the way you stand.');
        if (await a.sanity(5, 'the fourth one')) { await a.show('charm', 'You wave. It does not wave. But it is embarrassed, you can tell, and embarrassed things can be reasoned with.'); a.luck(1); }
        a.done('mirror');
      } },
    ] },
  pool: { name: 'Swimming Pool',
    choice: 'The water is level. The room is not: the whole natatorium is leaning, and the pool has stayed where it was.',
    enter: [N('The pool. Full to the lip, lit from underneath, and perfectly flat while the building tilts round it. The lane ropes go down instead of across.'),
      ['shaun', "That's the water. All of it. We could run a line of bottles back in an hour.", { if: has('shaun') }],
      ['smarts', 'Water for eleven people for a month, and a chair on stilts that has something sitting in it.'],
      ['guts', 'Of course it does.']],
    people: [{ id: 'lifeguard', model: 'lifeguard', at: [0.5, -0.5], height: 2.7, talk: false, looks: true, when: (S) => !S.flags.water }],
    beats: [
      { id: 'water', at: [0.0, 0.15, 0.5], label: 'Fill the bottles', async run(a) {
        await a.show('', 'You kneel at the edge with the bottles. The whistle goes before the first one is under.');
        const r = await a.fight('lifeguard');
        if (!r.won) { await a.show('', 'You come up coughing on the tiles with no memory of the last minute. The bottles are empty. It is back in its chair.'); a.mind(-1, 'the pool'); return; }
        a.S.flags.water = true;
        a.sfx('splash');
        await a.show('', 'The ring rolls off across the tiles, round and round, the way a dropped coin does. You fill everything that will hold water. It tastes of nothing at all, which tonight is the best thing you have tasted.');
        a.supply(6); a.heal(4); a.toast('WATER · +6 supplies', 'good');
        a.done('water');
        await a.redraw();
      } },
      { id: 'deep', at: [-0.4, 0.4, 0.4], label: 'The deep end', needs: 'dark', async run(a) {
        await a.show('', 'With the lights off the pool has no bottom. Very far down there is a second set of lane ropes, and a second surface, and somebody kneeling at the edge of it with bottles.');
        const n = await a.ask('weird', 'YOU CAN REACH DOWN. THEY WILL REACH UP.', [{ label: 'Reach down.', note: 'SANITY CHECK 6' }, { label: 'Turn the lights back on.' }]);
        if (n === 0) {
          if (await a.sanity(6, 'whoever reached up')) { await a.show('', 'A wet hand, your temperature, puts something in yours and lets go.'); a.upgradeSanity('from the deep end'); a.luck(1); }
        }
        a.done('deep');
      } },
    ] },
  utility: { name: 'Boiler Room',
    enter: [N('The boiler room under the pool. The boiler has its door open, and what is burning in it is purple, and leaning toward you the way a dog does.'),
      ['weird', 'IT IS A SMALL ONE. IT ONLY WANTS TO MAKE THINGS BETTER OR WORSE. IT HAS NO PREFERENCE.']],
    people: [{ id: 'hunter', at: [-0.45, 0.3], when: out, key: 'boiler', main: false, async say(a, again) {
      if (again) return a.show('hunter', "It's a boiler. It wants to be a boiler. Leave it with me.");
      await a.show('', "Hunter Bast is on his back under the boiler with a wrench off the custodian's cart, as if what is burning in there were a problem with a carburettor.");
      await a.show('hunter', "Pilot's fine. Flue's fine. It's burning something that isn't gas, and it leans. Engines don't lean.");
      await a.show('', 'He slides out and wipes his hands on a gym towel.');
      await a.show('hunter:sad', "Cody thinks I can fix anything. I let him think it. I'd like one thing in this building to prove him right.");
      await a.show('hunter', "If you're going to put a hand near that door, do it from the left. It can't lean left. I checked.");
      a.luck(1);
    } }],
    beats: [
      { id: 'forge', at: [0.5, -0.6, 1.0], label: 'The furnace', async run(a) {
        const n = await a.ask('', 'A forge, pulsing with an impossibly vivid purple flame. It looks almost alive. There are tongs on a hook.', [{ label: 'Try your hand as a smith.', note: 'a die goes in: better, or cursed' }, { label: 'Leave immediately.' }]);
        if (n === 1) return;
        if ((await a.challenge('THE INFERNAL FORGE', '', [
          { need: [], label: 'It comes out wrong', run: async (x) => { x.sfx('forge'); await x.show('', 'Nobody here knows how to hold it. What comes out of the fire is still a face of a die, but it has been thought about by something, and it comes out blank.'); x.ruin(); } },
          { need: ['Hammer'], label: 'Forged: one die, twice better', run: async (x) => { x.sfx('forge'); await x.show('', 'Somebody has swung a hammer before. Twice, on the anvil, while it is still that colour.'); await x.spark('Out of the fire.'); await x.spark('And again.'); } },
          { need: ['Hammer', 'Arcane'], label: 'Forged, and something of the flame kept', run: async (x) => { x.sfx('forge'); await x.show('', 'Hammer, and a word said over it that nobody remembers learning. The flame goes into the work and stays.'); await x.spark('Out of the fire.'); await x.spark('And again.'); x.give(x.S.party[0], { burn: 3, hit: 2 }, 'Purple Flame'); } },
        ])) === -1) return;
        a.done('forge');
      } },
    ] },
  shop: { name: 'Equipment Room',
    enter: [N('The equipment cage, where you signed out the dodgeballs. There is a counter across it now, and a bell, and a sign in a handwriting that leans forward: STILL OPEN.')],
    people: [{ id: 'goescia', at: [0.2, -0.5] },
      { id: 'talia', at: [-0.5, -0.05], when: (S) => S.flags.talia && out(S), key: 'cards', async say(a, again) {
        if (again) return a.show('talia', 'It asked if I wanted the deck gift-wrapped. I said no. It wrapped it anyway.');
        await a.show('', 'Talia Torres is at the counter, not buying. She has dealt three cards face up on it. The thing with a cash register for a head is delighted, and keeps ringing itself.');
        await a.show('talia', "I'm reading for it. It asked. It doesn't have a future. I've dealt four times. It just has inventory.");
        await a.show('goescia', 'INVENTORY IS A FUTURE! It is the ONLY future! Ask me what is in the back!');
        await a.show('talia:afraid', "Don't ask it what's in the back.");
        await a.show('talia', "Here. It paid me. I don't want anything it paid me with.");
        a.supply(2); a.toast('+2 supplies', 'good');
      } }] },
  nurse: { name: "Trainer's Room",
    choice: 'Two padded tables, a tub of ice that has not melted, tape in every width. Somebody kept this room ready.',
    enter: [N("The trainer's room. It smells of liniment and it is, as far as you can tell, only a room."),
      ['smarts', 'A room that has not changed is either safe or patient. You have had this thought before. Last time it was safe.']],
    people: [{ id: 'sofia', at: [0.45, 0.25], when: out, key: 'triage', main: false, async say(a, again) {
      if (again) return a.show('sofia', "Sit down or go. You are dripping on my triage.");
      await a.show('', "Sofia Kravchenko has turned the trainer's room into something with a system: tape here, ice packs that are no longer cold there, a sign-in sheet with one name on it, hers.");
      await a.show('sofia', 'Cheer camp. Three summers. You learn to wrap an ankle in the dark with somebody crying on you. I never thought that would be the useful thing about me.');
      await a.show('sofia:sad', "Sit. Whoever is bleeding. I can hear you not telling me.");
      a.heal(5); a.toast('+5 HP', 'good');
    } }],
    beats: [{ id: 'table', at: [-0.4, -0.3, 0.8], label: 'The padded table', needs: 'light', async run(a) {
      const n = await a.ask('', 'A rest site. It will mend one thing, not both.', [{ label: 'Tape and ice.', note: '+12 HP' }, { label: 'Lie down and count the ceiling tiles.', note: 'mends three steps of MIND' }]);
      if (n === 0) a.heal(12); else a.mind(3, 'counting tiles');
      await fireside(a);
      a.done('table');
    } }] },
  security: { name: 'AV Closet', foe: 'pictureday', watcher: true,
    enter: [N('The AV closet. Carts, tripods, a wall of labelled shelves. AV CART 3 has a card in its slot: SIGNED OUT. There is a flash going off in here, over and over, and no sound of a shutter.'),
      ['smarts', 'AV Cart 3. You have seen that written down somewhere today. You have seen it quite a lot.']],
    won: [N('The flash goes off one last time and stays on, and then it is only a bulb. A strip of four photographs comes out of the suit pocket. They are of the next four rooms. You are in all of them.'),
      ['guts', 'Keep those. Knowing where you are going to be standing is the only edge anybody has ever had.'],
      (a) => { a.luck(1); }],
    beats: [{ id: 'signout', at: [0.6, -0.6, 1.2], label: 'The sign-out sheet', needs: 'light', async run(a) {
      await a.show('', 'AV CART 3 · CAMCORDER · signed out MAY 22, 7:40 PM. The signature is a straight line. So is the one above it, and the one above that, back to the top of the page, which is dated 1993.');
      if (!a.voice('smarts')) { await a.sanity(4, 'the sign-out sheet'); a.done('signout'); return; }
      if (await a.check('smarts', 'medium', ['Somebody has been filming this school for eleven years and returning the camera on time. You take the spare tripod. If there is going to be a record, it can be a steady one.', 'You try to work out who is holding the camera right now and your eyes slide off the question.'])) a.perk('tripod', perkNames.tripod);
      else await a.sanity(4, 'who is holding the camera');
      a.done('signout');
    } }] },
  council: { name: 'Ticket Table',
    enter: [N('The gym foyer. A folding table with a cash box, a roll of tickets, a guest book, and a shoebox covered in gold wrapping paper with a slot cut in the lid: PROM COURT · ONE VOTE EACH.'),
      N('Through the double doors, very quietly, a slow song.'),
      ['charm', 'You are about to walk into a party late. Every instinct you have says: check your hair. Every other instinct says: run.']],
    beats: [
      { id: 'ballots', at: [0.0, -0.5, 0.9], label: 'The ballot box', needs: 'light', async run(a) {
        await a.show('', 'You tip it out on the table. Two hundred and six ballots. You count them twice.');
        await a.show('', 'Every one of them says MIRLANDE SAINT. Two hundred and six different handwritings, and you can hear, in every one, somebody trying not to laugh.');
        a.S.flags.ballots = true;
        if (a.here('mirlande')) {
          await a.show('mirlande:sad', '...Oh.');
          await a.show('mirlande:smug', 'Well. A landslide. I have never had a landslide. I should thank my campaign team.');
          await a.show('charm', 'She has decided it is funny before anybody can see that it is not. That takes about a second. You watched her do it.');
          const n = await a.ask('', 'Say something.', [a.opt('"You\'d have been good at it."', 'charm'), a.opt('"We do not tell Charity."', 'smarts'), { label: 'Help her put them back in the box.' }]);
          if (n === 0 && await a.check('charm', 'medium', ['You mean it, and it shows. She puts one ballot in her pocket. Just the one.', 'It comes out as consolation, and she has a lifetime of practice spotting consolation.'], { with: 'mirlande' })) a.give('mirlande', { guard: 4, daze: 2 }, 'Write-In');
          else if (n === 0 && a.fallout) { await a.show('mirlande', 'Thank you. That is very kind.'); await a.show('', 'She says it the way you sign for a parcel.'); a.fallout({ title: 'WHAT SHE HANDED BACK', card: { name: 'Consolation', cant: true, keepShort: 1, keepFade: true, art: 'cast:mirlande-sad', say: 'You gave it to her and she handed it straight back, politely, the way you return a casserole dish. Now it is yours to carry.' } }); }
          else if (n === 1) { await a.show('mirlande', 'We absolutely do not tell Charity. I want it minuted that I thought of it first.'); a.luck(1); }
          else a.mind(1, 'putting them back');
        } else {
          await a.show('guts', 'Somebody organised this. It took effort. People will work very hard to be cruel if you let them call it a joke.');
          await a.show('', 'You put one ballot in your pocket. You are not sure who it is for.');
          a.supply(1);
        }
        a.done('ballots');
      } },
      { id: 'coats', at: [0.7, 0.1, 1.0], label: 'The coat check', needs: 'dark', async run(a) {
        await a.show('', 'Four hundred coats on numbered hangers. With the lights off you can see that every one of them is still warm.');
        a.supply(3); a.toast('+3 supplies · from the pockets', 'good');
        await a.sanity(4, 'the coats');
        a.done('coats');
      } },
    ] },
  gym: { name: 'Gymnasium', foe: 'promqueen',
    enter: (S) => [N('The prom is still set up. Streamers, the balloon arch, the tables with the little disposable cameras. The rented light is going round.'),
      N('On the dance floor: formalwear. Four hundred sets of it. Tuxedos and gowns standing in pairs with nobody in them, holding each other up, turning very slowly to a song that ended yesterday.'),
      ['guts', 'They are not dead. You would know what to do with dead.'],
      ['smarts', 'They are being kept. In the shape of the last thing they were doing. Somebody wanted the dance and did not want the people.'],
      ['caleb:sad', 'This was meant to be how it was told that the school was ready. A celebration. I was supposed to be standing on that stage.', { if: has('caleb') }],
      N(S.flags.ballots ? 'On the stage, under the arch, somebody is being crowned. The sash is the right way round for you to read it. You already know what it says.' : 'On the stage, under the arch, somebody is being crowned.')],
    won: (S) => [N('The gown goes down like a tent with the pole taken out. The tiara stays where it was for a second longer, out of habit, and then drops into your hands.'),
      N('The sash says MIRLANDE SAINT.'),
      ['mirlande:sad', "It's mine. They did all of this, and then they went and made it MINE.", { if: has('mirlande') }],
      ['mirlande', "Fine. I accept. My first act as queen is that nobody else in this room is anybody's joke. Give me that.", { if: has('mirlande') }],
      ['charm', 'Charity Brookman did everything right for four years for this. You are holding it. You are going to have to decide what you tell her.', { if: lacks('mirlande') }],
      (a) => { a.perk('tiara', perkNames.tiara); a.S.flags.gym = true; }] },
  art: { name: 'Trophy Hall', foe: 'mvp',
    enter: [N('The trophy hall: glass cases down both sides, every cup the school ever won, and the big framed photographs of every team. The glass is clean. Something has been keeping it clean.'),
      ['shaun:sad', 'I am in eleven of those pictures. I counted once. I was really proud of counting.', { if: has('shaun') }]],
    won: [N('The cup hits the floor and rings like a dropped bell. The little gold man on top has turned to face the way he should.'),
      ['guts', 'Most valuable. It kept score the whole fight. You were ahead.']],
    beats: [{ id: 'case', at: [-0.92, 0.0, 1.3], label: 'The newest case', needs: 'light', async run(a) {
      await a.show('', 'The last case has next year\'s trophies in it. Next year\'s, and the year after. The plates are already engraved.');
      if (a.here('shaun')) {
        await a.show('shaun:afraid', 'S. DAVIS. CAPTAIN. That is every one of them. For years. I am on trophies for seasons I am not even going to be HERE for.');
        if (await a.check('guts', 'medium', ['He puts his fist through the glass, takes the nearest one out, and reads the back. YOU DO NOT HAVE TO. He stands there with it a while.', 'He cannot look at it. He cannot look away from it either.'], { with: 'shaun' })) a.give('shaun', { hit: 3, guard: 3 }, 'Captain, Resigned');
        else await a.sanity(4, 'the engraving');
      } else { await a.show('smarts', 'The names are people in Detention Hall. All of them. Something has made plans for the survivors.'); await a.sanity(4, 'the engraving'); a.supply(2); }
      a.done('case');
    } }] },
  math: { name: 'Auxiliary Gym', foe: 'physed',
    enter: [N('The small gym. Somebody has set out cones. The climbing rope hangs from the ceiling and carries on up through it.'),
      ['guts', 'Dodgeball. You have trained your whole life for exactly this and it never once came up until now.']],
    won: [N('The ball bounces away across the boards. Each bounce is exactly as high as the last one. It is still going when you leave.'), (a) => { a.perk('whistle', perkNames.whistle); }],
    beats: [{ id: 'rope', at: [0.3, -0.3, 2.0], label: 'The climbing rope', async run(a) {
      if ((await a.challenge('THE ROPE', 'The rope goes up through a hole in the ceiling that was not in the plans. Somebody could climb it and see how the rooms are lying tonight.', [
        { need: [], label: 'Rope burn, and a look at nothing', run: async (x) => { await x.show('', 'Halfway up, the rope stops being attached to anything and you find out by coming down.'); x.hurt(3); } },
        { need: ['Mundane'], label: 'Somebody gets up it', run: async (x) => { await x.show('', 'From the top you can see the Field House laid out like a hand of cards somebody has not finished dealing. You memorise what you can.'); x.luck(2); } },
        { need: ['Mundane', 'Attribute'], label: 'Up it, and back with something', run: async (x) => { await x.show('', 'From the top you can see the Field House laid out like a hand of cards. Tied to the beam up there, where nobody could have tied it: a first-aid kit, and a note that says GOOD CLIMB.'); x.luck(2); x.heal(6); x.supply(3); } },
      ])) === -1) return;
      a.done('rope');
    } }] },
  cafe: { name: 'Snack Bar', foe: 'concessions',
    enter: [N('The snack bar, shutters up. Hot dogs turning on the rollers. Nachos. A smell of butter you could lean on. It is the first food you have seen that looks like food.'),
      ['smarts', 'Nothing has been delivered to this building since Friday. Ask yourself what is on the rollers.'],
      ['guts', 'Ask yourself after.']],
    won: [N('The glass goes and the popcorn comes out across the floor in a slow, warm drift. It keeps coming. You take what was in the fridge instead, which is sealed, and has dates on it.'), (a) => { a.supply(4); a.toast('+4 supplies', 'good'); }],
    beats: [{ id: 'slush', at: [0.55, -0.5, 1.1], label: 'The slush machine', needs: 'dark', async run(a) {
      await a.show('', 'Two tanks, turning. With the lights on: cherry, and blue raspberry. With them off, the second one is a colour that does not have a fruit.');
      const n = await a.ask('guts', 'You are thirsty. It is a drink.', [{ label: 'Drink the one that is not a fruit.', note: '+8 HP · SANITY CHECK 5' }, { label: 'Cherry is fine.', note: '+3 HP' }]);
      if (n === 0) { a.heal(8); if (await a.sanity(5, 'the flavour')) await a.show('weird', 'THAT IS WHAT HOME TASTES LIKE. YOU DID NOT MIND IT.'); }
      else a.heal(3);
      a.done('slush');
    } }] },
  bell: { name: 'Bell Tower', foe: 'usher',
    tune: (S, foe) => (S.party.includes('caleb') ? { ...foe, hp: foe.hp - 6 } : foe),
    enter: (S) => [N('The bell tower. The same one. It was at the other end of the school last night, and it is here now, behind the gym, and it does not seem to think that needs explaining.'),
      N('At the top of the stairs, where the cloud was, somebody is waiting with a torch, the way you wait to show people to their seats.'),
      N('It says, in a voice like a row of seats folding up: <b>CALEBELAC. YOUR SEAT IS HELD.</b>'),
      ['caleb:afraid', 'It is not here for you. Stand behind me. No. Stand NEXT to me. It needs to see that you are.', { if: has('caleb') }],
      ['weird', 'IT IS ONLY AN USHER. IT WAS TOLD TO BRING ONE. IT WAS NOT TOLD WHAT TO DO IF THE ONE HAD FRIENDS.', { if: has('caleb') }],
      ['smarts', 'It has the wrong party. Nobody here is called that. Hold on to that for as long as it lasts.', { if: lacks('caleb') }],
      ['guts', 'It is between you and the stairs down. That is all you need to know about it.']] },
};

// ---------------------------------------------------------------- the end of the second tape
export const outro2 = {
  cleared: (S, a) => [
    N('The curtains close. The uniform folds itself, sleeves first, the way they taught it. On top of the pile, a ticket stub.'),
    N('ADMIT ONE · CALEBELAC · HEIR · ROW ∞<br>The date on it is tonight. The date on it has always been tonight.'),
    ['caleb:sad', 'That is my name. The long one. I was sent to tell it when you were ready to be eaten, and I would not, and so it has come to fetch me and it has brought the whole school along so that I would have something to carry.', { if: has('caleb') }],
    ['caleb', 'I am sorry. I liked it here. I did not expect to.', { if: has('caleb') }],
    ['smarts', 'CALEBELAC. Say it slowly. Now say Caleb Elac. Now think about who did not fall down when the room went over.', { if: lacks('caleb') }],
    ['guts', 'You are going to have to walk back into that room and look at him.', { if: lacks('caleb') }],
    ...(a && !a.cards ? [
      N('Far off, something that has been standing still for two nights takes one step. The floor feels it arrive. The door behind the curtain swings open.'),
      N('A vending machine. Another staircase. On the bottom step, a tape labelled ASOMOSA.'),
    ] : [
      N(S.flags.water ? 'You carry the water back along the lockers. Sixty metres. It takes a long time.' : 'You go back along the lockers without the water. Somebody will have to come out again for it.'),
      N('Detention Hall. Eleven people. One of them was never one of them, and has just been called for by name.'),
      S.flags.gym ? ['charity:sad', 'Did you find the box. Did it... who was it.'] : ['charity', 'Well?'],
      S.flags.gym ? N('Mirlande Saint is holding a tiara behind her back with both hands, like a present she has not decided to give.') : N('Nobody answers her.'),
      N('Far off, where the lightning lives, something that has been standing still for two nights takes one step. The floor of the school feels it arrive.'),
      N('<b>END OF TAPE · NIGHT TWO</b><br><small>The next tape is labelled ASOMOSA. Nobody in the room wrote that.</small>'),
    ]),
  ],
};
