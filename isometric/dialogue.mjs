import { currentDialogue, dialogueAction, enterDialogue, restoreDialogue } from '../dialogue.mjs';

function line(speaker, text, expression = 'neutral', after) {
  const segments = [{ text, expressions: { [speaker]: expression } }];
  if (after) segments.push({ text: ' ' + after, pause: 320, expressions: { [speaker]: 'surprised' } });
  return { type: 'line', speaker, segments };
}
const max = (...args) => line('max', ...args);
const felix = (...args) => line('felix', ...args);
const riley = (...args) => line('riley', ...args);

// Branches follow the expedition's reward indices, including choices hidden by settings.
const rooms = {
  nurse: {
    intro: [
      max('That’s my jacket on the cot. See where I sewed the patch on crooked?'),
      riley('Stasi, you’re wearing your jacket.'),
      felix('There’s a little one of each of us under the blanket.', 'surprised', 'Mine just sat up.'),
      riley('They’re holding out their hands. Do we patch them up or take the bag?'),
    ],
    branches: [
      [
        'Bandage the little ones',
        max('I wrapped his wrist. Now watch mine.', 'happy'),
        riley('You can bend yours again! Let me do the other two.'),
      ],
      [
        'Take the nurse’s bag',
        felix('Mine put a roll of gauze in the bag for me.'),
        riley('I think mine wants a hug.', 'happy', 'Oh. That’s what it feels like.'),
      ],
    ],
  },
  music: {
    intro: [
      riley('I know that voice. That’s me on the tape.'),
      max('You ever record a song in here?'),
      riley('No. And listen to what I say when the song ends.', 'surprised'),
      felix('“Get the cases open before I run out of air.”', 'surprised', 'The tape’s starting over.'),
    ],
    branches: [
      [
        'Unlatch the instrument cases',
        max('Two boxes of supplies. Give me a hand with the cello case.'),
        riley('Feel that? Somebody just took a really deep breath.', 'happy'),
      ],
      [
        'Pull the batteries for the flashlight',
        max('Got ’em. Why’s the reel still turning?', 'surprised'),
        riley('Shh. I wanna hear who’s singing my part now.'),
      ],
    ],
  },
  science: {
    intro: [
      felix('I can see the entire school under this microscope.'),
      max('Move over. I wanna see if my bike’s still there.'),
      felix('Wait. There’s a hand coming through the ceiling of the lab.', 'surprised'),
      riley('Stasi, wiggle your fingers.', 'neutral', 'Okay. Pick one thing off the slide. Slowly.'),
    ],
    branches: [
      [
        'Lift out the tiny fuse',
        max('It grew halfway up the tweezers!', 'surprised'),
        felix('The lights just went out in the little gym.'),
      ],
      [
        'Take the sealed sample boxes',
        riley('There we go. Two boxes, regular size.', 'happy'),
        max('Somebody down there’s shaking a fist at us. Fair enough.'),
      ],
      [
        'Read Talia’s lab notes',
        felix('She marked two places where the walls are thin.'),
        riley('That last bit’s new. “Please put the roof back.”', 'surprised'),
      ],
    ],
  },
  library: {
    intro: [
      felix('Hey, I found our senior yearbook. It’s thirty years overdue.'),
      riley('Oh, look at us. We got a whole page!', 'happy', 'Why are the pictures moving?'),
      max('That’s us in the library. I’m holding a key. You’ve got an evacuation manual.'),
      felix('The page is tearing right down the middle. Which half do we keep?', 'surprised'),
    ],
    branches: [
      [
        'Keep the evacuation manual',
        riley('It says there’s a survival kit under this desk.'),
        max('Two, actually. One’s got your picture taped to it.', 'happy'),
      ],
      [
        'Slip the staff key out of the photo',
        max('Still warm. Hey, I left a hole in the picture.'),
        riley('Your hand’s still in there. It’s waving goodbye.', 'surprised'),
      ],
      [
        'Have Mirlande fit the torn edges together',
        felix('See how the bookshelves line up? Those are the walls of the rooms next door.', 'happy'),
        max('Fold it up. The kid in the picture just pulled out a map of us.'),
      ],
    ],
  },
  pool: {
    intro: [
      max('Who put a fuse in the deep end?'),
      felix('Look where the lane ropes go. Straight up the wall.'),
      riley('There’s a whole swim team standing on the ceiling.', 'surprised', 'They’re waiting for the whistle.'),
      max('When they dive, we’ve got ten seconds before the splash. Pool or bleachers?'),
    ],
    branches: [
      [
        'Hook the fuse with the skimmer',
        max('Got it! Somebody gave it a push from underneath.', 'happy'),
        riley('Thanks, lane four. Nice turn, by the way.'),
      ],
      [
        'Search the empty bleachers',
        felix('Two dry bags under the seats. I think we beat them back.'),
        riley('Then who’s clapping?', 'surprised'),
      ],
    ],
  },
};

export function roomDialogue(game, saved) {
  if (game.run.pending?.type !== 'entrance' || game.fighting) return null;
  const { id } = game.encounter;
  const { intro, branches } = rooms[id];
  const options = [];
  const beats = intro.map((beat, i) => ({ id: 'intro-' + i, ...beat }));
  beats.push({ id: 'reward', type: 'choice', options });
  game.choices().forEach((reward, index) => {
    if (!game.available(reward)) return;
    const [text, ...response] = branches[index];
    const branch = 'response-' + index;
    options.push({ id: String(index), text, to: branch + '-0', reward, needs: game.need(reward) });
    response.forEach((beat, i) =>
      beats.push({
        id: branch + '-' + i,
        ...beat,
        ...(i === response.length - 1 ? { next: 'end' } : {}),
      })
    );
  });
  beats.push({ id: 'end', type: 'end' });
  const scene = {
    id: 'room-' + id,
    trigger: { on: 'room' },
    cast: { left: ['max', 'felix'], right: ['riley'] },
    beats,
  };
  const story = {
    phase: 'room',
    characterIds: game.s.party,
    dialogueScenes: [scene],
    dialogue: structuredClone(saved),
  };
  restoreDialogue(story);
  // A five-person save may be partway through a response that now
  // requires an absent character. No reward is applied until it ends.
  const selected = story.dialogue?.path.find((step) => step.beat === 'reward')?.option;
  if (selected !== undefined && options.find((option) => option.id === selected)?.needs) {
    enterDialogue(story, 'room');
    for (const beat of intro) dialogueAction(story, 'dialogue-advance');
  }
  if (!story.dialogue) enterDialogue(story, 'room');
  return story;
}

export function advanceRoom(story, action, value) {
  const { path } = story.dialogue;
  if (action === 'dialogue-choose') {
    if (currentDialogue(story).choices.find((option) => option.id === value)?.needs) return false;
  }
  if (!dialogueAction(story, action, value)) return false;
  if (story.dialogue) return true;
  return { type: 'resolve', choice: Number(path.find((step) => step.beat === 'reward').option) };
}
