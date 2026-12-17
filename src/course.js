import * as toybox from './toybox.js'
import * as acres from './farm.js'
import { level } from './level.js'
import * as orchard from './orchard-course.js'
import * as frostpeak from './frostpeak.js'
export const {
  LENGTH,
  TARGET,
  FRIENDS,
  CHECKPOINTS,
  FORKS,
  ROADS,
  BOOSTS,
  routeAt,
  groundAt,
  OBSTACLES,
  ITEMS,
  hint,
  actionCue,
  RAILS,
  guarded,
} = { orchard, winter: frostpeak, bedroom: toybox, farm: acres }[level]
