// Each ribbon owns its local coordinates even when paths cross in space.
const lanes = { L: -1, C: 2, R: 1 }
export const lookup = (ROADS) =>
  function groundAt(s, x, route = 0) {
    for (const road of ROADS) {
      if (s < road.start || s > road.end) continue
      const side = lanes[road.id[0]]
      if (route && side && side !== route) continue
      const point = road.sample(s)
      if (x >= point.left && x <= point.right) {
        return { id: road.id, surface: road.surface, shadowHeight: road.shadowHeight, ...point }
      }
    }
    return null
  }
