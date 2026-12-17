// The two lake crossings share station labels, not a path length. Measure
// the right lane against the straight six-degree descent of its neighbour.
// Only its reference frame follows this arc. Physics integrates Bouba freely.
export function lakeProfile(step) {
  const lip = 3830,
    landing = 3990
  const grade = Math.PI / 30
  const across = Math.cos(grade),
    drop = Math.sin(grade)
  const angle = (42 * Math.PI) / 180
  let vx = 69 * Math.cos(angle),
    vy = 69 * Math.sin(angle)
  const slope = (across * vy) / vx + drop
  // A continuous, concave kicker meets the plunger at its launch angle.
  const rise = [20 * slope]
  for (let s = lip; s < landing; s += step) {
    const dt = (step * across) / vx
    const drag = 0.00066 * Math.hypot(vx, vy)
    const ay = -28 - drag * vy
    rise.push(rise.at(-1) + (vy + 0.5 * dt * ay) * dt + drop * step)
    vy += ay * dt
    vx -= drag * vx * dt
  }
  const descent = (across * vy) / vx + drop
  return (s) => {
    if (s < lip) return (slope * Math.max(0, s - lip + 40) ** 2) / 80
    if (s <= landing) return rise[Math.round((s - lip) / step)]
    // Match the touchdown slope, then ease onto the common piste.
    const t = (s - landing) / (4050 - landing)
    return (1 - t) ** 2 * ((1 + 2 * t) * rise.at(-1) + t * (4050 - landing) * descent)
  }
}
