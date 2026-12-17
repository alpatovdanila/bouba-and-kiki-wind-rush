import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const ffmpeg = process.env.FFMPEG || 'ffmpeg'
const argv = process.argv.slice(2)
const run = (input, args, output) =>
  execFileSync(ffmpeg, [
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-i',
    input,
    '-map_metadata',
    '-1',
    '-vn',
    ...args,
    output,
  ])
const codec = ['-c:a', 'libopus', '-vbr', 'on', '-compression_level', '10']
if (!argv.length || argv.includes('themes')) {
  mkdirSync('src/media', { recursive: true })
  for (const name of ['sky', 'child_room', 'winter', 'farm']) {
    const source = name + '_theme.mp3'
    const target = 'src/media/' + name + '_theme.webm'
    run(source, [...codec, '-b:a', '80k'], target)
    console.log(source, statSync(source).size, 'to', statSync(target).size)
  }
}

// The local sound effects in the game are already packed. To regenerate
// the licensed edits, point PIXABAY_SFX at your downloaded source files.
if (!argv.length || argv.includes('effects')) {
  const pixabay = process.env.PIXABAY_SFX
  mkdirSync('public/audio', { recursive: true })
  const cuts = {
    train: [248534, 0.27, 3.8],
    coin: [98269, 0.059, 0.172],
    spring: [140378, 0.037, 0.81],
    dash: [118248, 0.348, 0.477],
    impact: [75740, 3.874, 0.455],
    hockey: [61272, 1.475, 0.278],
    wood: [93926, 0.018, 0.605],
    plane: [341994, 2.1, 5.25],
    sleigh: [67086, 9.78, 2.98],
    grass: [511299, 0.098, 0.892],
    splash: [79923, 0.249, 0.78],
    hen: ['farm/hen.mp3', 0.056, 0.383],
    cluck: ['farm/hen.mp3', 6.92, 0.291],
    squawk: ['farm/hen.mp3', 4.6, 0.64],
    birds: ['farm/birds.mp3', 1.1, 2.58],
    tractor: ['farm/tractor.mp3', 0.2, 6],
    cow: ['farm/cow.mp3', 0.71, 2.18],
    horse: ['farm/horse.mp3', 0.19, 1.76],
    dog: ['farm/dog.mp3', 0, 0.42],
    motor: ['game/motor.wav', 0, 0.615],
    jump: ['game/jump.flac', 0, 0.386],
  }
  for (const name of ['pop', 'match', 'matchkiki', 'yay', 'click', 'wheel']) {
    run(
      'art/sfx/original/' + name + '.m4a',
      [...codec, '-ac', '1', '-b:a', '42k'],
      'public/audio/' + name + '.ogg',
    )
  }
  for (const [name, [clip, start, duration]] of Object.entries(cuts)) {
    const out = 'public/audio/' + name + '.ogg'
    let source
    if (typeof clip === 'number') {
      if (!pixabay && existsSync(out)) continue
      if (!pixabay) throw Error('Set PIXABAY_SFX to the folder with the licensed effects')
      const file = readdirSync(pixabay).find((f) => f.endsWith('-' + clip + '.mp3'))
      if (!file) throw Error('Missing Pixabay recording ' + clip)
      source = join(pixabay, file)
    } else source = 'art/sfx/' + clip
    const fade = name === 'motor' ? 0.007 : Math.min(duration * 0.18, 0.22)
    const filter =
      'atrim=start=' +
      start +
      ':duration=' +
      duration +
      ',asetpts=PTS-STARTPTS,highpass=f=58,afade=in:d=' +
      Math.min(0.004, duration / 100) +
      ',afade=out:st=' +
      (duration - fade) +
      ':d=' +
      fade
    run(source, ['-af', filter, '-ac', '1', ...codec, '-b:a', '48k'], out)
    console.log(name, statSync(out).size)
  }
}
