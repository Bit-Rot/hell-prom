// Later nights. Two rooms in the school are kept for people who remember
// you: somebody you got on with comes back to say more than they did the
// first time, and somebody you fell out with comes looking for you.
//
// reunions[id] = { hail: [mood, line], round }. The round is one more
// exchange, about somebody else in the building, that they only bring up
// for a person who came back. Replies are warm (+2), neutral (0), cold (-2).
//
// rivals[id] = { kind, hail, mend, flat, bad, win, lose, also }.
//   kind: 'crush' is sore because they liked you, and makes peace if you
//         beat them fairly; 'grudge' really does not like you, and only an
//         apology that lands will end it.
//   mend / flat / bad: { say, reply: [mood, line] }. `mend` is only on
//         offer some nights. `flat` and `bad` both end in dice; `bad` makes
//         them hit harder.
//   also: [{ id, when: 'liked' | 'fought', line }], a line added to the hail
//         when it is true of somebody else they know.
//   trick: one move of their own, added when they fight you as a rival or
//         after being turned down at the dance. It lingers, locks a die,
//         takes rerolls, hides their plans or winds up something large.
//   barks: what they say while fighting: { start, trick, hitBig, took }.
// after[id] = { cool, sour }: how they open the next conversation when the
// last one ended flat, or ended in a fight that has since been patched up.
const R = (prompt, mood, ...options) => ({ prompt, mood, options });
const m = (name, dmg = 0, extra = {}) => ({ name, dmg, trick: true, ...extra });
const O = (say, d, mood, reply) => ({ say, d, mood, reply });

