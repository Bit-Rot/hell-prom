// Thirty years in one building: who used to go out with whom, who is still
// waiting on an answer, and who has somebody's hand in a box. Each entry is
// one extra exchange a resident may bring up, now and then, once they know
// you and you have met the person it is about. Both halves of a pair exist,
// and they do not always agree on what happened.
//
// history[speaker] = [{ about, tag, round }]. Replies are warm (+2),
// neutral (0) or cold (-2), like every other exchange.
const R = (prompt, mood, ...options) => ({ prompt, mood, options });
const O = (say, d, mood, reply) => ({ say, d, mood, reply });

export const history = {
  dru: [
    { about: 'vesper', tag: 'Used to go out with Vesper', round: R('You’ve met Vesper. We dated. One semester by the calendar on the wall, which makes it about eleven years. I can’t be looked at and she can’t be photographed. We were *perfect* on paper. There is no paper.', 'neutral',
      O('It sounds like it was real, though. Do you miss her?', 2, 'happy', 'Brenda says yes. Brenda’s a gossip. I miss somebody taking a bad picture and not minding. Don’t tell her. …Tell her a little.'),
      O('Who ended it?', 0, 'neutral', 'The punch bowl. She haunts it. I’m not competing with a beverage.'),
      O('A gorgon and a vampire. That’s a costume party, not a relationship.', -2, 'angry', 'And you’re a tourist. Stacey, write that down. I want it in the yearbook under their photo.')) },
    { about: 'tibby', tag: 'Gives Tibby the same superlative every year', round: R('Tibby Marrow has been “Most Spirited” in my yearbook for thirty years. She thinks I rig it. I *do* rig it. She came down off that pyramid and put herself back together in front of the whole gym. What else would I call her? She wants “Best Smile.” She’s a skull. It’s always a smile. I’m not wasting a category.', 'neutral',
      O('Give her a new one. “Most Likely to Get Back Up.”', 2, 'happy', 'Oh, that’s good. That’s annoyingly good. Brenda, new page. Don’t tell her I said it kindly.'),
      O('Who gets “Best Smile”?', 0, 'neutral', 'Chet. It fell off once and it was still the best.'),
      O('Petty, running the superlatives like that.', -2, 'angry', 'It’s called editorial vision. Look it up. Not at me.')) },
  ],
  vesper: [
    { about: 'dru', tag: 'Used to go out with Dru', round: R('Dru photographed me forty times. I am not in any of them. An empty chair, forty times, each one labelled “V., smiling.” I wasn’t smiling. …I was smiling.', 'sulk',
      O('She kept all forty, didn’t she.', 2, 'happy', 'In a shoebox marked “landscapes.” I found it. I put it back. I have never been so furious at being cherished.'),
      O('Why did it end?', 0, 'neutral', 'I can’t be seen and she can’t be looked at. We ran out of ways to face each other.'),
      O('So she dated a chair.', -2, 'angry', 'The chair had better conversation than this.')) },
    { about: 'sully', tag: 'Gave Sully’s band one star, then a week', round: R('I reviewed Wake’s first show in the zine. One star. One word: “Loud.” Sully had it framed. We went out for a week, which in here was most of 1997. He sang at me and I checked my pulse. I don’t have one. It was the most honest date I’ve had.', 'neutral',
      O('One star and he framed it. You two understood each other.', 2, 'happy', 'Don’t say “understood.” Say “collided, usefully.” …I might revise it to two stars. Don’t tell him. It’ll be in issue forty-two.'),
      O('Why only a week?', 0, 'neutral', 'He needed an audience and I needed quiet. We both needed the punch bowl.'),
      O('A critic dating the band. Classy.', -2, 'angry', 'I disclosed it. In a footnote. In blood.')) },
  ],
  bo: [
    { about: 'tibby', tag: 'Took Tibby to prom in 1996', round: R('Tibby was my date. In ’96. I shed on her whole dress, and then she went up the pyramid still covered in it, and then the pyramid— I’ve done the math four thousand times. Fur is slippery.', 'sulk',
      O('Have you asked whether she blames you? I’d bet she doesn’t.', 2, 'happy', 'She keeps saying “Bo, it was Kevin’s knee.” I thought she was being nice. …Do you think she was just being *accurate*? Oh my gosh.'),
      O('What was the dress like?', 0, 'neutral', 'Blue. Then grey. Then mostly me.'),
      O('So you broke the cheer captain.', -2, 'sulk', 'I’m going to go dig. Don’t follow.')) },
  ],
  tibby: [
    { about: 'bo', tag: 'Went to prom with Bo in 1996', round: R('Bo apologised to me again this morning! That’s ten thousand nine hundred and fifty! I keep a tally on my femur! I don’t want sorry, I want him to ask me again, and he WON’T, because he’s busy being sorry!', 'angry',
      O('Then you ask him. Captains go first.', 2, 'happy', 'Captains DO go first. Oh no. Oh, that’s a whole new routine. I need a minute and a megaphone.'),
      O('Did the fur ever come out?', 0, 'neutral', 'Never! I’m a skeleton and I still find it!'),
      O('He did wreck the pyramid.', -2, 'angry', 'It was KEVIN’S KNEE. Bench!')) },
    { about: 'dru', tag: 'Has been “Most Spirited” in Dru’s yearbook thirty times', round: R('Dru gives me “Most Spirited” EVERY year! I asked for anything else! “Best Smile!” “Best Elbows!” I think she’s making fun of me. She was at the pyramid. She took the picture. She’s the only one with a photo of it and she’s never shown anybody.', 'sulk',
      O('Maybe she’s never shown anybody because she’s on your side.', 2, 'happy', 'On my SIDE? Dru? …She did hand me my jaw. After. Nobody talks about that. Okay! New cheer! It’s for a gorgon! It’s going to need a lot of eye contact, we’ll workshop it!'),
      O('Have you seen the photo?', 0, 'neutral', 'No! I don’t want to! I want to know she has it!'),
      O('“Most Spirited” sounds about right.', -2, 'angry', 'That’s what she says! In that voice! Bench! Both of you!')) },
  ],
  petra: [
    { about: 'atlas', tag: 'Has had Atlas’s library book since 1996', round: R('Atlas sends me an overdue notice every week. *Principles of Solution Chemistry*, due June 1, 1996. I have received one thousand five hundred and sixty notices. The handwriting has improved. Last week’s had a pressed flower in it. I’m running an experiment on how long he’ll keep writing.', 'neutral',
      O('I think you know the result. You could write back instead of returning the book.', 2, 'happy', 'Hypothesis accepted. I’ve drafted a reply. It’s four pages and it has a graph. Is a graph romantic? Don’t answer. I’ve decided it is.'),
      O('What’s the fine up to?', 0, 'neutral', 'Ninety-three dollars and sixty cents. I’ve budgeted for it.'),
      O('Just give the poor moth his book.', -2, 'angry', 'And end the only longitudinal study I care about? You have the scientific instincts of a sponge.')) },
  ],
  atlas: [
    { about: 'petra', tag: 'Writes to Petra every week about a book', round: R('Petra has had a book out since 1996. I write to her about it every week. I’m supposed to. It’s policy. It isn’t policy to press a flower into the envelope. I’m so sorry, I don’t know why I’m telling you. I hope she never brings it back.', 'sulk',
      O('Then stop writing about the book and write about her.', 2, 'happy', 'Oh. Oh no. That’s— I have so much stationery. I’ve been saving it and I didn’t know what for.'),
      O('Is she a good patron otherwise?', 0, 'neutral', 'She corrects the encyclopedias in pen. She’s usually right. I leave the corrections in.'),
      O('Thirty years of nagging. Romantic.', -2, 'sulk', 'They’re *reminders*. …I’m going to go and apologise to the five-hundreds.')) },
  ],
  sully: [
    { about: 'dez', tag: 'Has never turned round to look at Dez mid-song', round: R('Dez wrote every song Wake has. I sing them. People look at me. I’ve never once turned round during a set. I tell myself it’s stagecraft. …I know what a banshee’s song means, and I can’t look at the drummer while I sing one.', 'sulk',
      O('You’re afraid it would come true. So tell them off stage, where it’s only talking.', 2, 'happy', 'Only talking. I don’t know how to do it without reverb. …I’d try. For them, I’d do a thing unplugged.'),
      O('Which song is the best?', 0, 'neutral', '“Checkout Desk.” Don’t tell Atlas who it’s about.'),
      O('So you take the credit.', -2, 'angry', 'I take the *blame*. Every omen in this building has my name on it.')) },
    { about: 'vesper', tag: 'Framed Vesper’s one-star review', round: R('Vesper gave us one star. “Loud.” Best notice we ever got. Only notice we ever got. I framed it. We dated for a week. I sang to her and nothing happened. No pulse to check, nobody flinched. Do you know what it is to sing to someone your voice can’t hurt?', 'neutral',
      O('Safe. It sounds like it was safe.', 2, 'happy', 'Safe. That’s the word I couldn’t rhyme. It ended fine. I only miss the quiet after the chorus.'),
      O('Do you still talk?', 0, 'neutral', 'At the punch bowl. In reviews. She gives my small talk two stars.'),
      O('So she’s immune to you. That must sting.', -2, 'angry', 'It was the *point*. Go and stand at the back.')) },
  ],
  dez: [
    { about: 'sully', tag: 'Writes every song about Sully', round: R('(A drumstick taps the cart, twice.) Thirty years behind him. Best seat in the house and he’s never turned round. Every song’s about him. He thinks they’re about the audience. Frontmen.', 'neutral',
      O('Play one he has to turn round for.', 2, 'happy', '(A long cymbal swell, from nowhere.) You’re trouble. I wrote that down. Somewhere. With something.'),
      O('Does he know you write them?', 0, 'neutral', 'He knows somebody does. He’s never asked who. That’s the whole problem in one bar.'),
      O('Sounds like you enjoy being invisible.', -2, 'sulk', '(The cart rolls an inch away from you.) Nobody enjoys it. Some of us are just good at it.')) },
  ],
  rina: [
    { about: 'cal', tag: 'Cal’s big sister; whistles at him daily', round: R('Cal Fathom is my little brother. He’ll tell you he isn’t little. He runs on my deck every single day and I whistle every single day, and he thinks it’s about the running. He hasn’t been underwater properly since ’96. I taught him to swim. *Whistle.* That one was at me.', 'neutral',
      O('You whistle so he knows somebody’s still watching him. That’s what a big sister does.', 2, 'happy', 'It’s what a lifeguard does. …It’s the same job. I took it so I could keep doing the first one. Don’t tell him. He’d be unbearable about it.'),
      O('Why “Fathom,” if you’re a Trench?', 0, 'neutral', 'The record board had one Trench on it. Me. He could have beaten my time. He changed his name instead.'),
      O('Sounds like you’re holding him back.', -2, 'angry', '*Whistle.* Off my deck. You don’t get an opinion on my brother.')) },
  ],
  cal: [
    { about: 'rina', tag: 'Rina’s little brother; runs on her deck on purpose', round: R('You’ve met Rina. Head lifeguard. That’s my sister. She’s whistled at me every day for thirty years: no running. She has never once told me I look good doing it. Do you know how restful that is? Everybody else in here looks at me. She *watches* me. I run so she’ll whistle.', 'happy',
      O('Tell her that. Not the handsome version. The little-brother one.', 2, 'happy', '“I do it so you’ll check on me.” …Okay. Yeah. I’m going to say that. Walking. I’ll walk over, she’ll think I’m ill.'),
      O('Why not just swim under “Trench”?', 0, 'neutral', 'Because then there’s a faster Trench on the board, and it isn’t her. I’d rather be a Fathom.'),
      O('Thirty years and you still need your sister’s attention?', -2, 'sulk', 'Wow. Okay. Yes. Next question.')) },
  ],
  posey: [
    { about: 'chet', tag: 'Keeps Chet’s left hand on the top shelf', round: R('Chet’s left hand is in the lost and found. It’s been there since ’97. He comes by every week to, um, look for it. It’s on the top shelf. He can see it. I’ve labelled it. I don’t think he’s looking for the hand.', 'neutral',
      O('I don’t think so either. What would you say if he stayed?', 2, 'happy', 'I’d say… “this is up.” That’s what I say when it’s good. I’d say it twice.'),
      O('Why not just hand it over?', 0, 'neutral', 'He hasn’t filled in the form. …I haven’t given him the form.'),
      O('That’s a bit creepy, keeping his hand.', -2, 'sulk', 'It’s *tagged*. It’s safe. Things are safe with me.')) },
  ],
  chet: [
    { about: 'posey', tag: 'Pretends he cannot find his hand at Posey’s', round: R('Posey’s got my hand, dude. Top shelf. I go by every week and act like I can’t find it. If I find it, I’ve got no reason to go by. It’s a good hand. It’s better off.', 'neutral',
      O('Go by without the excuse. I think she’d like that.', 2, 'happy', 'No excuse. Whoa. Just, like, “hey.” …That’s the scariest trick I’ve ever heard. I’m gonna land it.'),
      O('Do you need the hand?', 0, 'neutral', 'For kickflips, nah. For holding stuff, kinda.'),
      O('You’re stringing her along.', -2, 'sulk', 'Harsh, dude. I’m going slow. There’s a difference.')) },
  ],
  iggy: [
    { about: 'greer', tag: 'Has been late every day since 1996; leaves Greer a cupcake', round: R('I’ve been late every single day since 1996. The ovens need lighting! And every day Greer Mason marks me present anyway. So every day I leave a cupcake on the attendance desk. As a bribe! It’s a thirty-year bribe! That’s about eleven thousand cupcakes and Greer has never said one word about them. Do they hate them? Is it the frosting?', 'sulk',
      O('Nobody takes eleven thousand bribes from somebody they don’t like. Ask what flavour they want.', 2, 'happy', 'Ask what— I never *asked!* I’ve been guessing for thirty years! (Overhead, something goes *tsss.*) That’s the sprinklers. That’s me being happy. Sorry about your shoes.'),
      O('What does Greer do with them?', 0, 'neutral', 'I don’t know! They’re gone by lunch. The pigeon looks very well, though.'),
      O('That isn’t a bribe, that’s a tab you’re running.', -2, 'sulk', 'It’s a *gesture*. I’m the treasurer, I know what a tab is.')) },
  ],
  greer: [
    { about: 'iggy', tag: 'Marks Iggy present, though he has been late since 1996', round: R('Iggy Cinder has been tardy every day for thirty years. I mark him present at the bell regardless. It is the only rule I have ever bent. He leaves a cupcake on this desk each morning, and I can’t reach it without standing, so Tardy eats it. I have never tasted one. I have eleven thousand paper cases, flattened, filed by date. I’m told the lemon ones are good.', 'neutral',
      O('Stand up tomorrow and eat one while he’s watching. He thinks you hate them.', 2, 'happy', 'Hate— I have a *cabinet* of them. …Standing. For a cupcake. That would be a reason. Tardy, don’t look at me like that, you’ve had eleven thousand.'),
      O('Why bend the rule for him?', 0, 'neutral', 'He is always on his way. I have decided that counts.'),
      O('So the pigeon’s the one being bribed.', -2, 'sulk', 'Tardy is not bribable. Tardy is thorough. I’d like you to leave my bird out of it.')) },
  ],
};
