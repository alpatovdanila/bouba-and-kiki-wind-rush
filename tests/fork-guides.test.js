import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

// Each course is selected once, when its module graph loads. Use a fresh
// process per level, just as choosing another course reloads the scene.
const inspect = `
  import { FORKS, ITEMS, routeAt } from './src/course.js'
  import { forkChoices } from './src/forks.js'
  import { toyRaces } from './src/toy-race.js'
  const splits = FORKS.map(({ start, end }) => ({
    items: ITEMS.filter(i => i.s >= start && i.s < end).map(i => ({ ...i, side: routeAt(i.s, i.x) })),
    races: toyRaces.filter(r => r.start >= start && r.end < end).map(r => r.side),
  }))
  console.log(JSON.stringify({ splits, forkChoices }))
`

for (const level of ['orchard', 'winter', 'bedroom', 'farm']) {
  test(level + ' guides advertise a real reward on every branch and separate friends from gold', () => {
    const data = execFileSync(process.execPath, ['--input-type=module', '-e', inspect], {
      cwd: fileURLToPath(new URL('../', import.meta.url)),
      env: { ...process.env, WIND_RUSH_LEVEL: level },
      encoding: 'utf8',
    })
    const { splits, forkChoices } = JSON.parse(data)
    assert.equal(forkChoices.length, splits.length)
    for (const [index, { items, races }] of splits.entries()) {
      const signs = forkChoices[index]
      assert.deepEqual(
        signs.map((s) => s.side),
        level === 'bedroom' ? [-1, 2, 1] : [-1, 1],
      )
      assert.equal(
        new Set(signs.map((s) => s.kind)).size,
        signs.length,
        'Give every branch a distinct objective',
      )
      for (const { side, kind, reward, start } of signs) {
        const lane = items.filter((i) => i.side === side)
        const where = level + ' at ' + start + ' m, side ' + side
        const friend = lane.find((i) => i.type === 'friend')
        const gold = lane.find((i) => i.type === 'rare')
        assert.ok(!(friend && gold), where)
        if (friend || gold) {
          assert.equal(reward?.id, (friend ?? gold).id, where)
          assert.equal(kind, (friend ?? gold).type, where)
        } else if (level === 'bedroom' && races.includes(side)) {
          assert.equal(kind, 'race', where)
        } else if (lane.some((i) => i.type === 'chicken' && i.pen)) {
          assert.equal(kind, 'hen', where)
        } else {
          const gems = lane.filter((i) => i.type === 'gem')
          assert.ok(gems.length > 0, where)
          const ski = level === 'winter' && gems.some((i) => i.id.startsWith('ski'))
          assert.equal(kind, ski ? 'ski' : 'gems', where)
        }
      }
    }
  })
}
