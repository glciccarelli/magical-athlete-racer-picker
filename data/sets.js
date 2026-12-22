// Sets of racers, in display order. To add an expansion: add it here, add its racers to
// data/racers.js with the same set id, and its 'set.<id>' texts to data/i18n/.
// The table setup and the racer browser pick it up from this list.
export const SETS = [
  {id: 'base', optional: false, official: true},
  {id: 'second-wind', optional: true, official: true},
  {id: 'extra-mile', optional: true, official: false},
];
