import { TARGET, FRIENDS } from './course.js'
import { sky, saveId } from './level.js'
const key = 'wind-rush.' + saveId + '.v1'
const integer = (n) => (Number.isSafeInteger(n) && n >= 0 ? n : 0)
function record(data = {}) {
  const valid = new Set(Array.from({ length: FRIENDS }, (_, i) => 'friend' + i))
  const ids = Array.isArray(data?.friends) ? data.friends.filter((id) => valid.has(id)) : []
  return {
    friends: [...new Set(ids)],
    rare: data?.rare === true,
    best: integer(data?.best),
    gems: integer(data?.gems ?? data?.bananas),
    clears: integer(data?.clears),
  }
}

export function readProgress() {
  try {
    return record(
      JSON.parse(
        localStorage.getItem(key) ?? (!sky ? null : localStorage.getItem('banana-rush.sky-orchard.v1')),
      ),
    )
  } catch {
    return record()
  }
}
export function bank(previous, run) {
  if (!run.done || run.score < TARGET) return previous
  const next = record({
    friends: [...previous.friends, ...run.friends],
    rare: previous.rare || run.rare,
    best: Math.max(previous.best, run.score),
    gems: Math.max(previous.gems, run.gems),
    clears: previous.clears + 1,
  })
  try {
    localStorage.setItem(key, JSON.stringify(next))
  } catch {
    next.sessionOnly = true
  }
  return next
}
export function completion(save) {
  const earned = Math.min(TARGET, save.gems) + save.friends.length * 50 + (save.rare ? 100 : 0)
  return Math.floor((100 * earned) / (TARGET + FRIENDS * 50 + 100))
}
