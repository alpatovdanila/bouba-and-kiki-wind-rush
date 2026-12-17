import { createRun, step } from '../src/run.js'
import { groundAt } from '../src/course.js'
import assert from 'node:assert/strict'

// Sample real approaches to gaps, banks and hard stops. Falling is expected.
// The solver must recover from even the worst collision with a finite pose.
let seed = 34
const rand = () => {
  seed = (1664525 * seed + 1013904223) >>> 0
  return seed / 4294967296
}
let minVolume = 1,
  maxVolume = 0,
  trials = 0,
  falls = 0
for (const [s, x] of [
  [0, 0],
  [114, 0],
  [192, -4.7],
  [374, 2],
  [484, 0],
  [570, 4.7],
  [624, -4.7],
  [700, 4],
  [970, 5],
  [985, -3.8],
  [999, 4.8],
  [1195, -1.3],
  [1218, 0],
  [1460, -4.6],
  [1500, -4.8],
  [1664, -4.8],
  [1946, -4],
  [1954, 4.5],
  [2150, 3.8],
  [2220, 1],
  [2310, 0],
  [2415, -3],
  [2660, 3],
  [2751, 5.5],
]) {
  for (let t = 0; t < 120; t++) {
    const y = groundAt(s, x).y
    const r = Object.assign(createRun(), {
      s,
      x,
      y,
      launchY: y,
      speed: 30 + rand() * 45,
      radius: 0.82 + rand() * 0.45,
      hard: t % 3 ? 0 : 1.6,
    })
    let axis = 0,
      stuck = 0
    trials++
    for (let i = 0; i < 1000 && !r.done; i++) {
      if (!(i % 54)) axis = rand() < 0.72 ? 0 : rand() < 0.5 ? 1 : -1
      step(r, { axis, held: i % 157 < 40, jump: rand() < 0.005, dash: rand() < 0.008 })
      if (r.falls && !r.respawn) {
        falls++
        break
      }
      const det = r.physics.basis.determinant() / r.body.radius ** 3
      assert.ok(Number.isFinite(r.s) && det > 0.45 && det < 2, 'Invalid volume on trial ' + trials)
      minVolume = Math.min(minVolume, det)
      maxVolume = Math.max(maxVolume, det)
      stuck = !r.falls && Math.abs(r.speed) < 1 ? stuck + 1 : 0
      assert.ok(stuck <= 200, 'Trapped at ' + r.s)
      assert.ok(!r.compression || r.s <= 1029, 'Still attached to the spring')
    }
  }
}
console.log({ trials, falls, minVolume, maxVolume })
