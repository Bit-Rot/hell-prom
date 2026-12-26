// What is only in a room while the light is off (Chris Mechanic Experiment 1).
//
// A shade is one or more models that stand in a room in the dark and are not there in the light.
//   see(a)    the first time the party is in the dark with it
//   look(a)   walked up to, in the dark (its marker)
//   light(a)  the light comes on while the party is standing in the room. Most of them go. Some of them were
//             only ever waiting for the light, and those are a fight; leave the switch alone and the fight never happens.
// Each of the six has somebody the building can do: the ones that fight are `foes` below, and the student they
// mean too much to (`haunts`) sometimes cannot act (a move marked `freeze`).

const m = (name, dmg = 0, extra = {}) => ({ name, dmg, ...extra });
const N = (text) => ['', text];
const id = (who) => who.split(':')[0];
// The first n of these lines whose speaker came along.
const said = async (a, lines, n = 1) => { for (const [who, text] of lines.filter(([w]) => a.here(id(w))).slice(0, n)) await a.show(who, text); };
const voice = async (a, v, text) => { if (a.voice(v)) await a.show(v, text); };
const six = ['sofia', 'mirlande', 'hunter', 'shaun', 'nidal', 'caleb'];
const all = async (a, lines) => { for (const [who, text] of lines) if (!six.includes(id(who)) || a.here(id(who))) await a.show(who, text); };

export const foes = {
  dad: { name: 'Dad, Approximately', art: 'shade-dad', kind: 'memory', hp: 16, haunts: 'hunter',
    blurb: 'A recliner that remembers a man. It has his weight, his arm over the side, and his way of getting up. The rest it got from a description given by a child.',
    frozen: 'Hunter is ten years old for one turn', frozenTip: 'He knows this one. He has known it since he was small enough to fit behind the couch. He cannot act a card this turn.',
    moves: [m('Gets up', 0, { guard: 3 }), m('Raises its voice', 3, { freeze: true }), m('Knows where Cody is (SANITY 4)', 3, { mind: 1 }), m('Takes off its watch', 6, { tell: 'swing' })] },
  floor: { name: 'What Was On The Floor', art: 'shade-floor', kind: 'memory', hp: 17,
    blurb: 'A prom dress and what is inside it, put together from memory by something that has only ever seen people from above.',
    moves: [m('Gets up again', 0, { guard: 4 }), m('Reaches the long way round', 5), m('Shows you its face (SANITY 4)', 3, { mind: 1 }), m('Lies down where you are standing', 7, { tell: 'swing' })] },
  coach: { name: 'Coach, As Remembered', art: 'shade-coach', kind: 'memory', hp: 18, haunts: 'shaun',
    blurb: 'A windbreaker with a great many trophies in it, stood one on another until they were tall enough to be disappointed.',
    frozen: 'Shaun is running it again. Nobody asked him to', frozenTip: 'The whistle went. He was moving before he had decided to. He cannot act a card this turn.',
    moves: [m('Writes it down', 0, { guard: 4 }), m('Again', 4, { freeze: true }), m('Not angry. Disappointed. (SANITY 4)', 3, { mind: 1 }), m('Blows the whistle', 6, { tell: 'swing' })] },
  mother: { name: 'The Conversation', art: 'shade-mother', kind: 'memory', hp: 17, haunts: 'nidal',
    blurb: 'A kitchen table, laid for a talk that has been put off since March. She is part of the table. Where her face goes there is a smooth place, like a question nobody has asked yet.',
    frozen: 'Nidal is waiting to be spoken to', frozenTip: 'It is after exams. They have rehearsed this four hundred times and never once got to go first. They cannot act a card this turn.',
    moves: [m('Pours', 0, { guard: 4 }), m('After exams', 3, { freeze: true }), m('Changes the subject', 4, { snag: 1 }), m('We will discuss it (SANITY 4)', 3, { mind: 1 }), m('Sets a place for you', 6, { tell: 'swing' })] },
  uncle: { name: 'Aleksei Is Travelling', art: 'shade-uncle', kind: 'memory', hp: 20, haunts: 'sofia',
    blurb: 'A good overcoat with nobody in it, in the particular way that there is nobody in a chair at Easter. Something in the sleeves is still doing the coin trick.',
    frozen: 'Sofia does not ask. She was very well brought up', frozenTip: 'In her house you do not ask where people went. It is the first thing she was ever taught. She cannot act a card this turn.',
    moves: [m('The coin trick', 4), m('Nobody asks', 3, { freeze: true }), m('Passes the potatoes', 0, { guard: 5 }), m('An empty chair (SANITY 4)', 4, { mind: 1 }), m('Will be with you shortly', 8, { tell: 'swing' })] },
};
foes.floor3 = { ...foes.floor, hp: 21 };
// What each of them is, for the two frames after a hard hit when everything is fine.
export const benign = { 'shade-dad': 'A MAN ASLEEP IN A CHAIR', 'shade-floor': 'SOMEBODY HAVING A LIE DOWN', 'shade-coach': 'A COACH WITH A CLIPBOARD', 'shade-mother': 'A WOMAN HAVING TEA', 'shade-uncle': 'A MAN WAITING FOR HIS APPOINTMENT' };

