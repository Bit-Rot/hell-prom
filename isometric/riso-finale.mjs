// The Auditorium. Whoever you are closest to goes up on stage with you
// for the last fight: your date from the dance, or failing that the
// resident who likes you most.
//
// finale[id] = { ready, go, fight }.
//   ready: [mood, line] what they say when you find them by the stage.
//   go:    [mood, line] what they say once you have agreed how to do this.
//   fight: { start, worry, push, win }, each [mood, line]: said from your
//          side of the screen as the fight opens, when you are badly hurt,
//          when she is down to half, and when it is over.
export const plans = [
  { say: 'I’ll lead. Stay close.', gain: 'start the fight with 5 guard', boon: { guard: 5 } },
  { say: 'You lead. I’ll keep up.', gain: 'they step in every 2 turns, not 3', every: 2 },
  { say: 'We make it up as we go.', gain: '+1 Spark, +1 reroll', spark: 1, boon: { rerolls: 1 } },
];

export const finale = {
  dru: {
    ready: ['happy', 'There you are. I’ve shot this stage forty times and it’s always empty. Tonight I’m going to be in the picture. Stacey is fixing my collar. Don’t tell me how I look. You can’t; that’s rather the point.'],
    go: ['happy', 'Then eyes front, both of us. Whatever is behind that curtain, nobody has ever looked at it properly. I happen to be very good at being looked at.'],
    fight: { start: ['angry', 'Hold still, darling. Not you. *Her.*'], worry: ['neutral', 'Hey. Eyes on me. No, not *on* me. Near me. You’re fine.'], push: ['happy', 'She’s blinking. They always blink. Now.'], win: ['happy', 'Got it. One frame. It came out.'] },
  },
  vesper: {
    ready: ['neutral', 'I’ve reviewed every prom court since ’96. “Uncrowned; again.” I had tonight’s written in advance. I should like very much to have to tear it up.'],
    go: ['happy', 'Then I shall take notes from the stage, for once. Try to give me an ending. I’ve only ever written middles.'],
    fight: { start: ['neutral', 'The school song. Eleven thousand verses and not one good line.'], worry: ['angry', 'Don’t you dare. I have a whole issue planned around you surviving.'], push: ['happy', 'She’s lost the metre. Finish it.'], win: ['happy', '…That’s the last page. I didn’t think there was one.'] },
  },
  posey: {
    ready: ['happy', '…I, um. I waited by the stage. I didn’t wait in the closet. I’d like that written down somewhere. Two knocks, and then I just… came out.'],
    go: ['happy', 'Okay. Um. I brought gauze. And the other mitten. In case this is the kind of thing you need two mittens for.'],
    fight: { start: ['sulk', '…she’s very big. I’ve labelled her “not ours.”'], worry: ['neutral', 'Hold still. I’ve got you. I’ve got so much gauze.'], push: ['happy', 'She’s coming apart at the hem. I know hems.'], win: ['happy', '…found. I’m writing “found” on tonight.'] },
  },
  bo: {
    ready: ['happy', 'You’re HERE! I got here first and I’ve been not-running in a circle for ten minutes! I’m so ready! I don’t know what for! I’m ready for all of it!'],
    go: ['happy', 'Okay! Okay. I’ve got your left. I’ll take your right too if you want. I can do both. I’m fast!'],
    fight: { start: ['happy', 'She’s HUGE! This is GREAT! I mean it’s BAD! Let’s GO!'], worry: ['angry', 'Hey! HEY! Get up! You get up and I’ll get up, that’s the deal!'], push: ['happy', 'She’s limping! I can smell it! Now, now, now!'], win: ['happy', 'WE DID IT! Did we? We DID! Can I howl? I’m gonna howl!'] },
  },
  chet: {
    ready: ['happy', 'Dude. They let me backstage. Nobody has ever let me backstage; I think the door just, like, gave up. This is the furthest I’ve ever been from the lunch line. It’s kinda windy up here.'],
    go: ['happy', 'Right on. I’m behind you. Like, literally. If any of me falls off, keep going. I’ll catch up.'],
    fight: { start: ['neutral', 'Whoa. That’s the whole school, dude. Like, the *whole* school.'], worry: ['neutral', 'Easy, easy. Walk it off. That’s what I do. For thirty years.'], push: ['happy', 'She’s wobbling, bro. Same stairs. I know that wobble.'], win: ['happy', '…Landed it. Dude. We landed it.'] },
  },
  petra: {
    ready: ['neutral', 'Hypothesis: the thing behind that curtain is the reason nothing I send under the door arrives. I have wanted a second observer for thirty years. You’ll do. That is the highest mark I give.'],
    go: ['happy', 'Noted. I’ve prepared eleven contingencies. Ten are for you being hurt. I would like to waste those.'],
    fight: { start: ['happy', 'Subject is larger than modelled. Excellent. More data.'], worry: ['angry', 'That reading is too low. Bring it up. That’s an instruction.'], push: ['happy', 'Structural failure at the crest. I can see it. *Now.*'], win: ['happy', 'Result: replicable. I hope we never have to.'] },
  },
  sully: {
    ready: ['neutral', 'Thirty years playing to nobody, and now there’s a full house and the headliner is a building. I’ve got one song I never sang, because it only works if somebody’s going. Stand where I can see you.'],
    go: ['happy', 'Then this one’s a duet. I’ve never done a duet. Don’t make it weird. Make it loud.'],
    fight: { start: ['angry', 'She’s been humming that tune for thirty years. I’m taking the mic back.'], worry: ['angry', 'No. Not on my stage. Breathe. On four.'], push: ['happy', 'She’s flat! She’s flat and she knows it! Go!'], win: ['happy', '…And that’s the set. Goodnight. Goodnight, and I mean it this time.'] },
  },
  atlas: {
    ready: ['neutral', '(quietly) I looked her up. She isn’t in the catalogue either. I think she is the catalogue. I brought the lamp from the desk. I thought, if it’s dark up there, you should have something to walk toward.'],
    go: ['happy', '(quietly) I’ll be at your shoulder. I’m very good at being near a light without getting in front of it.'],
    fight: { start: ['neutral', '(quietly) She’s overdue. By about thirty years.'], worry: ['angry', '(the lamp flares) Stay with the light. Here. Here.'], push: ['happy', '(quietly) Her spine’s cracked. I know what that sounds like.'], win: ['happy', '(quietly) …Returned. I’ll stamp it.'] },
  },
  rina: {
    ready: ['neutral', '*Whistle.* That’s the all-clear. I’ve never blown it. It has been in my pocket for thirty years, waiting for a reason. You’re going up there, so I’m going up there. That’s procedure. I just wrote it.'],
    go: ['happy', 'Stay inside the ropes. If you go under, I’m coming in after you, and for once somebody is going to pull *me* out. I’ve decided it’s you.'],
    fight: { start: ['angry', '*WHISTLE.* Everybody out. That includes the building.'], worry: ['angry', 'Head up! Up! I have not lost anyone and I am not starting with you!'], push: ['happy', 'She’s tiring. Thirty years treading water will do that. Go.'], win: ['happy', '*…whistle.* That one means “everybody’s out.” I’ve never had to use it.'] },
  },
  tibby: {
    ready: ['happy', 'Okay okay okay. So I’ve done ten thousand try-outs for a pyramid and it always comes down, right? But I never tried it with somebody at the bottom who *stays.* Stand there. Yes. There. Oh. Oh, that’s what was missing.'],
    go: ['happy', 'READY? …No. Quietly. Ready. I’ve got you and you’ve got me, and if anything falls off, it’s mine and I’ll get it later.'],
    fight: { start: ['angry', 'GIVE ME AN A! Give me an L-M-A— no. No cheer for her. Boo. BOO.'], worry: ['angry', 'Up! Up up up! We get back up, it’s the only thing I’m good at, do it with me!'], push: ['happy', 'She’s coming down! I KNOW what coming down looks like! PUSH!'], win: ['happy', 'It held. …It held! We’re the pyramid! Don’t move!'] },
  },
  greer: {
    ready: ['neutral', 'I am standing. You may note that. Thirty years in that chair, and I found I had a reason at about a quarter to. Tardy is on my shoulder for moral support. Mine, not yours.'],
    go: ['happy', 'Then mark us both present. I’ve brought the register. If this goes badly, I should like it recorded that we attended.'],
    fight: { start: ['neutral', 'She isn’t on my sheet. Nothing that size is excused.'], worry: ['angry', 'You are not dismissed. I haven’t signed anything. Stand up.'], push: ['happy', 'She is late for her own bell. I’ll mark it. *Now.*'], win: ['happy', '…Dismissed. It took the ink. Look. It took the ink.'] },
  },
  iggy: {
    ready: ['happy', 'I made a going-on-stage batch! And then I thought, what if somebody says the word up there, the *dismissed* word, and I go out like a pilot light, so I made a just-in-case batch, and then I ate both. I’m very full and very brave. Mostly full.'],
    go: ['happy', 'Okay! If I catch fire, that’s normal! If the sprinklers go, that’s me being happy! If both happen, that’s also me!'],
    fight: { start: ['angry', 'She’s the one who never signed my extra credit! I want it SIGNED!'], worry: ['sulk', 'No no no, eat this, it’s a get-well one, I brought it specially!'], push: ['happy', 'She’s burning at the edges! That’s not me! …That’s a bit me!'], win: ['happy', '(*tsss*) …That’s the sprinklers. That’s the whole building’s sprinklers. That’s me.'] },
  },
  dez: {
    ready: ['neutral', '(a slow count on the back of a seat: one, two, three, four) I’ve kept time for this place for thirty years and nobody has seen me do it. You’re going up there. So I’m playing the stage. Out front. With the lights on.'],
    go: ['happy', '(a rimshot, from nowhere) That’s “yes.” Stay on the beat. I’ll move it if you fall off.'],
    fight: { start: ['angry', '(four clicks) She’s been dragging the tempo since ’96. Mine now.'], worry: ['neutral', '(the beat slows, steadies) With me. One. Two. Breathe on three.'], push: ['happy', '(double time) She’s off the click. Go. GO.'], win: ['happy', '(one cymbal, left to ring) …That’s the out.'] },
  },
  cal: {
    ready: ['neutral', 'Hey. So I had a whole entrance planned. Then I thought, you’ve seen the entrance. Everybody’s seen the entrance. So I’m just standing here, dripping on a stage, hoping you’d rather have me than the bit.'],
    go: ['happy', 'Okay. No smile unless I mean it. …I mean it. Let’s go. Rina’s going to hear about this, and I’m going to tell her first.'],
    fight: { start: ['angry', 'She’s looking at you the way everyone looks at me. I hate it. Let’s stop it.'], worry: ['neutral', 'Hey. Head above water. That’s the only rule I’ve got.'], push: ['happy', 'She’s out of breath. I can go another fifty. Can you?'], win: ['happy', '…That’s the wall. That’s the actual wall. I’ve never touched the far wall.'] },
  },
};