export const reunions = {
  dru: {
    hail: ['happy', 'You came back to the desk on purpose. People come back to this building by accident, and in pieces. Stacey has fixed her hair. I have not seen Stacey fix her hair since the Clinton administration.'],
    round: R('Since you’re staying. Posey Lint once brought me a mirror out of lost property. Wrapped in gauze, so I couldn’t catch myself in it by accident. It’s the kindest thing anybody has done in this building, and I’ve never thanked her, because I’d have to look at her to do it.', 'sulk',
      O('Write it down. She reads everything that comes through that hatch.', 2, 'happy', 'A note. Through the hatch. Brenda, the good paper. …You’re dangerous, you know that? You make things sound doable.'),
      O('What happened to the mirror?', 0, 'neutral', 'Top drawer. Face down. Thirty years.'),
      O('You could just wear sunglasses.', -2, 'angry', 'Thirty years, and nobody thought of sunglasses. Stacey, bite them. Lightly.')),
  },
  vesper: {
    hail: ['neutral', 'You came back. I had finished mourning you. I had moved on to the retrospective.'],
    round: R('I’ll tell you something unprintable. Atlas Lumen is the only reader I have who reaches the last page. He returns every issue with one line underlined. It is never the line I would choose. I have begun writing toward his underlines. Do not tell him I have a reader. It would ruin the despair.', 'neutral',
      O('Dedicate the next issue to him. Small type. He’ll find it.', 2, 'happy', 'Small type. Back page. “For the one who finishes.” That is unbearable. I shall set it tonight.'),
      O('Which line did he underline last?', 0, 'neutral', '“The punch was fine.” Out of forty pages. I have thought about nothing else.'),
      O('So you do it for the attention.', -2, 'angry', 'I do it for posterity. You are not in it.')),
  },
  posey: {
    hail: ['happy', '…two knocks. And then you waited. You remembered the waiting part.'],
    round: R('Um. Rina brings me the prom dresses. The eleven from the pool. They don’t dry in here. She says “log them” and goes. Last week she stayed. She asked if anything in here had ever been hers. I looked. There’s a child’s armband, from before. I haven’t told her. I don’t know if you’re supposed to give somebody back a thing that small.', 'sulk',
      O('Give it back. She pulls everybody else out. Somebody should hand her something.', 2, 'happy', '…I’ll leave it on her chair. With a tag. “Found.” She’ll whistle at it. I think that’s what it sounds like when she cries.'),
      O('What happens to the dresses?', 0, 'neutral', 'I hang them up. They drip. It’s sort of company.'),
      O('It’s only lost property, Posey.', -2, 'sulk', '…nothing in here is only anything. That’s the whole room.')),
  },
  bo: {
    hail: ['happy', 'YOU CAME BACK! I mean. Hey. I’m being normal. I ran four laps when I smelled you at the doors so I’d be normal by now. It didn’t work.'],
    round: R('Okay, real thing. Cal Fathom and me have been Best Looking and Most Athletic since ’96, and everybody thinks we’re rivals. We’re not! We eat lunch behind the gym! He’s the only other guy who knows what it’s like when people decide what you are before you’ve said anything. He’s “the pretty one.” I’m “the dog.” We sit there and nobody’s anything.', 'neutral',
      O('That sounds like the best table in the school. Does he know it matters to you?', 2, 'happy', 'I’ve never SAID. We don’t say stuff! We eat! …I’m gonna say stuff. Tuesday. I’ll bring the good jerky.'),
      O('What do you two eat?', 0, 'neutral', 'He has kelp. I have, uh, everything else.'),
      O('So which of you is actually better looking?', -2, 'sulk', '…See, that’s the exact thing we go behind the gym to get away from.')),
  },
  chet: {
    hail: ['happy', 'Duuude. You came back. I told the tots you would. The tots didn’t believe me. The tots are, like, super cynical.'],
    round: R('So Iggy’s bake sale is right by my lunch line, and for thirty years he’s comped me a muffin, ’cause he thinks I can’t taste and he feels bad. Dude, I can totally taste. They’re amazing. But if I tell him, then it’s not charity, it’s just a guy giving a guy a muffin every day, and I think that’d freak him out. So I go “mm, texture.” Every day. “Mm. Texture.”', 'neutral',
      O('Tell him which one’s your favourite. That’s all he has ever wanted to hear from anybody.', 2, 'happy', '…Blueberry. It’s the blueberry. Whoa, I’ve never said that out loud. He’s gonna set the sprinklers off. Worth it.'),
      O('What can you taste, exactly?', 0, 'neutral', 'Sweet, salty, and regret. Regret’s kinda my favourite.'),
      O('So you’ve been scamming an imp for muffins.', -2, 'sulk', 'Bro. Not cool. It’s a whole delicate thing.')),
  },
  petra: {
    hail: ['happy', 'You returned. I predicted a thirty-one percent chance. I have a shelf for the times I’ve been wrong. It had one thing on it. Now it has two, and I like the second one more.'],
    round: R('A confidential finding. Tibby Marrow asks me to count her every Friday. Two hundred and six bones. She put herself back together alone in ’96 and has never been sure she did it right. I have said “two hundred and six” every week for thirty years. Last Friday I counted two hundred and seven. I said two hundred and six.', 'sulk',
      O('Find out whose the extra one is first. Then tell her, with the answer.', 2, 'happy', 'Investigate, then disclose, with a finding. That is better than what I had, which was “never.” I’ll need the library. I’ll need Atlas. Oh no.'),
      O('Where is the extra bone?', 0, 'neutral', 'Left hand. It’s small. It’s doing a very good job.'),
      O('Just tell her. It’s only a bone.', -2, 'angry', 'Nothing about a person who rebuilt herself is “only.” I’m disappointed. I’m writing that down.')),
  },
  sully: {
    hail: ['sulk', 'You came back. I had a song about you leaving. It was the best thing I’ve written. I’m furious. Stay anyway.'],
    round: R('Nobody knows this. Every show since ’96, Greer Mason has marked the whole band present. Wake has never had an audience. But the attendance sheet says we were there, every night, on time. I keep them. I’ve got a shoebox of proof that I showed up. It’s the only review I’ve had that wasn’t mean.', 'neutral',
      O('Put Greer on the guest list. Front row, reserved. They’d have to stand up to get there.', 2, 'happy', 'A reserved seat, for the one who hasn’t— oh, that’s a lyric. That’s a whole bridge. I’m stealing it, and I’m doing it anyway.'),
      O('What does a band sound like with nobody listening?', 0, 'neutral', 'Rehearsal. Forever. It’s tight, though.'),
      O('So your only fan is an attendance sheet.', -2, 'angry', '…And it has still given me more than you will tonight.')),
  },
  atlas: {
    hail: ['happy', '(very quietly) You came back. I left the lamp on at the desk. I said it was for the moths. I’m the moths.'],
    round: R('(quietly) Dez Rattle throws things. Everybody knows that. Nobody asks where they land. They land here. Every book that goes flying in this school comes down in my returns cart, spine up, not a mark on it. Thirty years. They have never once been in the library. I think it’s the only way they know how to bring something back.', 'neutral',
      O('Leave a library card on the cart. No note. They’ll know.', 2, 'happy', 'A card, in the cart, with no due date on it. …I’ll laminate it so it survives being thrown. Yes. Thank you.'),
      O('What’s the furthest one has come?', 0, 'neutral', 'Gym to here. An atlas. I took it personally, in a nice way.'),
      O('Or they have good aim and bad manners.', -2, 'sulk', '(the lamp dims a little) Maybe. I preferred my reading.')),
  },
  rina: {
    hail: ['happy', '*Whistle.* That wasn’t a violation. That’s the one for somebody coming back. I had to make it up. Nobody has needed it before.'],
    round: R('Chet Graves is in my pool every Thursday. He can’t drown. Technically he’s the safest swimmer I have. He lies on the bottom of the deep end for an hour, and I watch the clock the whole time anyway. Last week I asked him why. He said it’s the only quiet place in the building. Then he said, “and somebody’s watching.” I have been thinking about that for six days.', 'neutral',
      O('You made it safe for him to do nothing. That might be the best rescue you’ve done.', 2, 'happy', '…A rescue where nobody gets pulled out. I don’t have a form for that. I’m going to make a form for that.'),
      O('An hour? What does he do down there?', 0, 'neutral', 'Nothing. Thoroughly. I’ve timed it.'),
      O('So he’s wasting your time.', -2, 'angry', '*Whistle.* Nobody on my watch is a waste of it. Deck.')),
  },
  tibby: {
    hail: ['happy', 'Give me a Y! Give me an O-U-C-A-M-E-B-A-C-K! …Sorry. It doesn’t scan. I’ve been working on it since the doors opened.'],
    round: R('Okay. Secret. Sully’s band has never had a crowd, right? Except it has. Me. I’m under the bleachers every rehearsal. I don’t cheer. I just sit. It’s the one hour a week nobody needs me to be *up.* He sings the sad one, and I take my jaw off and put it in my lap and just… don’t smile.', 'sulk',
      O('Tell him he has a regular. He doesn’t need a cheer. He needs to know the seat’s taken.', 2, 'happy', 'A regular. Not a cheer captain. Just a person who comes. Oh, I’d have to go as *me.* …Okay. Okay! I can do scary things. I rebuilt my own spine.'),
      O('Which one is the sad one?', 0, 'neutral', 'All of them. But track four is the *sad* sad one.'),
      O('Smiling is sort of your whole thing, though.', -2, 'sulk', '(the smile clicks back on, perfectly) Sure is! Go team.')),
  },
  greer: {
    hail: ['happy', 'You’re on my sheet. I wrote you in last night, in ink, before you had arrived. It is the first prediction I have made since 1996. Tardy is beside himself.'],
    round: R('Vesper Kowalski brings me a death notice every Monday. Her own. For the record. I stamp it “received” and mark her present. She says that’s contradictory. I say it’s Monday. We have done it fifteen hundred times. Last week she didn’t come, and I found I had stamped the empty desk.', 'sulk',
      O('Take her the stamp next Monday. She’s the one who turns up. Turn up back.', 2, 'happy', 'I would have to stand. …I’ve had the stamp ready since Tuesday. I notice I’m telling you this as though it were your idea. Thank you for letting me.'),
      O('What do the notices say?', 0, 'neutral', 'They’re well written. The cause of death varies. Last month it was “ennui, protracted.”'),
      O('Sounds like two people wasting paper.', -2, 'sulk', 'Paper is how I know a thing happened. I’ll note that you were here. Briefly.')),
  },
  iggy: {
    hail: ['happy', 'You came back! I made a welcome-back batch! Then I made an in-case-you-didn’t batch, so I’d have something to be sad into! We have so many muffins!'],
    round: R('Posey Lint buys one thing from the bake sale every week. A gingerbread person. She never eats it. She takes it to the lost and found and puts it on a shelf with a tag. There are fifteen hundred of them. I asked her why, once, and she said “so they’re not on their own.” And I went back to the kitchen, and I cried, and the icing ran.', 'sulk',
      O('Bake one that looks like her. Put it on the shelf yourself.', 2, 'happy', 'One that— with the little bandages in icing! And then SHE wouldn’t be on her— (*tsss*) Oh no. Sprinklers. Every time. I’m so happy I’m ruining a rack of shortbread.'),
      O('Fifteen hundred? Do they keep?', 0, 'neutral', 'I use a LOT of ginger. They’re basically tiles.'),
      O('That’s a waste of gingerbread.', -2, 'angry', 'It’s the only gingerbread in this school doing any good, actually.')),
  },
  dez: {
    hail: ['happy', '(a locker door slams twice, in rhythm) That’s “hi.” That’s the long version. You came back, and I’ve got nothing to throw that says it right.'],
    round: R('Bo Tanaka runs laps in the hall at night. I keep time for him. On the lockers. He thinks it’s the building. He runs faster when I speed up and he doesn’t know why. I get to be good at something for a guy who’d be scared of me if he knew whose hands it was.', 'neutral',
      O('He isn’t scared of much. Count him in next time, and say it’s you.', 2, 'happy', 'Count him in. One, two, three, “it’s Dez.” …That’s four beats. That fits. I hate that that fits. I’m gonna do it.'),
      O('What’s his best lap?', 0, 'neutral', 'Fifty-one seconds, east hall. I gave him a fill for it. He howled.'),
      O('Or you could stop haunting him.', -2, 'sulk', '(every locker on the row opens a hand’s width, and closes) Yeah. Could.')),
  },
  cal: {
    hail: ['happy', 'Hey. You came back. I had a line ready for this. I had six. I’m not using any of them, which, for me, is the grand gesture.'],
    round: R('Dru Stheno has taken my yearbook photo thirty times. Best Looking, every year. She can’t look at me to take it. She does it off the reflection in the trophy case, backwards, in one shot. Thirty pictures of me, and the photographer is the one person in school who has never actually looked. I kind of love that about her, and I’ve got no idea what she thinks of me.', 'neutral',
      O('Ask her to be in one with you. Both of you facing the glass.', 2, 'happy', 'Both facing the— so nobody’s looking at anybody, and it’s still a picture of two people. That’s the smartest thing anyone has said to me, and I get told I’m smart a lot. Mostly by people who mean something else.'),
      O('Are they good photos?', 0, 'neutral', 'They’re perfect. That’s sort of the problem.'),
      O('Thirty Best Lookings. Poor you.', -2, 'sulk', 'Yeah. There it is. Thanks. I’d nearly forgotten what I’m for.')),
  },
};

