import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

// Each course builds a different centreline table at module load.
const compare = `
  import { Vector3 } from 'three/webgpu'
  import { FORKS, LENGTH } from './src/course.js'
  import { world, worldInto } from './src/path.js'
  const p = new Vector3()
  let worst = 0
  function sample(s, x, y, side) {
    const expected = world(s, x, y, side)
    if (worldInto(p, s, x, y, side) !== p) throw Error('Output vector was replaced')
    worst = Math.max(worst, p.distanceTo(expected))
  }
  for (let s = -86.027; s < LENGTH + 140; s += 3.271) {
    sample(s, 22 * Math.sin(s), 13 * Math.cos(s * 0.37))
    sample(s, 1.7, -0.5)
  }
  for (const {start, end} of FORKS) {
    for (const s of [start - 0.031, start, start + 0.027, (start + end) / 2 + 0.043, end - 0.013, end, end + 0.02]) {
      for (const side of [-1, 0, 1, 2]) {
        // A flake may cross the centreline but must stay on the selected deck.
        sample(s, -7.5, 0, side)
        sample(s, 5.41, 10.1, side)
      }
    }
  }
  console.log(worst)
`
for (const level of ['orchard', 'winter', 'bedroom', 'farm']) {
  test(level + ' particle positions match world across fork seams and banks', () => {
    const result = execFileSync(process.execPath, ['--input-type=module', '-e', compare], {
      cwd: fileURLToPath(new URL('../', import.meta.url)),
      env: { ...process.env, WIND_RUSH_LEVEL: level },
      encoding: 'utf8',
    })
    const error = Number(result)
    assert.ok(error < 1e-10, 'Largest position error was ' + error + ' m')
  })
}