// A fight the light started. Winning it in front of the one it was for leaves them something.
async function reveal(a, foe, { won, lost, card }) {
  const r = await a.fight(foe);
  if (r.won) {
    await all(a, won);
    if (card && a.here(foes[foe].haunts)) { a.keepsake(card); a.mind(1, 'having looked at it'); }
    else await a.spark('What the light showed you.');
  } else {
    await all(a, lost ?? [N('It lets you go. It has made its point, and it is not there by the time you reach the door.')]);
    a.mind(-1, foes[foe].name);
  }
}

const body = (at, turn = 0.9) => [{ model: 'shade-body', height: 0.36, at, turn, looks: false }];
const dog = (at) => [{ model: 'shade-dog', height: 1.05, at, looks: true }];

export const shades = {
  1: [
    // ------------------------------------------------------------ night one: Sofia, Mirlande, Hunter
    { key: 'n1-body', room: 'hall', label: 'Somebody on the floor', models: body([0.3, 0.3], 2.2),
      async see(a) {
        await a.show('', 'There is somebody lying on the floor, halfway down, face to the lockers.');
        await said(a, [['sofia:afraid', "That's a person. That is a person, on the floor."]]);
        await said(a, [['hunter', "Hey. HEY. You okay?"]]);
        await a.show('', 'Whoever it is does not say.');
      },
      async look(a) {
        await a.show('', "You get close enough to see the dress. Pale blue, the kind with the little jacket. One shoe. You do not recognise the dress. You recognise the hair, and you are trying not to.");
        await said(a, [['mirlande:afraid', "Count us. No, count us. Three. Three of us standing up. So that is not..."]]);
        await a.show('', "It has the back of Mirlande's head. The same clip, on the same side. You all agree, without discussing it, that nobody is going to turn her over.");
        await a.sanity(4, 'the back of her head');
      },
      async light(a) {
        await a.show('', 'The strip light stutters, and catches.');
        await a.show('', 'Linoleum. A row of lockers. A long dull patch in the floor polish, about the length of a person, where something has been lying for some time.');
        await all(a, [['sofia:afraid', "She was RIGHT there. Mirlande, she was... you were..."], ['mirlande', "I'm here. I'm standing here. Look at me. I'm writing it down: 'body, hallway, withdrawn.'"], ['hunter', "Okay. So the dark makes things up. Or the light takes things away. I don't love either one."]]);
        await voice(a, 'smarts', 'One shoe is still there. It is your size. It is not yours. You checked, which you are not proud of.');
        await a.sanity(4, 'the shoe', { quick: true });
      } },
    { key: 'n1-dog', room: 'nurse', label: 'A dog', models: dog([-0.1, 0.5]), again: 'He has had his fuss, and he knows it. He leans on your leg and watches the door with you.',
      async see(a) {
        await a.show('', 'There is a dog in here. It is sitting by the second cot, the way a dog sits when it has been told to wait and intends to be found having waited.');
        await all(a, [['hunter:sad', "...That's Biscuit. That's Mrs. Alvarez's dog. What are you doing here, man?"], ['sofia', 'Hunter. How would a dog be here.'], ['hunter', "I don't know. He's a good dog. He goes where he wants."]]);
      },
      async look(a) {
        const n = await a.ask('', 'The dog looks at you the way dogs do: as if you have finally arrived and now everything can start.', [{ label: 'Pet the dog.' }, { label: 'Do not pet the dog.' }]);
        if (n === 0) {
          await a.show('', 'His ears are warm. He leans his whole weight on your leg, which is how you know a dog means it. For as long as it takes, nothing in this building is wrong.');
          a.soothe(1, 'a good dog');
          await said(a, [['hunter', "Cody walks him Saturdays. Two dollars. He'd do it for free. Don't tell her that."]]);
          a.S.flags.petted1 = true;
        } else { await voice(a, 'charm', 'You are right not to. You both know why. Being right does not make you feel any better about it, and the dog is being very decent about the whole thing.'); return false; }
      },
      async light(a) {
        if (a.S.flags.petted1) {
          await a.show('', 'The light comes on. No dog. There is a warm patch on your leg where no dog leaned, and it takes a full minute to go.');
          await all(a, [['hunter:sad', "...Yeah. No. I know. Mrs. Alvarez's is four miles and a whole other world from here."], ['sofia:sad', "I'm sorry. I shouldn't have turned it on."]]);
        } else {
          await a.show('', 'The light comes on, and there is no dog. There is a tail, wagging, for about a second longer than there is a dog. Then there is not that either.');
          await said(a, [['mirlande:afraid', "I am not minuting that."], ['hunter:sad', 'He was a good dog.']]);
        }
        await a.sanity(4, 'where the dog was', { quick: true });
      } },
    { key: 'n1-dad', room: 'science', label: 'A man in a chair', fights: true, models: [{ model: 'shade-dad', height: 1.25, at: [-0.1, 0.5], turn: 0.8, looks: false }],
      async see(a) {
        await a.show('', 'Somebody has put an armchair in the science lab. A recliner, brown, facing the fume cupboard as if it were a television. There is a man in it.');
        await all(a, [['hunter:afraid', "That's his chair. That's the chair from the front room. Don't... nobody wake him up."]]);
        await voice(a, 'guts', 'He has gone very quiet and very small, in the particular way of somebody who learned to do both at once, and early.');
      },
      async look(a) {
        await a.show('', 'You stand where he cannot see you from the chair. Hunter knows where that is without looking.');
        await all(a, [['hunter', "He's out. When he breathes like that he's out till morning. We go round. You keep to the wall and you don't touch the lamp. I've done it a thousand times."], ['mirlande', 'Hunter. Your father is not in the science lab.'], ['hunter:angry', "I KNOW that. I know that. ...So leave the light off, and he never has to be."]]);
      },
      async light(a) {
        await a.show('', 'The light comes on.');
        await a.show('', 'It is the chair. It was always mostly the chair. The man is what the chair remembers having in it: the weight in the right places, the arm over the side, far too many forearms, and a moustache doing its best in the middle of a face that was never issued the rest.');
        await all(a, [['hunter:afraid', "That's not... he's not that BIG. He was never that big."]]);
        await a.show('', 'It gets up the way he gets up. That part it has exactly right.');
        await reveal(a, 'dad', {
          won: [N('It sits back down, a piece at a time, and is a chair. Then it is a gap between two lab benches where a chair would not fit.'), ['hunter:sad', "He's just a guy. I keep forgetting that. He's just some guy in a chair, and the chair isn't even his. It's rent-to-own."]],
          card: { name: 'Just Some Guy', who: 'any', fx: { guard: 4, weaken: 2 }, cost: 1, art: 'cast:hunter-sad', title: 'WHAT HUNTER SAW IN THE LIGHT', say: 'It took something made of upholstery, and nine feet of it, to show Hunter the actual size of the man. About five foot nine. He had been carrying the other one around for years.' },
        });
      } },
  ],
  2: [
    // ------------------------------------------------------------ night two: any three
    { key: 'n2-body', room: 'hall', label: 'Somebody on the floor', fights: true, models: body([-0.1, 0.5], 2.2),
      async see(a) {
        await a.show('', 'There is somebody on the floor again. The same dress. The other shoe, this time.');
        await said(a, [['mirlande', "No. We did this. It goes away when you put the light on. That is the rule."], ['hunter', "Light. It goes when you hit the light. We know this one."], ['sofia', "Okay. Okay. We know this one. You turn the light on and it's a floor."], ['nidal', 'I was told about this. A sample of one, though.'], ['shaun:afraid', "Somebody's down. Why is nobody moving? Somebody's DOWN."], ['caleb', 'That one is not sleeping. I do not think it is doing anything at all.']], 2);
      },
      async look(a) {
        await a.show('', 'Closer, it is breathing. Not the way a person breathes: in sets, like something practising. It has turned its head to watch you come, and it did not have to move the hair to do it.');
        await a.sanity(4, 'what it did with its head');
      },
      async light(a) {
        await a.show('', 'The light comes on.');
        await a.show('', 'It does not go.');
        await a.show('', 'It gets up. It has clearly been told how a person gets up by somebody describing it over the telephone. Knees first. Then the other knees.');
        await said(a, [['sofia:afraid', "That's not the rule! That is NOT the rule!"], ['mirlande:afraid', 'It was withdrawn. I wrote down that it was withdrawn.'], ['hunter', 'New rule. Move.'], ['nidal:afraid', 'A sample of two.'], ['shaun:afraid', '...Not down. Okay. Not down.'], ['caleb', 'It has decided to try being awake.']], 2);
        await reveal(a, 'floor', { won: [N('It folds back down into the shape it was found in. When you look away and look back, it has the decency this time to be gone.')] });
      } },
    { key: 'n2-coach', room: 'courtyard', label: 'A man with a clipboard', fights: true, when: (S) => S.party.includes('shaun'), models: [{ model: 'shade-coach', height: 2.15, at: [-0.1, 0.5], turn: 0.8, looks: false }],
      async see(a) {
        await a.show('', 'There is a man standing on the fifty-yard line with a clipboard. He does not look up.');
        await a.show('shaun', "Coach? ...Coach! It's Davis!");
        await a.show('', 'He writes something down.');
        await said(a, [['hunter', "Your coach is at his sister's in Ohio. You told everybody. Twice."], ['mirlande', 'He was not on the list of chaperones. I made the list.'], ['sofia', "Shaun. He isn't turning round."], ['nidal', 'He has not turned a page. He has been writing on the same line the whole time.'], ['caleb', 'He is very interested in you. Only in you.']]);
      },
      async look(a) {
        await a.show('shaun', "He's timing something. He does that. You don't talk to him while he's timing. You just run it again.");
        await a.show('', 'Shaun has started, very slightly, to jog on the spot.');
        await voice(a, 'guts', 'The stopwatch is running. It has been running since he was nine years old. Nobody has ever told him what the time was.');
      },
      async light(a) {
        await a.show('', 'The floodlights come up, one bank at a time.');
        await a.show('', 'It is a windbreaker with a great many trophies in it. Somebody has stood them one on another until they were tall enough to be disappointed. Where a mouth goes there is a whistle, and it has just been blown.');
        await a.show('shaun:afraid', "Those are mine. He's got all of them. That's every one I ever...");
        await reveal(a, 'coach', {
          won: [N('The trophies come down in a heap, and the heap is very much smaller than the man was.'), ['shaun:sad', "I counted, while we were... there's thirty-one. I remember winning maybe four of them. The rest I just remember him writing it down."]],
          card: { name: 'Not Timed', who: 'any', fx: { gain: 3 }, cost: 0, res: true, art: 'cast:shaun-sad', title: 'WHAT SHAUN SAW IN THE LIGHT', say: 'For the first time since he was nine, Shaun did something as hard as he could and nobody wrote it down. That turns out to be where all his breath had been going.' },
        });
      } },
    { key: 'n2-mother', room: 'council', label: 'Somebody at the table', fights: true, when: (S) => S.party.includes('nidal'), models: [{ model: 'shade-mother', height: 1.4, at: [0.3, 0.3], turn: 0.8, looks: false }],
      async see(a) {
        await a.show('', 'Somebody is sitting at the ticket table with two cups of tea. One of them is in front of the empty chair.');
        await a.show('nidal:afraid', '...Mama?');
        await a.show('', 'She does not turn round. She moves the second cup an inch, to where a person sitting down would reach it.');
      },
      async look(a) {
        await a.show('nidal', "She said after exams. It's after exams. So she's keeping the appointment, that's all that is. She is very punctual.");
        await voice(a, 'smarts', 'Nidal has rehearsed this conversation four hundred times. In none of the rehearsals did she say anything either.');
        await said(a, [['mirlande', "You don't have to sit down. Not here. Not with that."], ['shaun', "Hamdan. Hey. You don't owe that thing a chair."], ['sofia', "Nidal, don't. That isn't how she'd want to do it."], ['hunter', "Don't sit. Whatever it is, you don't sit down for it."], ['caleb', 'The tea is not hot. It has never been hot.']]);
      },
      async light(a) {
        await a.show('', 'The light comes on over the table.');
        await a.show('', 'It is the table. She is growing out of the middle of it, cardigan and all, and where her face goes there is a smooth place, like a question nobody has asked yet. She has a great many hands and a cup of tea in each of them. They are all for later.');
        await a.show('nidal:afraid', "She hasn't got a... she isn't even looking at...");
        await reveal(a, 'mother', {
          won: [N('The cups go over one at a time. Then it is a folding table with a cash box on it, and a roll of tickets.'), ['nidal:sad', "That wasn't her. She'd have had a face. She'd have had a LOT of face. I'd have got the eyebrows."], ['nidal', "I'm going to have the real one. I've decided how it goes. It goes badly for about an hour, and then she makes too much food."]],
          card: { name: 'Badly, For About An Hour', who: 'any', fx: { calm: 2, guard: 3 }, cost: 1, art: 'cast:nidal-sad', title: 'WHAT NIDAL SAW IN THE LIGHT', say: 'The thing at the table had no face because Nidal has never let themself picture hers while it happens. They can picture it now. It is cross, and then it is not.' },
        });
      } },
    { key: 'n2-us', room: 'pool', label: 'Three people', models: (S) => S.party.map((p, i) => ({ model: p, height: 2.04, at: [-0.35 + i * 0.35, -0.72], turn: 0, looks: true })),
      async see(a) {
        await a.show('', 'There are three people standing on the far side of the pool.');
        await a.show('', 'They are standing how you stand.');
        await said(a, [['mirlande:afraid', "One, two, three. ...One, two, three. That's six. That is too many of us."], ['sofia:afraid', "That's my jacket."], ['hunter', 'Nobody wave.'], ['nidal', "It's a reflection. In the water. ...Reflections are IN the water. Those are standing next to it."], ['shaun:afraid', "They've got our... that's ME."], ['caleb:sad', 'Oh. It is practising you. I am sorry. That is a little bit my fault.']], 2);
      },
      async look(a) {
        await a.show('', 'You raise a hand. The one that is you raises a hand, late, the way you would if you were copying somebody and did not want it noticed.');
        await a.show('', 'Then it raises the other hand too. You did not.');
        await a.sanity(4, 'the other hand');
      },
      async light(a) {
        await a.show('', 'The light comes on. Tile, a diving board, the water lying perfectly flat. On the far side, three sets of wet footprints, standing how you stand. They do not lead anywhere. They do not even lead there.');
        await said(a, [['sofia:afraid', 'Did they go? Or did they just stop being over there?'], ['hunter', 'I liked it better when I could see them.'], ['mirlande', 'Three. We are three. I am going to keep saying it.'], ['nidal:afraid', 'The footprints are the right sizes. I checked mine. I wish I had not.'], ['shaun', "Mine was standing better than me. That's what's bugging me. It had better posture."], ['caleb:sad', 'They will be better at it next time.']], 2);
        await a.sanity(4, 'three sets of footprints', { quick: true });
      } },
    { key: 'n2-girl', room: 'nurse', label: 'A kid', models: [{ model: 'shade-girl', height: 0.9, at: [-0.1, 0.5], turn: 0.8, looks: false }],
      async see(a) {
        await a.show('', 'There is a kid sitting on the floor by the ice machine, making something out of thread.');
        if (a.here('mirlande')) { await a.show('mirlande:sad', '...Charity?'); await a.show('', "She is about nine. She has Charity Brookman's chin, from before Charity Brookman knew what to do with it."); }
        else await a.show('', "She is about nine, and she has somebody's chin. You have seen that chin every day for four years, on a taller girl, pointed at you.");
      },
      async look(a) {
        if (a.here('mirlande')) {
          await a.show('', 'She holds up the bracelet without looking up. Two colours, not finished. She holds it the way you hold something out to a person who is definitely going to take it.');
          const n = await a.ask('mirlande', "We made those. One each. She was going to tie mine off when she got back from her mom's wedding.", [{ label: 'Take it.' }, { label: 'Leave it with her.' }]);
          if (n === 0) {
            await a.show('', 'It weighs what thread weighs. Mirlande puts it on. It does not go round any more, so she holds it shut.');
            a.S.flags.bracelet = true;
            a.keepsake({ name: 'Unfinished Bracelet', who: 'any', fx: { guard: 3, calm: 1 }, cost: 1, art: 'cast:mirlande-sad', title: 'WHAT SHE WAS HOLDING OUT', say: 'Two colours, no knot. Mirlande was nine and it was going to be finished on Monday. It turns out to be surprisingly hard to break.' });
          } else {
            await a.show('mirlande:sad', "She should keep it. She's going to need it. She has a really bad couple of years coming.");
            a.mind(1, 'leaving it with her');
          }
        } else {
          await a.show('', 'She holds up a bracelet, two colours, not finished, to nobody in particular. "Is Mirlande coming?" she says. A little later she says it again, in exactly the same way.');
          await a.sanity(4, 'being asked that twice');
        }
      },
      async light(a) {
        await a.show('', 'The light comes on. An ice machine, a bench, a roll of athletic tape.');
        if (a.S.flags.bracelet) { await a.show('', 'The bracelet is still in her hand.'); await a.show('mirlande', "...I'm keeping this. It's evidence. Of something."); return; }
        await a.show('', 'On the floor where she sat there are two ends of thread, cut clean.');
        await said(a, [['mirlande:sad', "I'm not going to tell her. ...I might tell her."], ['sofia:sad', 'That was Charity. That was a tiny Charity. Why is that the worst one so far?'], ['hunter', 'Kids. It does kids. Great.'], ['nidal:sad', 'She was waiting for somebody. I do not think the somebody came.'], ['shaun:sad', 'She looked nice. Charity. When did that stop?'], ['caleb:sad', 'It keeps the ones that were sad. I do not know why it thinks those are the best ones.']]);
        await a.sanity(4, 'two ends of thread', { quick: true });
      } },
  ],
  3: [
    // ------------------------------------------------------------ night three: any three
    { key: 'n3-uncle', room: 'council', label: 'A man waiting', fights: true, when: (S) => S.party.includes('sofia'), models: [{ model: 'shade-uncle', height: 1.6, at: [0.3, 0.3], turn: 0.8, looks: false }],
      async see(a) {
        await a.show('', "There is a man waiting on the bench outside the Vice Principal's door, with his hat on his knees.");
        await a.show('sofia:afraid', 'Dyadya Lyosha?');
        await a.show('', 'He has a good coat on. He sits like a man who has been told that somebody will be with him shortly, and who believed it.');
      },
      async look(a) {
        await a.show('sofia', "He's my uncle. He was my favourite. He did a thing with a coin. Then one Easter there was a chair with nobody in it, and my father said 'Aleksei is travelling', and my mother passed the potatoes.");
        await a.show('sofia:sad', "Nobody asked. I was eleven and even I knew you don't ask. ...He looks fine. He looks like he's just waiting.");
        await voice(a, 'charm', 'She wants very badly to go and sit next to him. She also knows exactly what her family does to people who sit next to him.');
      },
      async light(a) {
        await a.show('', 'The light comes on.');
        await a.show('', 'It is the coat. It is standing up now, and there is nobody in it, in the particular way that there is nobody in a chair at Easter. The hat stays where a head would put it. The gloves hang. Something in the sleeves is still doing the coin trick.');
        await a.show('sofia:afraid', "Don't. Don't ask it anything. We don't ask.");
        await reveal(a, 'uncle', {
          won: [N('The coat goes down like a coat. A coin rolls out of one sleeve, goes round twice, and lies flat.'), ['sofia:sad', "I'm going to ask. When we're home. At dinner, with everybody there and the good plates out. 'Where is Uncle Lyosha.' Out loud."], ['sofia', "They'll be so scared. Good."]],
          card: { name: 'Asked Out Loud', who: 'any', fx: { expose: 3, hit: 2 }, cost: 1, art: 'cast:sofia-angry', title: 'WHAT SOFIA SAW IN THE LIGHT', say: 'The one rule in her house is that you do not say the name of the empty chair. She has said it now, once, to a coat. The next time will be easier, and louder.' },
        });
      } },
    { key: 'n3-body', room: 'hall', label: 'Somebody on the floor', fights: true, models: body([0.3, 0.3], 2.2),
      async see(a) {
        await a.show('', 'Somebody on the floor. Of course there is.');
        await said(a, [['hunter', 'Fifty-fifty.'], ['mirlande', 'I have stopped having a rule about these.'], ['sofia', "I hate that I'm used to it."], ['nidal', 'One of each, so far. I refuse to call that a pattern.'], ['shaun', "So we just leave them now? That's where we are?"], ['caleb', 'It would like you to choose. I do not know which one it would like.']], 2);
      },
      async look(a) {
        await a.show('', 'The same dress. Both shoes, this time, and they are on the wrong feet. You stand over it for a while. It lets you.');
        await a.sanity(4, 'both shoes');
      },
      async light(a) {
        await a.show('', 'The light comes on.');
        if (Math.random() < 0.5) {
          await a.show('', 'It is a floor. You stand there, all three of you, braced for nothing at all.');
          await said(a, [['sofia', "That's worse. Why is that worse?"], ['hunter', "Don't relax. That's what it's for."], ['mirlande', "Withdrawn. Again. I'm going to need a second column."], ['nidal', 'Two to one. Still not a pattern.'], ['shaun', 'I was ready. I was actually ready that time.'], ['caleb', 'It chose. I think it was being kind. It is not very good at it.']]);
          a.luck(1);
          return;
        }
        await a.show('', 'It does not go. It gets up the way it got up before, and it has been practising.');
        await reveal(a, 'floor3', { won: [N('Down it goes. This time you wait, and watch it not be there, until you are sure.')] });
      } },
    { key: 'n3-dog', room: 'utility', label: 'A dog', models: dog([0.3, 0.3]), again: 'It has put its chin on its paws. It is content to have been noticed once.',
      async see(a) {
        await a.show('', 'There is a dog tied to the rail in Lost Property. It has been there long enough to lie down about it.');
        await said(a, [['hunter:sad', 'Biscuit. ...No. Not Biscuit. Same idea, though.'], ['sofia', 'Oh, buddy. Who leaves a dog?'], ['caleb', 'I have read about these. May I?'], ['nidal', 'There is a ticket on its collar. It has a number.'], ['shaun', 'Hey, boy. Hey.'], ['mirlande', 'It is the only thing in this room with a label that I believe.']], 2);
      },
      async look(a) {
        const n = await a.ask('', 'The dog gets up when you come over. Its whole back end is involved in being pleased about it.', [{ label: 'Pet the dog.' }, { label: 'Read the ticket on its collar.' }]);
        if (n === 0) {
          await a.show('', 'Warm ears. The lean. For as long as it takes, the building is a building.');
          a.soothe(1, 'a good dog');
          a.S.flags.petted3 = true;
          await said(a, [['caleb:sad', 'It likes me. It does not know one thing about me and it has decided. Is that what they are for?'], ['hunter', "Yeah. That's what they're for."], ['sofia:sad', "I'm not turning the light on in here. Nobody turn the light on in here."]], 2);
        } else {
          await a.show('', 'The ticket says: DOG (1), BROWN. HANDED IN MAY 1993. NOT CLAIMED.');
          await voice(a, 'smarts', 'May 1993 is when AV Cart 3 was signed out. Somebody walked into this school with a dog and walked out of it with a camcorder.');
          a.luck(1);
          await a.sanity(4, 'eleven years on a rail');
        }
      },
      async light(a) {
        await a.show('', 'The light comes on. A rail, a leash, a collar done up round nothing. The ticket is still on it.');
        await a.show('', 'The leash is pulled tight, the way a leash goes when a dog is leaning toward somebody it likes.');
        await said(a, [['caleb:sad', 'It is still here. You have only stopped being able to see it. I would have left the light off, if it were me.'], ['hunter:sad', 'Sit. Stay. ...Good boy.'], ['sofia:sad', "I said don't. I said."], ['nidal:sad', 'Not claimed. Eleven years.'], ['shaun:sad', "Somebody's coming back for you, buddy. Somebody's got to be."], ['mirlande:sad', 'I am putting it on the list. Of people. To get home.']], 2);
        if (!a.S.flags.petted3) await a.sanity(4, 'the leash, pulled tight', { quick: true });
      } },
  ],
};
