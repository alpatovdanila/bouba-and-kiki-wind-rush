// Each course is a fresh scene. Switching unloads the previous set of meshes
// and shadow maps before the next level allocates its GPU resources.
const requested =
  typeof window !== 'undefined'
    ? new URLSearchParams(location.search).get('level')
    : typeof process !== 'undefined' && process.env.WIND_RUSH_LEVEL
const levels = {
  orchard: { number: '01', name: 'Sky Orchard', save: 'sky-orchard', loading: 'Growing Sky Orchard…' },
  winter: { number: '02', name: 'Frostpeak Express', save: 'frostpeak', loading: 'Packing the sleigh…' },
  bedroom: { number: '03', name: 'Toybox Twist', save: 'toybox', loading: 'Building the racetrack…' },
  farm: { number: '04', name: 'Buttercup Acres', save: 'acres', loading: 'Opening the barn…' },
}
export const level = Object.hasOwn(levels, requested) ? requested : 'orchard'
export const { number: levelNumber, name: levelName, save: saveId, loading } = levels[level]
export const winter = level === 'winter'
export const bedroom = level === 'bedroom'
export const farm = level === 'farm'
export const sky = level === 'orchard'
