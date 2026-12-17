import { winter, sky } from './level.js'

// Shared by the spring mesh, collision response, landing clearance and
// camera-facing pose. A spring on a branch must never affect its neighbour.
export const launches = winter
  ? [
      { lip: 312, landing: 402, recover: 452, speed: 71 },
      { lip: 2550, landing: 2728, recover: 2780, speed: 74 },
      { lip: 3830, landing: 3960, recover: 4015, speed: 69, route: 1 },
      { lip: 5630, landing: 5820, recover: 5908, speed: 76 },
    ]
  : sky
    ? [
        { lip: 210, landing: 268, recover: 322 },
        { lip: 2440, landing: 2622, recover: 2678, speed: 69.7 },
      ]
    : []

export function springAt(s, route) {
  for (const jump of launches) {
    if (s < jump.lip - 8) break
    if (s < jump.recover && (!jump.route || jump.route === route)) return jump
  }
}