export const rivals = {
  dru: {
    kind: 'crush',
    trick: [m('Stone stare', 2, { jam: 1, tell: 'jam' })],
    barks: { start: [['angry', 'Hold still. I want to remember you exactly like this: about to lose.']], trick: [['angry', '*Look at me.* There. One of your dice has gone very quiet. Stacey, stop laughing.']], hitBig: [['sulk', 'Ow. Brenda felt that. Brenda is keeping a list.']], took: [['happy', 'That’s the picture. Chin up, it’s your good side.']] },
    hail: ['angry', 'Oh, look who signed in. The snakes took a vote on you. It was unanimous, and Brenda abstains from *everything.* I had your photo up on the board. I took it down. I didn’t throw it away, which I’d like you to understand is worse.'],
    also: [{ id: 'vesper', when: 'liked', line: 'Vesper says you’re “charming.” From her that’s a diagnosis.' }],
    mend: { say: 'You kept the photo. I kept the one you took of me.', reply: ['sulk', '…You kept a photograph I took. Nobody keeps them. They’re always blinking. Fine. *Fine.* Stacey, stand down. You’re on probation, and I am the probation.'] },
    flat: { say: 'Can we skip to being fine?', reply: ['angry', 'Skip. To fine. No. We’re doing the middle part. Desk’s clear.'] },
    bad: { say: 'It’s a yearbook, Dru. Get over it.', reply: ['angry', 'Thirty years of yearbooks, and that’s the caption you’ve earned. Hold still. This is going to be a very unflattering angle.'] },
    win: ['sulk', 'Ow. Okay. You fight like somebody who’s sorry. That’s irritating. I’m still cross. I’m cross from closer up now. …Truce.'],
    lose: ['happy', 'There. That’s the picture. I’ll put it up where the nice one was. Go and see the nurse. Tell her I said hello. Don’t tell her I said it nicely.'],
  },
  vesper: {
    kind: 'grudge',
    trick: [m('One-star review', 2, { dot: 3, tell: 'ache' })],
    barks: { start: [['neutral', 'I shall be taking notes. Try to be quotable.']], trick: [['angry', '“Derivative, and it bleeds.” That one will stay with you. I chose the adjectives carefully.']], hitBig: [['angry', 'Violence. How *literal.*']], took: [['happy', 'Two stars. One of them is for effort.']] },
    hail: ['neutral', 'You. I reviewed you. Issue four hundred and six, page two: “A disappointment, but without the range to be a tragedy.” It has had more letters than anything I’ve printed. There were two letters.'],
    also: [{ id: 'sully', when: 'liked', line: 'Sully tells me you “get it.” Sully said that about a fog machine.' }],
    mend: { say: 'Print my reply. Unedited. I’ll write it here.', reply: ['sulk', 'A right of reply. Nobody has ever asked for one. They simply wilt. …Three hundred words, no adverbs, and if it’s good I shall be livid. We are not friends. We are in correspondence.'] },
    flat: { say: 'I read it. It was well written.', reply: ['angry', 'Praising the prose to avoid the content. Page two saw that coming. Stand over there, where the light is worse.'] },
    bad: { say: 'Nobody reads your zine.', reply: ['angry', 'Two people read it. One of them is about to be an obituary.'] },
    win: ['sulk', 'Adequate. I shall have to revise the review. “Has range after all; pity.” Don’t smile. It isn’t a retraction.'],
    lose: ['neutral', 'As reviewed. I do enjoy being right in print. Mind the step on your way to the nurse. I’d hate for the ending to be an accident.'],
  },
  posey: {
    kind: 'crush',
    trick: [m('Misfiled', 2, { snag: 2 })],
    barks: { start: [['sulk', '…I didn’t want to. I labelled it “didn’t want to.”']], trick: [['sulk', 'Um. I’ve put some of your rerolls somewhere safe. I don’t remember where. That’s the system.']], hitBig: [['sulk', '…ow. That’s going in the incident drawer.']], took: [['neutral', 'Sorry. Not very. Um. Unclaimed.']] },
    hail: ['sulk', '…oh. It’s you. I, um. I filed you. Under “Unclaimed.” There’s a tag and everything. I’m not opening the hatch. You can talk to the shutter.'],
    also: [{ id: 'chet', when: 'liked', line: 'Chet says you’re “a solid dude.” Chet says that about the floor.' }],
    mend: { say: 'Then I’m here to claim it. What do I sign?', reply: ['happy', '…You have to describe the item. To prove it’s yours. Um. “One person. Came back.” …Yes. That matches. I’ll take the tag off. I’m keeping the tag.'] },
    flat: { say: 'I said I was sorry.', reply: ['sulk', 'You didn’t, actually. I’d have written it down. I write everything down. Um. I think we have to do the other thing now.'] },
    bad: { say: 'You’re being dramatic. It’s a cupboard.', reply: ['angry', 'It’s a *department.* And you’re overdue.'] },
    win: ['sulk', '…ow. Okay. I didn’t want to win. I wanted you to knock. Two knocks. That’s all it ever was.'],
    lose: ['sulk', '…sorry. Not very sorry. Um. The nurse has your other shoe.'],
  },
  bo: {
    kind: 'crush',
    trick: [m('Wind sprint', 0, { charge: 5, tell: 'swing' }), m('Pounce', 4, { big: true })],
    barks: { start: [['angry', 'THREE! TWO! ONE! I’m not waiting for one!']], trick: [['happy', 'I’m gonna take a RUN-UP! I’m TELLING you so it’s FAIR!']], hitBig: [['happy', 'OW! Good one! I mean. I’m MAD. Good one, though!']], took: [['angry', 'That’s for the stick I never got to show you!']] },
    hail: ['angry', 'YOU. No. Don’t do the face. I’m MAD at you, and I’ve practised being mad all day, and it keeps turning into wanting to show you a stick I found. RACE ME. Or fight me. One of those is happening.'],
    also: [{ id: 'tibby', when: 'liked', line: 'Tibby says you’re nice! I TOLD her you’re nice! That’s what makes it WORSE!' }],
    mend: { say: 'Show me the stick first. Then you can be mad.', reply: ['happy', 'It’s a REALLY good stick. Look at it. LOOK at— okay, I’m not mad. I was never any good at it. Don’t make me do that again, it gave me a headache.'] },
    flat: { say: 'I don’t want to fight you, Bo.', reply: ['angry', 'Well, I DO, a bit! For closure! Coach says closure is a contact sport!'] },
    bad: { say: 'Down, boy.', reply: ['angry', '…You did NOT. Okay. NOW I’m mad properly. Thanks. That really helped.'] },
    win: ['sulk', 'Good game. I mean it. Ow. I can’t stay mad at somebody who beat me fair. It’s a whole thing with wolves. We’re cool. Are we cool?'],
    lose: ['happy', 'HA! I mean— are you okay? I got you a bit hard. I’ll walk you to the nurse. I’m still mad. I’ll be mad while walking.'],
  },
  chet: {
    kind: 'grudge',
    trick: [m('Mystery meat', 2, { dot: 3, tell: 'ache' })],
    barks: { start: [['sulk', 'This is so much effort, dude. I want that on record.']], trick: [['neutral', 'That’s the Tuesday special. It, like, stays with you. For a while. Sorry in advance.']], hitBig: [['neutral', 'Whoa. Something came loose. It’s fine. It’s mostly fine.']], took: [['sulk', 'Didn’t enjoy that. Kinda did. Grudges are confusing.']] },
    hail: ['sulk', 'Dude. So. I don’t do grudges. Takes too much, like, *tissue.* But I’m doing one about you, and I gotta be honest, it’s exhausting, and that’s on you too.'],
    also: [{ id: 'posey', when: 'liked', line: 'And Posey likes you, which, like, makes it weird at the hatch.' }],
    mend: { say: 'Then put it down. I’ll carry it a while. I was the one out of line.', reply: ['neutral', '…Whoa. You’d hold my grudge for me? That’s the nicest thing anybody’s done with a grudge. Okay. It’s yours. It’s heavy. We’re good, dude.'] },
    flat: { say: 'Come on, man. We’re cool, right?', reply: ['sulk', 'See, “we’re cool” is what a dude says when he wants it over without doing the part. Nah. Gotta do the part.'] },
    bad: { say: 'You’re a zombie. You’ll forget by lunch.', reply: ['angry', 'I remember every lunch, bro. Every. Lunch. Tray’s coming your way.'] },
    win: ['sulk', 'Okay. Ow. Respect. Still got the grudge, though. It’s, like, load-bearing now.'],
    lose: ['neutral', 'Sorry, dude. Kinda. I saved you a seat at the nurse’s. She does a jello.'],
  },
  petra: {
    kind: 'grudge',
    trick: [m('Corrosive', 3, { pierce: true, dot: 2, tell: 'ache' })],
    barks: { start: [['happy', 'Hypothesis: you lose. Method: observe.']], trick: [['happy', 'This goes straight through guard and keeps working afterwards. I’m very proud of it. Do hold still.']], hitBig: [['angry', 'That is NOT in my model. Adjusting. *Adjusting.*']], took: [['happy', 'As predicted, to one decimal place.']] },
    hail: ['neutral', 'Ah. My rival. I’ve graphed you. The line goes down and to the right, and then there is a small drawing of you being wrong. Thirty years unopposed, and the first competition I get has your study habits.'],
    also: [{ id: 'atlas', when: 'liked', line: 'Atlas has lent you books. He’s never lent me a rival before. I don’t know where to shelve that.' }],
    mend: { say: 'Show me where I went wrong. I’d rather learn it from you than from the building.', reply: ['happy', 'You want the *method?* Nobody wants the method. They want the answer, and then they want to copy it. …Sit. Not friends. Lab partners. It’s a far more serious commitment.'] },
    flat: { say: 'I’m not competing with you.', reply: ['angry', 'That is exactly what somebody in second place says. Goggles on.'] },
    bad: { say: 'Valedictorian of what? Nobody has graduated.', reply: ['angry', '…That was the one thing. You found the one thing. I’m impressed, and you’re about to be a result.'] },
    win: ['sulk', 'Replicable. Regrettably. I’ll adjust the graph. You’re still my rival. I’ve never had one. Don’t take it away from me by being nice.'],
    lose: ['happy', 'As hypothesised. I so rarely get a control group. The nurse is two doors down. Describe your symptoms clearly.'],
  },
  sully: {
    kind: 'crush',
    trick: [m('Key change', 0, { charge: 4, veil: 5 }), m('The big note', 4, { big: true })],
    barks: { start: [['angry', 'This next one’s about you. They’re all about you. One, two—']], trick: [['angry', 'Key change. You won’t see the next part coming. Nobody ever does. That’s the *point* of a key change.']], hitBig: [['sulk', 'Ow. That’s going in the second verse.']], took: [['happy', 'And THAT’S the chorus.']] },
    hail: ['angry', 'Don’t. I wrote a song about you. It’s called “Signed In, Walked Out.” It has a key change where you let me down. The band cried. Dez cried, and Dez hasn’t got *eyes.*'],
    also: [{ id: 'dez', when: 'liked', line: 'And Dez likes you, so I’ve had to be heartbroken in a band that’s taking your side.' }],
    mend: { say: 'Play it for me. All of it. I’ll stand right here.', reply: ['sulk', '…All of it? There’s a seven-minute outro. Nobody stays for the outro. …You’re staying for the outro. Fine. I can’t be heartbroken at somebody who listens. It ruins the mix.'] },
    flat: { say: 'It can’t be that bad.', reply: ['angry', 'It’s *excellent.* That’s the problem. One, two, three, four—'] },
    bad: { say: 'Every one of your songs is about somebody leaving.', reply: ['angry', 'And every one of them had a reason. You’re track one.'] },
    win: ['sulk', 'Ow. Okay. That hurt more than the song. …I’ll write you a better verse. A short one. Don’t read into it.'],
    lose: ['happy', 'That’s the encore. Goodnight, West Wing. Somebody get them to the nurse, and somebody tell me I was in key.'],
  },
  atlas: {
    kind: 'grudge',
    trick: [m('Shh', 1, { jam: 1, tell: 'jam' })],
    barks: { start: [['neutral', '(quietly) Indoor voices. This includes the dice.']], trick: [['angry', '(a finger to the lips) Shh. That one is being quiet now. It may come back when it has thought about it.']], hitBig: [['sulk', '(a puff of wing dust) …That was uncalled for. And loud.']], took: [['neutral', '(quietly) Overdue.']] },
    hail: ['neutral', '(very quietly) Your card has been withdrawn. I did it myself. I don’t raise my voice in here, so I’d like you to imagine this at the volume I mean it.'],
    also: [{ id: 'petra', when: 'liked', line: '(quietly) Petra speaks well of you. I’ve asked her to cite a source.' }],
    mend: { say: '(whisper) What’s the fine? I’ll pay all of it.', reply: ['sulk', '(a long pause) …It isn’t money. It’s an hour. Reshelving. In silence. With me. …You’d do that. Hm. Card reinstated. Provisionally. In pencil.'] },
    flat: { say: 'It’s a library. You can’t ban people.', reply: ['angry', '(the lamp goes out) I can do several things in here.'] },
    bad: { say: 'Speak up, I can’t hear you.', reply: ['angry', '(every book on the nearest shelf turns its spine to the wall) Then listen to this.'] },
    win: ['sulk', '(dusting himself off) …Noted. Your card stays withdrawn. I’ve added a line: “Hits hard. Did not gloat.” It’s the nicest thing in your file.'],
    lose: ['neutral', '(quietly) Shh. The nurse will see you. Walk, don’t run. There’s a sign.'],
  },
  rina: {
    kind: 'grudge',
    trick: [m('Long whistle', 0, { charge: 5, tell: 'swing' }), m('Riptide', 4, { big: true })],
    barks: { start: [['angry', '*WHISTLE.* Everybody out of the pool. That’s you. You’re everybody.']], trick: [['angry', 'That was the long whistle. You know what comes after the long whistle. Brace.']], hitBig: [['angry', 'That’s roughhousing. That is on the SIGN.']], took: [['neutral', 'Rescued. You’re welcome. Stop struggling.']] },
    hail: ['angry', '*WHISTLE.* You. You’re on the incident report, in pen, and I’ve had it laminated. You’re banned from the deep end, the shallow end, and the general idea of water.'],
    also: [{ id: 'cal', when: 'fought', line: 'And my brother came home with his feelings hurt, so that’s two counts.' }, { id: 'cal', when: 'liked', line: 'My brother likes you. My brother likes everybody. It isn’t a reference.' }],
    mend: { say: 'Then take me through the rules again, from the top. I’ll wait for clearance this time.', reply: ['neutral', 'From the top. …There are forty-one. You’re going to stand there for all forty-one. *Whistle.* That’s rule one. If you’re still here at forty-one, the report comes down. I won’t throw it away.'] },
    flat: { say: 'I wasn’t even running.', reply: ['angry', 'It isn’t about the running! It is never about the running! Out. *Whistle.*'] },
    bad: { say: 'It’s just a pool, Rina.', reply: ['angry', 'Thirty years. Eleven dresses. Every one of you. It is NOT— right. You’re getting rescued. Hard.'] },
    win: ['sulk', '*…whistle.* That’s the short one. It means “noted.” You’re still on the report. I’ve added a line. It isn’t a bad line.'],
    lose: ['neutral', 'And that’s a rescue. Hold still, you’re being carried to the nurse. Don’t thank me. It’s procedure.'],
  },
  tibby: {
    kind: 'crush',
    trick: [m('One-woman pyramid', 0, { guard: 4, charge: 4, tell: 'swing' }), m('Dismount', 3, { big: true })],
    barks: { start: [['angry', 'READY? O-KAY! Gimme an L! Gimme an O-S-E!']], trick: [['happy', 'And UP! One-woman pyramid! You remember what happened LAST time one of these came down!']], hitBig: [['sulk', 'Ow! That was my — hang on — yes, that was mine.']], took: [['happy', 'STUCK the landing!']] },
    hail: ['angry', 'Ready? OKAY! *Two, four, six, eight, who do we NOT appreciate.* It’s you! I wrote you a whole cheer, and it’s mean, and I did it for the squad, and the squad is a row of pom-poms, and they LOVED it.'],
    also: [{ id: 'bo', when: 'liked', line: 'And Bo keeps saying you’re “so nice,” so I’ve had to be mad at you in SECRET!' }],
    mend: { say: 'Do the whole cheer. I’ll take it. I earned it.', reply: ['sulk', '…The whole—? It’s got a pyramid in it. I’d be doing a one-person pyramid at you. …Nobody has ever stood still for the mean one. Ugh. Fine. I can’t finish it now. You wrecked my cheer by being decent. We’re okay. I’m keeping the last verse.'] },
    flat: { say: 'You don’t mean it.', reply: ['angry', 'I mean it with my WHOLE skeleton! That’s two hundred and six things that mean it!'] },
    bad: { say: 'Smile, Tibby.', reply: ['angry', '(the smile comes off. She holds it in one hand.) Say that again. To my face. It’s over here.'] },
    win: ['sulk', 'Okay! Ow! Good hustle! I hate that I said good hustle! …I can’t stay mad at somebody who gets back up. It’s my whole thing. Truce. Pinky. Careful, it comes off.'],
    lose: ['happy', 'And THAT’S the game! Walk it off! Nurse is that way! I’m still mad, but I’m proud of how you went down!'],
  },
  greer: {
    kind: 'grudge',
    trick: [m('Marked absent', 2, { jam: 1, tell: 'jam' })],
    barks: { start: [['neutral', 'This is going in the register. Under “Incidents.” In pen.']], trick: [['neutral', 'One of your dice is absent. I’ve marked it so. It may return with a note from a parent.']], hitBig: [['angry', 'You have struck a member of staff. Tardy, write that down. Use the red.']], took: [['neutral', 'Noted. Initial here.']] },
    hail: ['neutral', 'I have you marked absent. You are standing in front of me. I’m aware. It was a decision. It is the first unkind thing I have done with this pen in thirty years, and I find I’m not sorry yet.'],
    also: [{ id: 'iggy', when: 'liked', line: 'Iggy has asked me to reconsider. He put it in icing.' }],
    mend: { say: 'Then I’ll wait here until I count. However long the form takes.', reply: ['sulk', '…You’d stand there. For the duration. Nobody has waited for me to finish a thought since— Tardy, the correction fluid. “Present. Late. Excused.” Don’t make me use it twice.'] },
    flat: { say: 'That isn’t how attendance works.', reply: ['angry', 'You are explaining attendance. To me. Tardy, hold my clipboard. No. I’ll need it.'] },
    bad: { say: 'Lighten up. You’re a statue with a pen.', reply: ['angry', '(the desk creaks. Something that has not moved since 1996 moves.) I’m going to stand up now. You should know that nobody has seen that and stayed.'] },
    win: ['sulk', '…Sitting back down. You remain absent. I’ve added a note in the margin. The margin is where I put things I’m still thinking about.'],
    lose: ['neutral', 'Marked: “Removed from office.” Tardy will see you to the nurse. He bites. That’s attendance policy.'],
  },
  iggy: {
    kind: 'crush',
    trick: [m('Flambé', 2, { dot: 3, tell: 'ache' })],
    barks: { start: [['angry', 'Oven mitts ON! I mean OFF! I mean — I’m very cross!']], trick: [['angry', 'That’s a FLAMBÉ! It keeps going after you think it’s done! That’s what makes it a flambé!']], hitBig: [['sulk', 'OW! You’ve dented a tray! That’s a GOOD tray!']], took: [['happy', 'HA! …Sorry! Not sorry! A bit sorry!']] },
    hail: ['angry', 'Oh! It’s YOU! I’m not talking to you! I made a batch of I’m-Not-Talking-To-You cookies, and they came out spelling your name, and I had to eat ALL of them! Angrily!'],
    also: [{ id: 'greer', when: 'liked', line: 'And Greer marked you PRESENT this morning, so I can’t even pretend you’re not here!' }],
    mend: { say: 'Are there any left? I’d eat one. Even a burnt one. Especially a burnt one.', reply: ['happy', 'The burnt— those are the ones I HIDE! Nobody asks for— (*tsss*) NO. No sprinklers! I’m still cross! I’m cross, and it’s raining, and you can have ONE, and it’s the worst one, and I love that you asked!'] },
    flat: { say: 'I’ll buy something. Will that fix it?', reply: ['angry', 'You can’t BUY your way out of a bake sale! That’s— okay, that’s exactly what a bake sale is, but NOT TODAY!'] },
    bad: { say: 'It’s a bake sale, not a blood feud.', reply: ['angry', 'It’s been running THIRTY YEARS, it’s whatever I SAY it is! Oven mitts ON!'] },
    win: ['sulk', 'Ow! Okay! You win! I wasn’t even really— I just wanted you to come by! That’s all! I’ve got a whole tray of Sorry-I-Fought-You, and I made it BEFORE!'],
    lose: ['happy', 'HA! Take THAT! …Are you okay? Do you want a muffin for the walk to the nurse? It’s a get-well muffin. I’m still mad. It’s lemon.'],
  },
  dez: {
    kind: 'grudge',
    trick: [m('Poltergeist', 3, { jam: 1, snag: 1, tell: 'jam' })],
    barks: { start: [['angry', '(four clicks of a drumstick on nothing) That’s your count-in.']], trick: [['angry', '(one of your dice lifts off the table and stays there) Mine now. You get it back after the fill.']], hitBig: [['sulk', '(a cymbal falls over somewhere) …Okay. That landed.']], took: [['happy', 'On the one.']] },
    hail: ['angry', '(a chair crosses the room on its own and stops a foot from your shin) That’s the warning. I don’t do warnings. So that’s how you’re doing with me.'],
    also: [{ id: 'sully', when: 'liked', line: 'Sully’s writing you a nice song. I’m not playing on it.' }],
    mend: { say: 'Throw one I can catch. I’ll throw it back.', reply: ['neutral', '(a tambourine, underhand, slow) …Huh. You caught it. Nobody throws back. (it goes back and forth four times, in time) Okay. That’s a beat. Can’t stay mad in four-four. Don’t get comfortable.'] },
    flat: { say: 'I’m not scared of you.', reply: ['angry', 'Nobody asked you to be scared. I asked you to be *sorry.* Different tempo.'] },
    bad: { say: 'You’re a noise in a cupboard, Dez.', reply: ['angry', '(every cable in the room lifts off the floor) Yeah? Count me in.'] },
    win: ['sulk', '(the chairs set themselves back down, one by one) Fine. Solid. You’re still on my list. It’s a short list. It’s a set list.'],
    lose: ['neutral', '(a TV cart rolls up behind your knees) Get on. I’ll drive you to the nurse. This doesn’t mean anything.'],
  },
  cal: {
    kind: 'crush',
    trick: [m('Undertow', 3, { snag: 1, dot: 2, tell: 'ache' })],
    barks: { start: [['sulk', 'Okay. No smile. This is what I look like when I mean it.']], trick: [['angry', 'That’s the undertow. It doesn’t look like much from the deck. It keeps pulling.']], hitBig: [['neutral', 'Huh. Nobody ever actually hits me. …Do it again.']], took: [['neutral', 'Lane four. Told you.']] },
    hail: ['sulk', 'Oh. Hey. No, I’m not doing the smile. You don’t get the smile. You got the real one once and you were careless with it, so now it’s the lane rope, and you’re on the other side.'],
    also: [{ id: 'rina', when: 'fought', line: 'And my sister says you’re banned from the pool, so apparently it runs in the family.' }, { id: 'rina', when: 'liked', line: 'Rina cleared you for the deep end. She’s never cleared *me* for the deep end.' }],
    mend: { say: 'I don’t want the smile. I’d take the bad mood, if it’s the real one.', reply: ['neutral', '…Huh. Nobody has ever asked for the bad mood. It’s not very good. It’s mostly me standing here dripping. …Yeah. Okay. Stand in the puddle with me a minute. We’re fine. Don’t tell Rina I folded this fast.'] },
    flat: { say: 'Come on. You’re not really mad.', reply: ['angry', 'See, that’s what people say to the handsome one. “You’re not really.” I am, though. Lane four.'] },
    bad: { say: 'Smile. It suits you better.', reply: ['angry', '(very calmly) Get in the water.'] },
    win: ['sulk', 'Okay. Ow. You didn’t go easy on me. …Nobody ever doesn’t go easy on me. That’s weirdly the nicest thing you could have done. We’re good.'],
    lose: ['happy', 'And that’s the heat. …Sorry. That felt better than it should have. I’ll get the nurse. The sign will show you the way. It likes you more than I do right now.'],
  },
};

