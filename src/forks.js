import { FORKS, ITEMS, routeAt } from './course.js'
import { bedroom, farm, winter } from './level.js'
import { toyRaces } from './toy-race.js'

// Use the same coordinates and lane resolver as pickup collision. In
// particular, the middle Toybox lane has id 2, not 0 (uncommitted).
export const forkChoices = FORKS.map(({ start, end }, index) =>
  (bedroom ? [-1, 2, 1] : [-1, 1]).map((side) => {
    const inside = (o) => o.s >= start && o.s < end && routeAt(o.s, o.x) === side
    const reward = ITEMS.find((i) => (i.type === 'friend' || i.type === 'rare') && inside(i))
    const race = bedroom && toyRaces.some((r) => r.start >= start && r.end < end && r.side === side)
    const flock = farm && ITEMS.some((i) => i.type === 'chicken' && i.pen && inside(i))
    const ski = winter && index === 2 && side === 1
    const kind = reward?.type ?? (race ? 'race' : flock ? 'hen' : ski ? 'ski' : 'gems')
    return { start, end, index, side, kind, reward }
  }),
)
