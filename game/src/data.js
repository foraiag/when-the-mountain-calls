// Static content: regions, gear, foes and quests. All names and text are original.

export const WIDTH = 36;
export const HEIGHT = 20;

export const REGION_DEFS = [
  { name: 'Trailhead', theme: 'trail', blurb: 'A cairn, a clue, and the last warm fire.' },
  { name: 'Pine Hollow', theme: 'pines', blurb: 'Deep snow drifts between black pines.' },
  { name: 'Frozen Creek', theme: 'ice', blurb: 'Black ice. Every step wants to keep going.' },
  { name: 'Scree Slope', theme: 'scree', blurb: 'Loose stone slides under a careless boot.' },
  { name: 'Wind Gap', theme: 'wind', blurb: 'Gusts shove the unwary. Trees are shelter.' },
  { name: 'Dark Pines', theme: 'dark', blurb: 'Noon looks like dusk under this canopy.' },
  { name: 'Chasm Bridge', theme: 'chasm', blurb: 'A rope bridge sighs over white water.' },
  { name: 'High Shoulder', theme: 'high', blurb: 'Thin air, old bones, a view of the summit.' },
  { name: 'The Summit Shrine', theme: 'summit', blurb: 'Whatever the mountain wants settled is here.' },
];

export const GEAR = {
  snowshoes: { icon: '⌁', name: 'Snowshoes', where: 2, use: 'Deep snow ~ costs no stamina.' },
  pitons: { icon: '†', name: 'Pitons', where: 3, use: 'Climb scree walls ^ that block the pass.' },
  lantern: { icon: '☼', name: 'Storm Lantern', where: 5, use: 'Light for Dark Pines; wraiths fear it.' },
  rope: { icon: '§', name: 'Climbing Rope', where: 6, use: 'Cross the chasm = and pull foes close.' },
  bell: { icon: '♪', name: 'Storm Bell', where: 7, use: 'Ring (B): stun every foe beside you.' },
  axe: { icon: '⚒', name: 'Ice Axe', where: 8, use: 'Strikes hit for 3 instead of 2.' },
};

export const FOES = {
  wolf: { glyph: 'w', name: 'Pass Wolf', hp: 3, dmg: 1, note: 'Lunges in a straight line. Sidestep the telegraph.' },
  bandit: { glyph: 'b', name: 'Toll Bandit', hp: 4, dmg: 1, note: 'Steals a stone or ration when he hits.' },
  wraith: { glyph: 'W', name: 'Pine Wraith', hp: 3, dmg: 2, note: 'Only lantern light or a bell lets you hurt it.' },
  goat: { glyph: 'g', name: 'Cliff Goat', hp: 2, dmg: 1, note: 'Butts you backwards. Mind the drop behind you.' },
  marmot: { glyph: 'm', name: 'Marmot Thief', hp: 1, dmg: 0, note: 'Snatches supplies and runs.' },
  beast: { glyph: 'B', name: 'The Pale Beast', hp: 8, dmg: 2, note: 'Drive it off: wound it, or ring the bell beside it.' },
};

export const QUESTS = {
  relic: {
    title: 'Recover the relic',
    target: 'the Sun Bell',
    verb: 'Take the Sun Bell from the Summit Shrine, then carry it home.',
    clueTail: 'The bell is heavy and bright: the pass will notice it leaving.',
  },
  curse: {
    title: 'Break the curse',
    target: 'the Hollow Curse',
    verb: 'Channel at the curse stone (Enter) three times, then get home.',
    clueTail: 'Each channel wakes the pines. Bring light, and an exit plan.',
  },
  beast: {
    title: 'Drive out the beast',
    target: 'the Pale Beast',
    verb: 'Wound the Pale Beast to half, or ring the Storm Bell beside it twice.',
    clueTail: 'It hates the bell and thin ice. It loves a straight line.',
  },
};

export const TILE_INFO = {
  '#': 'mountain wall',
  T: 'pine (shelter from wind)',
  '.': 'packed snow path',
  '~': 'deep snow (drains stamina)',
  '*': 'black ice (you slide)',
  '^': 'scree wall (needs pitons)',
  '=': 'chasm (needs rope)',
  '-': 'rope crossing',
  '&': 'campfire (rest with R, uses a ration)',
  '!': 'clue cairn',
  $: 'gear',
  o: 'stone (pick up)',
  '%': 'ration (pick up)',
  '>': 'way onward',
  '<': 'way back',
  O: 'quest shrine',
  '@': 'you',
};