// How they pick up after a conversation that went nowhere, or a fight since patched up.
export const after = {
  dru: { cool: ['neutral', 'Back at my desk. Last time was… fine. “Fine” is what I write under photos where somebody blinked. Let’s get a better one.'], sour: ['neutral', 'You’re back, and we’re speaking. Stacey has a bet on how long that lasts. Don’t make Stacey rich.'] },
  vesper: { cool: ['neutral', 'You again. Our last conversation is in the zine under “Miscellany.” Give me something for the front page.'], sour: ['neutral', 'We fought. I’ve reviewed it. “Vigorous; overlong.” I am prepared to consider a second volume.'] },
  posey: { cool: ['neutral', '…hi. Last time was okay. I wrote “okay” on the tag. I’d like to write something else.'], sour: ['neutral', '…you came back after the, um. The thing. I took the tag off. The string’s still on. In case.'] },
  bo: { cool: ['neutral', 'Hey! Last time was kind of a jog, huh? Not a sprint. I’ve got more in me! Go again?'], sour: ['neutral', 'We’re good! I checked! I asked myself “are we good” and I wagged! So that’s settled!'] },
  chet: { cool: ['neutral', '’Sup. Last time was, like, room temperature. Which is my temperature. But I think we can do warmer, dude.'], sour: ['neutral', 'So we scrapped, and now we’re chill. That’s basically how I met everyone I like.'] },
  petra: { cool: ['neutral', 'Our last exchange was inconclusive. I dislike inconclusive. I’ve prepared better questions.'], sour: ['neutral', 'We had a disagreement with outcomes. I’ve filed it as a pilot study. This is the real trial.'] },
  sully: { cool: ['neutral', 'Last time didn’t even get a B-side out of me. Say something worth a verse this time.'], sour: ['neutral', 'We fought, I wrote the song, it’s out of my system. Mostly. There’s a bridge I’m still working on.'] },
  atlas: { cool: ['neutral', '(quietly) Hello again. Last time we mostly whispered about nothing. I didn’t mind. I’d like to try something.'], sour: ['neutral', '(quietly) Your card is in pencil. I’ve brought an eraser and a pen. I haven’t decided which.'] },
  rina: { cool: ['neutral', 'You’re back. Last visit: no incidents, no nothing. I log the nothings too. Let’s have something to log.'], sour: ['neutral', 'You’re off the incident report. I kept a copy. That’s not a threat. It’s a filing system.'] },
  tibby: { cool: ['neutral', 'Hi! Last time was a solid six! I’m not mad at a six! But I KNOW you’ve got a nine in you!'], sour: ['neutral', 'Okay! We fought! We made up! That’s a whole halftime show! Second half starts NOW!'] },
  greer: { cool: ['neutral', 'You’re on the sheet again. Last time I wrote “present.” Only that. I’d like to have more to write.'], sour: ['neutral', 'I’ve corrected your entry. “Absent” is crossed out. I don’t cross things out. Tardy witnessed it.'] },
  iggy: { cool: ['neutral', 'Oh! Hi! Last time was sort of a plain scone! Which is FINE! But I’ve got jam today, metaphorically, and also actually.'], sour: ['neutral', 'We’re okay! Right? I made We’re-Okay bars to be sure! If they came out, we’re okay! They came out a bit!'] },
  dez: { cool: ['neutral', '(two taps on the desk) Last time was a soundcheck. Nothing wrong with a soundcheck. Play something.'], sour: ['neutral', '(a chair slides out for you, gently, which is new) We’re square. Sit. Don’t make it weird.'] },
  cal: { cool: ['neutral', 'Hey. Last time I mostly did bits and you mostly let me. Let’s try it without the bits.'], sour: ['neutral', 'So. We’re fine. I folded fast, I know. Don’t tell anyone it only took one conversation.'] },
};
