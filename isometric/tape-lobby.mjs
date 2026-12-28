// Detention and permanent unlocks persist across the three-night runs.
// Only IDs go in hub.inventory. Items with a model can be inspected.
import { avDesk } from './tape-fixtures.mjs';
import { cassette } from './tape-vhs.mjs';

const summer = {
  id: 'summer-hits', name: "Summer Hits '87", model: cassette, recording: 'music-lights',
  description: 'VHS · T-120. The record tab is still intact.',
  icon: './assets/isometric/tape/summer-hits.webp',
};
export const permanentItems = [summer];

const N = text => ['', text];
// Their wing conversations refer to places they haven't visited yet.
export const greetings = {
  charity: 'Do you think the prom committee’s still counting ballots? Okay. Don’t look at me like that.',
  wendy: 'If you find a phone that works, I get first call. My dad’s probably outside already.',
  ryan: 'I’m watching the window. You wanna know what’s out there? Good. You watch it.',
  shaun: 'I’ve got the door. Two knocks if it’s you guys, okay?',
  nidal: 'My watch stopped. I need a second watch. Ryan, give me your wrist.',
};

export const lobbyRooms = {
  stairs: {
    name: 'Stairwell',
    enter: [
      ['hunter', 'Hold up. Where’s the copy machine?'],
      ['sofia', 'I was sitting on it when Katz took my phone.'],
      N('A flight of concrete steps goes down through the floor. Halfway down, a sheet of pink paper slides out of the wall.'),
      ['mirlande:afraid', 'There weren’t stairs here. We’re on the ground floor.'],
      ['hunter', 'Door past them’s locked.'],
      ['sofia', 'Well. Somebody down there’s making copies.'],
      ['mirlande', 'The three of us go down together. Everybody else stays here. Try that lock.'],
    ],
  },
  corridor: { name: 'Hallway' },
  rehearsal: { name: 'Music Room' },
  av: {
    name: 'A/V Room',
    beats: [{
      id: summer.id, item: summer, icon: 'key-item', label: 'Pick up VHS tape', at: [avDesk.x / 4, avDesk.z / 4, 1.62],
    }, { id: 'monitor', label: 'Check the TV and VHS player', at: [-0.2, -0.68, 1.7], television: true }],
  },
};

export function returnScene(count, won, party) {
  const rewind = won ? [N('Wendy Ma is back in her seat. Charity has both arms around her and won’t let go.')] : [];
  if (count > 1) return [
    ...rewind,
    [party[0] + ':afraid', won ? 'We beat it. I saw it go down. How the hell are we back here?' : 'I could still hear you after I died.'],
    ['charity:sad', 'We could hear you too. Through the ceiling.'],
  ];
  return [
    ...rewind,
    ['sofia:afraid', 'Hunter, get it off me. Get it off. I can’t breathe.'],
    ['hunter:afraid', 'Sof. That’s my hand. You’re holding my hand.'],
    ['mirlande', 'Sofia. Hunter. Me. Okay. We all made it.'],
    ['sofia:angry', 'No, we didn’t. I watched you die. Then I did.'],
    ['nidal:afraid', 'It started raining in here. Just over your desks. And then the rain was… you.'],
    N('Hunter takes his hand back. He counts his fingers twice.'),
    ['mirlande:sad', 'Okay. Somebody else talk for a minute. Please.'],
    ['shaun', 'We picked the lock on the door past the stairs. Well, Wendy did. I held the flashlight.'],
    ['wendy', 'And bent both my good hairpins.'],
    ['nidal', 'We checked the whole hall. Music, A/V, eight locked classrooms. The floor plan’s completely different. The fire exit used to be right there.'],
    ['shaun:sad', 'We tried the windows too. We can’t find a way out of the school.'],
    ['wendy', 'I left the door by the stairs unlocked. I’m out of pins.'],
  ];
}

// The two former morning meetings happen after expeditions, even if the
// students have yet to see the pool or recover Katz's files.
export function meeting(count, foundWater, clock) {
  if (count === 1) return [
    N('Nidal’s watch still says ' + clock + '. The sheet cake has gone stale.'),
    ['mirlande', foundWater ? 'We know where the water is now. We still have to get everybody home.' : 'One sheet cake. Four bottles of water. I did the math twice because I didn’t like it.'],
    ['shaun', 'The pool’s in the Field House. That’s a lot of water. And the gym’s right there.'],
    ['ryan:sad', 'Where everybody was.'],
    ['shaun', 'I’m going this time. I sat one out. I’ve never sat one out in my life and I hated it.'],
    ['caleb', 'I should go. The things down there won’t hurt me first.'],
    ['hunter', 'First?'],
    ['mirlande', 'Six volunteers. Three go down, three stay here. We pick at the stairs.'],
  ];
  if (count === 2) return [
    N('Somebody cut the last of the cake into eleven pieces. There’s one left.'),
    ['nidal', 'Mirlande. Count us.'],
    N('She gets to the end and her finger is still up.'),
    ['mirlande:afraid', 'I wrote eleven on that board. I counted eleven.'],
    N('The A/V cart clicks. A tape marked ASOMOSA. Nine students at nine desks. Mr. Katz, halfway through a word, holding up the egg.'),
    ['sofia:afraid', 'That’s us. That’s Friday.'],
    ['nidal', 'Look at the counter. It’s on pause.'],
    N('For one second the sunlight comes through the windows. Cut grass. A mower. Then the dark comes back.'),
    ['caleb', 'Somebody wants to look at one frame for a long time.'],
    ['mirlande', 'Katz wrote me up for a banner two inches over regulation. He wrote down who he took that egg from. Somewhere down there is his office. I want that ledger.'],
  ];
  return [];
}

// After the two meetings, the deckbuilder keeps a record on the backs of
// detention slips. The names come from the party that just returned.
export function attendance(count, names, won) {
  const slip = N('DETENTION · ' + String(count).padStart(3, '0') + ' · ' + names.join(' / '));
  const result = won ? N('Wendy is back at her desk. She has ink on her fingers.') : N('Charity heard all three of you through the ceiling.');
  if (count === 3) return [
    result,
    ['nidal', 'Look under your desks. I taped a blank detention slip to each one before you went down.'],
    slip,
    ['mirlande:afraid', 'That’s my handwriting.'],
    ['nidal', 'I know. I was watching you write it on the monitor.'],
  ];
  if (count === 4) return [
    result,
    N('This time Mirlande keeps both hands flat on her desk. On the monitor her hand keeps writing.'),
    slip,
    ['wendy', 'Turn it over.'],
    N('On the back, in tiny block capitals, somebody has written PRESENT.'),
  ];
  return [
    N('Another pink slip slides out of the stairwell wall. Wendy adds it to the stack.'),
    slip,
    ['wendy', won ? 'This one says DISMISSED. So why are you still here?' : 'PRESENT. All three of you. I’ll sign for you.'],
  ];
}

export const fatalPlayback = [
  N('The new tape has three names on it now. Yours.'),
  ['caleb:afraid', 'Don’t let it get to the end.'],
  N('Hunter pulls the plug. The counter keeps going. On the screen, three hearts stop, one at a time.'),
  N('A beat later, yours follow.'),
];
