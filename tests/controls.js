import { DT } from '../src/run.js'

// [Distance marker in metres, direction, simulation ticks held, action name].
// The same finite key holds drive the simulation, timing sweeps and Chrome.
// No position snapping, velocity changes or frame-by-frame feedback.
const wall = [
  [512, 'right', 85, 'turn'],
  [634, 'left', 34, 'ridgeCorrection'],
  [780, 'right', 44, 'settle'],
]
const mixedIce = [...wall, [965, 'left', 43, 'ice'], [1027, 'right', 42, 'puckCorrection']]
const climb = [1790, 'left', 235, 'longTurn']
const merge = [2825, 'left', 16, 'merge']
export const steering = {
  right: [
    ...wall,
    [900, 'right', 66, 'pad'],
    [1020, 'left', 63, 'padCorrection'],
    [1410, 'right', 55, 'shortTurn'],
    [1585, 'left', 30, 'airSteer'],
    [1925, 'right', 82, 'lastIce'],
    [1985, 'left', 70, 'iceCorrection'],
    [2150, 'left', 30, 'home'],
    [2380, 'left', 51, 'summit'],
    [2687, 'right', 112, 'ribbon'],
    merge,
  ],
  left: [
    [525, 'left', 40, 'turn'],
    [610, 'right', 38, 'stickyCorrection'],
    [965, 'left', 36, 'ice'],
    [1030, 'right', 39, 'puckCorrection'],
    [1202, 'right', 189, 'loop'],
    [1410, 'right', 26, 'highTurn'],
    climb,
    [2175, 'right', 82, 'home'],
    [2687, 'left', 10, 'victory'],
  ],
  weave: [
    ...mixedIce,
    [1410, 'right', 114, 'shortTurn'],
    [1585, 'left', 20, 'airSteer'],
    [1790, 'left', 205, 'longTurn'],
    [2175, 'right', 84, 'home'],
    [2687, 'right', 80, 'ribbon'],
    merge,
  ],
  harvest: [
    ...mixedIce,
    [1410, 'right', 26, 'highTurn'],
    climb,
    [2175, 'right', 80, 'home'],
    [2687, 'right', 78, 'ribbon'],
    merge,
  ],
}
steering.race = steering.right.filter(([s]) => s < 2687)

// Jump and dash markers provide a reproducible line for timing sweeps.
// The reaction tests instead wait for the bright prompt before each tap.
const opening = [
  [421.2, 'jump', 1, 'opening'],
  [493, 'dash', 1, 'orchardWall'],
]
const finishWall = [2241, 'dash', 1, 'finishWall']
const crates = [[651.6, 'dash', 1, 'crates']]
const shortGap = [[1557.8, 'jump', 1, 'short']]
const rareGap = [
  [1526.6, 'jump', 1, 'takeoff'],
  [1559.6, 'jump', 1, 'second'],
  [1572, 'dash', 1, 'boost'],
]
const longGap = [
  [2034.8, 'jump', 1, 'long'],
  [2062.8, 'jump', 1, 'longSecond'],
]
// Carry speed into the bank and take the wide run-out on the final split.
const fastLine = [
  ...steering.race,
  [1580, 'dash', 1, 'approach'],
  [2640, 'dash', 1, 'landing'],
  [2800, 'dash', 1, 'sprint'],
]
export const routes = {
  right: [...opening, ...steering.right, ...crates, ...shortGap],
  left: [...opening, ...steering.left, ...rareGap, ...longGap],
  weave: [...opening, ...steering.weave, ...crates, ...shortGap, ...longGap],
  harvest: [...opening, ...steering.harvest, ...crates, ...rareGap, ...longGap],
  race: [...opening, ...fastLine, ...crates, ...shortGap],
}
for (const script of Object.values(routes)) {
  script.push(finishWall)
  script.sort((a, b) => a[0] - b[0])
}

export function steer(route) {
  const pulses = steering[route]
  let index = 0,
    remaining = 0,
    axis = 0
  return (s) => {
    if (pulses[index]?.[0] <= s) {
      const [, key, ticks] = pulses[index++]
      remaining = ticks
      axis = key === 'left' ? -1 : 1
    }
    return remaining-- > 0 ? axis : 0
  }
}

// Send key events in the browser on the first frame that crosses each
// marker. Reading the game clock avoids extending a hold by a Playwright
// round trip or shortening it while Chrome is compiling a pipeline.
export async function playSteering(page, route) {
  await page.evaluate(
    ({ pulses, dt }) =>
      new Promise((resolve) => {
        let which = 0,
          release,
          code
        const send = (type) => window.dispatchEvent(new KeyboardEvent(type, { code }))
        function update() {
          const { s, time, falls, done } = __run()
          const tick = Math.round(time / dt)
          if (code && (tick >= release || done || falls)) {
            send('keyup')
            code = undefined
          }
          if (falls || done || (!code && which === pulses.length)) return resolve()
          if (!code && s >= pulses[which][0]) {
            const [, direction, duration] = pulses[which++]
            code = direction === 'left' ? 'KeyA' : 'KeyD'
            release = tick + duration
            send('keydown')
          }
          requestAnimationFrame(update)
        }
        update()
      }),
    { pulses: steering[route], dt: DT },
  )
}
