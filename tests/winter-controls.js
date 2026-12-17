// Distances trigger ordinary key presses. Hold durations are physics ticks.
const station = [
  [221, 'left', 42],
  [452, 'left', 48],
  [902, 'right', 88],
  // Carve across the slope in stages, coasting through the gem lines.
  [1032, 'left', 50],
  [1088, 'left', 35],
  [1150, 'left', 68],
  [1234, 'left', 60],
  [1327, 'right', 90],
  [1488, 'left', 22],
]
// The eight routes join the lower slalom. Coast through each pair of presents.
const lowerPiste = [
  [4351, 'right', 157],
  [4509, 'right', 24],
  [4734, 'left', 42],
  [4800, 'left', 45],
  [4870, 'left', 48],
]
const cabin = [
  [1812, 'left', 22],
  [1959, 'jump'],
  [2016, 'right', 36],
  [2090, 'right', 37],
  [2200, 'right', 148],
  [2804, 'left', 22],
  [2897, 'right', 34],
]
const forest = [
  [1710, 'right', 92],
  [1771, 'dash'],
  [1850, 'right', 45],
  [1930, 'left', 31],
  [2022, 'left', 28],
  [2072, 'dash'],
  [2182, 'right', 119],
  [2970, 'dash'],
]
const glacier = [
  [3100, 'left', 46],
  [3181, 'right', 27],
  [3315, 'right', 36],
  [3336, 'dash'],
]
const goldGap = [
  [3200, 'jump'],
  [3235, 'jump'],
  [3245, 'dash'],
  [3320, 'left', 38],
]
const lake = [
  [3648, 'dash'],
  [3890, 'left', 11],
  [4052, 'left', 146],
  [4204, 'left', 14],
]

// Different approaches arrive at different speeds and with different
// lateral momentum. These are fixed key presses, independent of run state.
const approach = {
  LL: [2990, 'left', 100],
  LR: [2990, 'left', 28],
  RL: [3000, 'left', 56],
  RR: [3000, 'right', 10],
}
const bridgeHold = { LL: 12, LR: 15, RL: 10, RR: 16 }
export function winterRoute(turns) {
  const approachKey = turns.slice(0, 2)
  const bridge = [
    [3564, 'left', 104],
    [3740, 'left', bridgeHold[approachKey]],
    [3850, 'right', 20],
    [3900, 'right', 16],
    [4093, 'left', 39],
    [4153, 'left', 43],
  ]
  return [
    ...station,
    ...(turns[0] === 'L' ? cabin : forest),
    approach[approachKey],
    ...(turns[1] === 'L' ? glacier : goldGap),
    ...(turns[2] === 'L' ? bridge : lake),
    ...lowerPiste,
    [5175, 'right', turns[2] === 'L' ? 221 : 232],
    [5340, 'left', 65],
    [5520, 'dash'],
  ]
}
export const summit = winterRoute('LLL')
export const golden = winterRoute('LRL')
export const lakeside = winterRoute('RLR')
