import { barn, pasture } from './extra-controls.js'
process.env.WIND_RUSH_LEVEL = 'farm'
const { checkCourse } = await import('./extra-course.js')
checkCourse(
  [
    ['Barn, tractor and pond jump', barn, [-1, 1, -1]],
    ['Cow, horses and wheat', pasture, [1, -1, 1]],
  ],
  [
    [
      [-1, -100],
      [1, 60],
    ],
    [
      [-1, -70],
      [1, 100],
    ],
    [
      [-1, -60],
      [1, 60],
    ],
  ],
)
