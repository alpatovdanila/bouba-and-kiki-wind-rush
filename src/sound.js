import { level } from './level.js'
import { soundField } from './sound-field.js'

// Keep the 2D game's original mix. For new, mono field recordings the
// source levels vary widely, so store a one-time peak trim at decode.
const original = ['pop', 'match', 'matchkiki', 'yay', 'click', 'wheel']
const common = ['coin', 'impact', 'wood', 'jump', 'spring', 'dash']
const local = {
  orchard: ['hockey', 'plane'],
  winter: ['hockey', 'sleigh'],
  farm: ['hen', 'cluck', 'squawk', 'birds', 'horse', 'dog', 'cow', 'tractor', 'grass', 'splash'],
  bedroom: ['train', 'motor'],
}
export const clips = [...original, ...common, ...local[level]]
async function preload(samples) {
  if (!window.OfflineAudioContext) return
  const decoder = new OfflineAudioContext(1, 1, 48000)
  await Promise.all(
    clips.map(async (name) => {
      try {
        const response = await fetch(import.meta.env.BASE_URL + 'audio/' + name + '.ogg')
        if (!response.ok) throw Error('HTTP ' + response.status)
        const buffer = await decoder.decodeAudioData(await response.arrayBuffer())
        const pcm = buffer.getChannelData(0)
        let peak = 0.04
        for (let i = 0; i < pcm.length; i++) peak = Math.max(peak, Math.abs(pcm[i]))
        const trim = original.includes(name) ? 1 : 0.91 / peak
        const onset = pcm.findIndex((v) => Math.abs(v) * trim > 0.012)
        const offset = Math.max(0, onset / buffer.sampleRate - 0.005)
        samples[name] = { buffer, offset, trim }
      } catch (error) {
        console.warn('Could not decode effect', name, error)
      }
    }),
  )
}

// Two independent filtered noise streams. Their gains follow speed and
// contact pressure, never the number of frames rendered.
function motionLayer(context, bus, buffer, type, offset) {
  const source = context.createBufferSource()
  source.buffer = buffer
  source.loop = true
  const filter = context.createBiquadFilter()
  filter.type = type
  filter.Q.value = type === 'bandpass' ? 0.75 : 0
  const amp = context.createGain()
  amp.gain.value = 0
  source.connect(filter).connect(amp).connect(bus)
  source.start(0, offset)
  return { gain: amp.gain, cutoff: filter.frequency, rate: source.playbackRate }
}

