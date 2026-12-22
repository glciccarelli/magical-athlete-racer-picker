// Sets of racers, in display order. To add an expansion: add it here, add its racers to
// data/racers.js with the same set id, and its 'set.<id>' texts to data/i18n/.
// `on` is whether a new game includes the set; every set can be turned off.
// The table setup and the racer browser pick it up from this list.
export const SETS = [
  {id: 'base', on: true, official: true},
  {id: 'second-wind', on: false, official: true},
  {id: 'extra-mile', on: false, official: false},
];
