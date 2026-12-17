// The scoreboard and both groups of characters share the same pop times.
// Fit even the full corral on stage. Keep the finale under 9 s.
export function reunion(run, seconds) {
  const count = run.friends.length + run.chickens.length
  const interval = Math.min(0.55, 6.6 / Math.max(1, count))
  const elapsed = seconds - 0.98
  const shown = Math.min(count, Math.max(0, Math.floor(elapsed / interval) + 1))
  return {
    shown,
    finished: seconds > 2.05 + interval * count,
    age: (index) => elapsed - index * interval,
    progress: (index) => Math.max(0, Math.min(1, (elapsed - index * interval) / 0.61)),
  }
}

// Local stage coordinates, measured from Bouba in the finish pocket.
// Use the same exit direction for the sparkle burst and the emerging figure.
export function landing(run, index) {
  const count = run.friends.length
  if (index < count) {
    const x = (index % 2 ? -1 : 1) * (1.79 + (count > 7 ? 1.44 : 1.6) * Math.floor(index / 2))
    return { x, forward: Math.abs(x) * 0.24 }
  }
  const hens = run.chickens.length
  const rows = Math.ceil(hens / 11)
  const span = Math.ceil(hens / rows)
  const row = Math.floor((index - count) / span)
  const n = Math.min(span, hens - row * span)
  const x = (((index - count) % span) - (n - 1) / 2) * 1.02
  return { x, forward: -1.85 + 0.035 * x * x - row * 1.25 }
}