// One music stream and a separate bus for short contact and movement effects.
export class Sound {
  enabled = true
  constructor(track) {
    try {
      this.enabled = sessionStorage.getItem('wind-rush.muted') !== '1'
    } catch {}
    this.track = track
    track.preservesPitch = false
    this.mode = 'loading'
    this.samples = {}
    this.ready = preload(this.samples)
    this.shots = new Set()
    this.loops = new Map()
    this.lastGem = this.lastHen = -Infinity
  }
  attach(camera) {
    this.field = soundField(camera, this)
  }
  sample(name, volume, pitch = 1, pan = 0) {
    const c = this.context,
      clip = this.samples[name]
    if (!clip || !c || !this.enabled || document.hidden) return false
    const src = c.createBufferSource(),
      amp = c.createGain()
    src.buffer = clip.buffer
    src.playbackRate.value = pitch
    amp.gain.value = volume * clip.trim
    src.connect(amp)
    if (name === 'click') {
      // Menu feedback still works while the simulation and its mix are paused.
      amp.gain.value *= 0.36
      amp.connect(c.destination)
    } else if (pan && c.createStereoPanner) {
      const p = c.createStereoPanner()
      p.pan.value = pan
      amp.connect(p).connect(this.master)
    } else amp.connect(this.master)
    this.shots.add(src)
    src.onended = () => this.shots.delete(src)
    src.start(c.currentTime, clip.offset)
    return true
  }
  // Fade a continuous sound in range. No new nodes while a source is
  // audible, and none left running after it passes the camera.
  loop(id, name, level, rate, pan = 0) {
    const c = this.context,
      clip = this.samples[name]
    let voice = this.loops.get(id)
    if (!clip || !c) return
    if (level < 0.002) {
      if (voice) this.release(id, voice)
      return
    }
    const now = c.currentTime
    if (!voice) {
      const src = c.createBufferSource(),
        gain = c.createGain()
      src.buffer = clip.buffer
      src.loop = true
      src.playbackRate.value = rate
      gain.gain.value = 0
      src.connect(gain)
      const p = c.createStereoPanner?.()
      if (p) {
        p.pan.value = pan
        gain.connect(p).connect(this.master)
      } else gain.connect(this.master)
      src.start(now)
      voice = { src, gain: gain.gain, pan: p?.pan }
      this.loops.set(id, voice)
    }
    voice.gain.setTargetAtTime(level * clip.trim, now, 0.04)
    voice.src.playbackRate.setTargetAtTime(rate, now, 0.045)
    voice.pan?.setTargetAtTime(pan, now, 0.035)
  }
  release(id, voice) {
    const now = this.context.currentTime
    voice.gain.setTargetAtTime(0, now, 0.022)
    voice.src.stop(now + 0.14)
    this.loops.delete(id)
  }
  async dispose() {
    this.enabled = false
    this.track.pause()
    this.track.removeAttribute('src')
    this.track.load()
    this.stopMotion()
    for (const src of this.shots) src.stop()
    this.shots.clear()
    this.loops.clear()
    this.wind = this.roll = this.field = null
    this.samples = {}
    this.air = null
    this.master?.disconnect()
    this.music?.disconnect()
    if (this.context && this.context.state !== 'closed') await this.context.close()
    this.master = this.music = this.context = null
  }
  setEnabled(enabled) {
    this.enabled = enabled
    try {
      sessionStorage.setItem('wind-rush.muted', enabled ? '0' : '1')
    } catch {}
    this.unlock()
    this.setMode(this.mode)
  }
  // The full recording spans several runs. Pause preserves its playhead.
  // Lower the mix briefly so an impact or the score pops stay audible.
  duck(active) {
    this.ducked = active
    if (this.mode === 'running') this.setMode(this.mode)
  }
  setMode(mode) {
    this.mode = mode
    const silent = !this.enabled || document.hidden || mode === 'paused' || mode === 'help'
    if (this.master) this.master.gain.setTargetAtTime(silent ? 0 : 0.36, this.context.currentTime, 0.009)
    if (mode !== 'running' || silent) this.stopMotion()
    if (silent || mode === 'ready') {
      for (const src of this.shots) src.stop()
      this.shots.clear()
    }
    if (mode === 'ready' || mode === 'crash') {
      this.field?.reset()
      this.surface = ''
      this.lastGem = this.lastHen = -Infinity
    }
    const song = this.track
    if (mode !== 'paused' && mode !== 'running') song.playbackRate = 1
    if (!this.enabled || document.hidden || !['running', 'crash', 'outro', 'result'].includes(mode)) {
      song.pause()
      if (mode === 'ready' && song.currentTime > 0) song.currentTime = 0
      return
    }
    const level = mode === 'running' ? (this.ducked ? 0.11 : 0.42) : mode === 'crash' ? 0.17 : 0.25
    if (this.music)
      this.music.gain.setTargetAtTime(
        level,
        this.context.currentTime,
        mode === 'crash' ? 0.03 : this.ducked ? 0.065 : 0.105,
      )
    else song.volume = level
    if (song.paused)
      song.play().catch((e) => {
        if (e.name !== 'AbortError') console.warn('Level music could not start', e)
      })
  }
  unlock() {
    if (!this.enabled || !window.AudioContext) return
    if (!this.context) {
      const ctx = (this.context = new AudioContext())
      this.master = ctx.createGain()
      this.master.gain.value = 0.36
      this.master.connect(ctx.destination)
      this.music = ctx.createGain()
      this.music.gain.value = 0
      ctx.createMediaElementSource(this.track).connect(this.music).connect(ctx.destination)
      this.air = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
      const noise = this.air.getChannelData(0)
      for (let i = 0; i < noise.length; i++) noise[i] = Math.random() * 2 - 1
      this.wind = motionLayer(ctx, this.master, this.air, 'bandpass', 0)
      this.roll = motionLayer(ctx, this.master, this.air, 'lowpass', 1.37)
    }
    if (this.context.state === 'suspended') this.context.resume().catch(() => {})
  }
  stopMotion() {
    if (!this.moving) return
    this.moving = false
    for (const [id, voice] of this.loops) this.release(id, voice)
    const now = this.context.currentTime
    this.wind.gain.setTargetAtTime(0, now, 0.018)
    this.roll.gain.setTargetAtTime(0, now, 0.012)
  }
  mixMotion(run, dt = 1 / 60, rate = 1) {
    // Smooth tape-style slowdown, with no seek or replacement audio.
    const tempo = 1 - (1 - rate) * 0.6
    if (Math.abs(this.track.playbackRate - tempo) > 0.006 || (tempo === 1 && this.track.playbackRate !== 1)) {
      this.track.playbackRate = tempo
    }
    if (
      !this.enabled ||
      !this.wind ||
      this.mode !== 'running' ||
      document.hidden ||
      run.respawn ||
      run.done
    ) {
      this.stopMotion()
      return
    }
    this.moving = true
    const now = this.context.currentTime
    const speed = Math.min(1.3, Math.max(0, run.speed / 70))
    const pressure = Math.min(1.8, Math.sqrt(Math.max(0, run.load ?? 1)))
    this.field?.mix(run, speed, rate)
    if (run.grounded && this.surface !== run.surface) {
      if (run.surface === 'milk') this.sample('splash', 0.41, 1.14)
      if (run.surface === 'sticky') this.sample('pop', 1.31, 0.57)
    }
    this.surface = run.surface
    const ice = run.surface === 'ice' || run.surface === 'milk'
    const sticky = run.surface === 'sticky'
    const soft = run.surface === 'soft'
    // Ice hisses, honey drags and the padded sections absorb contact noise.
    const cutoff = ice
      ? 1590
      : sticky
        ? 110
        : soft
          ? 78
          : run.hard
            ? 385
            : run.surface === 'wood'
              ? 310
              : run.surface === 'soil'
                ? 175
                : 220
    const slip = Math.min(1, Math.abs(run.vx) / 14)
    const contact = ice ? 0.064 + 0.074 * slip : sticky ? 0.34 : soft ? 0.13 : run.hard ? 0.17 : 0.22
    const response = Math.max(0.025, Math.min(0.055, dt * 2))
    this.roll.cutoff.setTargetAtTime(cutoff * (0.45 + speed), now, response)
    this.roll.rate.setTargetAtTime(0.4 + speed, now, response)
    this.roll.gain.setTargetAtTime(run.grounded ? contact * speed * pressure : 0, now, response)
    this.wind.cutoff.setTargetAtTime(240 + speed * 930 * rate ** 2, now, 0.08)
    this.wind.gain.setTargetAtTime(
      speed * (run.grounded ? 0.119 : (run.gliding ? 0.23 : 0.17) * rate),
      now,
      0.065,
    )
  }
  play(type, friends = 0, event = {}) {
    const c = this.context
    if (!this.enabled || !c || document.hidden) return
    const t = c.currentTime
    const sample = (name, level, rate, pan) => this.sample(name, level, rate, pan)
    const envelope = (source, duration, strength) => {
      const amp = c.createGain()
      amp.gain.setValueAtTime(0.0001, t)
      amp.gain.exponentialRampToValueAtTime(strength, t + 0.005)
      amp.gain.exponentialRampToValueAtTime(0.0001, t + duration)
      source.connect(amp).connect(this.master)
    }
    const pop = (a, b, len, gain) => {
      const osc = c.createOscillator()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(a, t)
      osc.frequency.exponentialRampToValueAtTime(b, t + len * 0.78)
      envelope(osc, len, gain)
      osc.start(t)
      osc.stop(t + len)
    }
    const rush = (a, b, len, gain) => {
      const src = c.createBufferSource(),
        filter = c.createBiquadFilter()
      src.buffer = this.air
      filter.type = 'bandpass'
      filter.frequency.setValueAtTime(a, t)
      filter.frequency.exponentialRampToValueAtTime(b, t + len)
      src.connect(filter)
      envelope(filter, len, gain)
      src.start(t, 0.3 * Math.random(), len)
    }
    switch (type) {
      case 'gem': {
        // Keep a soft transient on every contact. Limit overlapping tails
        // on dense rows and during a two-gem physics tick.
        const chain = t - this.lastGem
        this.lastGem = t
        const rate = 1.09 + Math.random() * 0.09
        if (!sample('pop', 0.65, rate)) rush(530, 180, 0.065, 0.32)
        if (chain > 0.033) sample('coin', chain < 0.12 ? 0.146 : 0.24, rate)
        break
      }
      case 'friend':
      case 'kiki': {
        const rate = (1.15 / 1.1 ** friends) * (0.95 + Math.random() * 0.1)
        const kiki = type === 'kiki'
        if (!sample(kiki ? 'matchkiki' : 'match', kiki ? 2.45 : 0.54, rate)) {
          pop(kiki ? 463 : 255, kiki ? 67 : 1310, 0.22, 0.46)
        }
        break
      }
      case 'chicken':
      case 'henPop': {
        sample('pop', 1.22, 0.91 + Math.random() * 0.27)
        if (t - this.lastHen > 0.122) {
          const close = t - this.lastHen < 0.37
          this.lastHen = t
          sample(Math.random() < 0.54 ? 'hen' : 'cluck', close ? 0.215 : 0.43, 0.96 + Math.random() * 0.31)
        }
        break
      }
      case 'pop':
      case 'soften':
        if (!sample('pop', 1.65, 0.85 + Math.random() * 0.26)) pop(255, 1310, 0.21, 0.53)
        break
      case 'rare':
        sample('coin', 0.34, 0.83)
        if (!sample('match', 0.61, 1.5)) pop(255, 1310, 0.21, 0.53)
        rush(5200, 1100, 0.22, 0.21)
        break
      case 'jump':
      case 'double':
        if (!sample('jump', 0.37, type === 'jump' ? 0.96 : 1.28))
          pop(type === 'jump' ? 121 : 187, 691, 0.18, 0.41)
        rush(750, 3900, 0.22, 0.14)
        break
      case 'bounce':
        if (!sample('spring', 0.48, 0.95 + Math.random() * 0.1)) pop(187, 691, 0.18, 0.41)
        sample('impact', 0.42, 1.08)
        break
      case 'dash':
      case 'turbo':
        sample('dash', type === 'dash' ? 0.54 : 0.38, type === 'dash' ? 1.1 : 0.82)
        rush(3600, 240, 0.42, 0.55)
        break
      case 'land': {
        const hit = Math.min(1, Math.max(0, (event.impact ?? 15) / 32))
        sample('impact', 0.28 + 0.47 * hit, 1.15 - 0.36 * hit)
        sample('pop', 0.5 + 0.54 * hit, 0.87 + Math.random() * 0.14)
        rush(850, 110, 0.14, 0.12 + 0.17 * hit)
        break
      }
      case 'brake':
        sample('impact', 0.36, 1.24)
        rush(3300, 170, 0.31, 0.56)
        break
      case 'rail':
        sample('impact', Math.min(0.6, 0.15 + 0.135 * event.impact), 1.31, event.side * 0.66)
        rush(1800, 325, 0.13, 0.23)
        break
      case 'kick':
        if (!sample('hockey', 0.68, 0.96)) sample('pop', 1.25)
        break
      case 'button':
        sample('hockey', 0.39, 1.19)
        if (!sample('wheel', 0.5)) pop(148, 39, 0.117, 0.53)
        break
      case 'crash':
        sample('impact', 0.73, 0.77)
        pop(217, 28, 0.32, 0.6)
        rush(1840, 83, 0.26, 0.81)
        break
      case 'break':
        if (!sample('wood', 0.66, 0.92 + Math.random() * 0.2)) rush(1300, 60, 0.55, 1.35)
        pop(131, 27, 0.29, 0.45)
        break
      case 'squeeze':
      case 'fall':
        pop(463, 67, 0.24, 0.46)
        break
      case 'finish':
        sample('yay', 0.9)
        rush(5400, 670, 0.48, 0.84)
        break
      case 'race':
        if (event.place === 1) sample('yay', 0.64, 1.16)
        else sample('wheel', 0.41, 0.88)
        break
      case 'click':
        if (!sample('click', 0.42)) pop(370, 811, 0.11, 0.25)
        break
      case 'start':
        if (!sample('yay', 0.8)) pop(370, 811, 0.11, 0.25)
        break
      case 'checkpoint':
      case 'respawn':
        if (!sample('wheel', 0.42, 1.18)) pop(370, 811, 0.11, 0.25)
    }
  }
}
