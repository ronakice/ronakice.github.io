// Playlist covers: square mosaics of round studs, each a small scene you can play with.
// The eclipse and the day follow the page as it scrolls, and your pointer when you touch them.
// The third is a piano, and its moon plays Clair de lune.

import { bass, melody } from "../data/clair"

const N = 32

type Rgb = readonly [number, number, number]
interface Scene {
  /** Length of one loop, while music plays. */
  seconds: number
  /** The moment it settles on when it does not follow the page. */
  rest: number
  /** What the scene looks like at a moment from 0 to 1, as numbers that can be eased between. */
  pose(moment: number): number[]
  /** For scenes you steer: the pose that answers a pointer at this stud. */
  aim?(x: number, y: number): number[]
  /** `clock` runs only while the picture is moving; it drives shimmer and twinkling. */
  paint(x: number, y: number, pose: number[], clock: number): Rgb
  /** For scenes you play. `loud` is true while pressed. Returns whether a key was hit. */
  touch?(x: number, y: number, loud: boolean): boolean
  release?(): void
  /** Advances anything the visitor set off; false once it is all over. */
  advance?(dt: number): boolean
  /** Stops any sound. */
  hush?(): void
}

const hex = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as unknown as Rgb
const ramp = (...colors: string[]) => colors.map(hex)
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
/** A fixed pseudo-random number for a stud. */
const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }

// Real mosaics have few brick colours, so gradients are dithered between neighbours.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const pick = (colors: Rgb[], v: number, x: number, y: number): Rgb => {
  const f = clamp(v) * (colors.length - 1)
  const i = Math.floor(f)
  return colors[Math.min(colors.length - 1, i + (f - i > (BAYER[(y % 4) * 4 + (x % 4)] + 0.5) / 16 ? 1 : 0))]
}

const NIGHT = ramp("#050d10", "#0b2026", "#1b3139")
const OAT = hex("#f9f7f4")

/** ॐ, drawn by the system font once and sampled down to studs. */
function glyph(): boolean[] {
  const size = 14, scale = 8
  const c = document.createElement("canvas")
  c.width = c.height = size * scale
  const g = c.getContext("2d", { willReadFrequently: true })!
  g.font = `600 ${size * scale * 0.86}px "Kohinoor Devanagari", "Noto Sans Devanagari", "Nirmala UI", sans-serif`
  g.textAlign = "center"
  const m = g.measureText("ॐ")
  g.fillText("ॐ", c.width / 2, c.height / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2)
  const px = g.getImageData(0, 0, c.width, c.height).data
  return Array.from({ length: size * size }, (_, i) => {
    let sum = 0
    for (let y = 0; y < scale; y++) for (let x = 0; x < scale; x++) sum += px[(((Math.floor(i / size) * scale + y) * c.width) + (i % size) * scale + x) * 4 + 3]
    return sum / (scale * scale * 255) > 0.42
  })
}

function eclipse(): Scene {
  const FIRE = ramp("#050d10", "#0b2026", "#5c0f1c", "#98102a", "#ff3621", "#ff7a1a", "#ffab00")
  const CORONA = ramp("#050d10", "#0b2026", "#1b3139", "#4c626b", "#a3b1b6", "#f9f7f4")
  const SUN = ramp("#ffab00", "#ffc84d", "#ffe3a3")
  const om = glyph()
  const c = (N - 1) / 2, R = 9.2
  // The moon crosses, and waits in the middle.
  const offset = (t: number) => (t < 0.5 ? -(1 - smooth(0.04, 0.4, t)) * 26 : smooth(0.6, 0.96, t) * 26)
  const GOLD = hex("#ffab00")
  return {
    seconds: 9, rest: 0.5,
    pose: (t) => [offset(t), offset(t) * 0.18],
    aim(x, y) {
      const dx = x - c, dy = y - c, far = Math.hypot(dx, dy)
      // Near the middle the moon is drawn in, so totality is easy to find.
      const pull = smooth(2, 6, far)
      return [dx * pull, dy * pull]
    },
    paint(x, y, [ox, oy], clock) {
      const total = 1 - clamp(Math.hypot(ox, oy) / 5)
      const d = Math.hypot(x - c, y - c), dm = Math.hypot(x - c - ox, y - c - oy)
      if (dm < R) {
        const gx = x - 9, gy = y - 9
        // The ॐ lights up stud by stud as the moon slots into place.
        if (total > 0.6 + hash(x, y) * 0.35 && gx >= 0 && gy >= 0 && gx < 14 && gy < 14 && om[gy * 14 + gx]) return GOLD
        return NIGHT[total > 0.5 ? 0 : 1]
      }
      if (d < R) return pick(SUN, 1.1 - d / R, x, y)
      if (total > 0.15 + hash(y, x) * 0.5) {
        const a = Math.atan2(y - c, x - c)
        const rays = 0.75 + 0.25 * Math.sin(a * 6 + clock * 0.9) + 0.18 * Math.sin(a * 11 - clock * 0.6)
        if (d > R + 5 && hash(x + 5, y) > 0.965) return OAT
        return pick(CORONA, (1.15 * total * rays) / (1 + ((d - R) / 2.6) ** 1.5), x, y)
      }
      return pick(FIRE, 0.62 / (1 + ((d - R) / 5) ** 1.8) - 0.06, x, y)
    },
  }
}

function day(): Scene {
  const DAWN = ramp("#1b3139", "#7b4fc4", "#ff3621", "#ff7a1a", "#ffab00")
  const NOON = ramp("#2272b4", "#4f9bd3", "#8fc4e8", "#d6ebf7")
  const DUSK = ramp("#0b2026", "#43307a", "#98102a", "#ff3621", "#ffab00")
  const HILLS = ramp("#06202a", "#0b4a3c", "#00a972", "#3cc795")
  const [PALE, AMBER, ORANGE, MOON] = ramp("#ffd37a", "#ffab00", "#ff7a1a", "#ffe3a3")
  const horizon = 24
  return {
    seconds: 11, rest: 0.72,
    pose(t) {
      const angle = Math.PI * (t * 1.24 - 0.12)
      return [15.5 - 12.5 * Math.cos(angle), horizon + 1 - 19 * Math.sin(angle)]
    },
    // You hold the sun. Pull it under the hills and night falls.
    aim: (x, y) => [clamp(x, 2, 29), clamp(y, 4, N)],
    paint(x, y, [sx, sy], clock) {
      const height = (horizon + 1 - sy) / 19
      const light = clamp(height * 1.6)
      const hill = horizon + 1.6 * Math.sin(x * 0.32 + 0.6) + 0.8 * Math.sin(x * 0.71)
      if (y > hill) return pick(HILLS, light * 0.95 - (y - hill) * 0.05 + 0.05, x, y)
      const d = Math.hypot(x - sx, y - sy)
      if (d < 3.4) return light > 0.8 ? PALE : sx < 15.5 ? AMBER : ORANGE
      if (d < 4.6 && light > 0.8) return AMBER
      // Each stud switches over at its own moment, so the sky changes like tiles turning.
      const h = hash(x, y)
      const turn = height + (h - 0.5) * 0.2
      const v = y / horizon
      if (turn > 0.52) return pick(NOON, v, x, y)
      if (turn > -0.08) return pick(sx + (h - 0.5) * 10 < 15.5 ? DAWN : DUSK, v ** 1.2, x, y)
      // The moon comes up opposite as the sun goes down.
      const mx = 31 - clamp(sx, 7, 24), my = 7 + clamp(height + 0.36) * 60
      if (Math.hypot(x - mx, y - my) < 3.4) return Math.hypot(x - mx + 1.6, y - my + 1) > 2.9 ? MOON : NIGHT[1]
      if (y < 20 && hash(x + 9, y) > 0.955) return Math.sin(clock * 2 + h * 40) > -0.6 ? OAT : NIGHT[2]
      return pick(NIGHT, 1 - v, x, y)
    },
  }
}

function nocturne(cover: HTMLElement): Scene {
  const SKY = ramp("#050d10", "#0b2026", "#1b3139", "#43307a")
  const NOTES = ["#7b4fc4", "#2272b4", "#00a972", "#ffab00", "#ff3621"].map(hex)
  const top = 22
  // An A-flat major arpeggio, up and back down. White keys are 4 studs wide.
  const phrase = [0, 2, 4, 7, 5, 4, 2, 6, 4, 2, 1, 3]
  const blackAfter = [0, 1, 3, 4, 5]
  const WHITE = 8
  // Keys 0 to 7 are white, 8 to 12 black. Semitones above middle C.
  const pitch = [0, 2, 4, 5, 7, 9, 11, 12, 1, 3, 6, 8, 10]
  const keyAt = (x: number, y: number) => {
    if (y < top || y >= N || x < 0 || x >= N) return -1
    const black = y < top + 6 ? blackAfter.findIndex((k) => x === k * 4 + 3 || x === k * 4 + 4) : -1
    return black >= 0 ? WHITE + black : Math.floor(x / 4)
  }
  const keyX = (key: number) => (key < WHITE ? key * 4 + 1 : blackAfter[key - WHITE] * 4 + 3)
  const rise = 5.4 // studs a second

  let held = -1
  let live: { key: number; age: number; color: Rgb; sway: number }[] = []
  let count = 0
  let audio: AudioContext | undefined
  // Let the speaker sleep once the last note has faded.
  let sleep = 0
  const rest = (after: number) => {
    clearTimeout(sleep)
    sleep = window.setTimeout(() => { if (!song) void audio?.suspend() }, after)
  }
  let hot = false // the pointer is on the moon
  const moonlight = hex("#ffe3a3"), KEY = hex("#f9f7f4"), KEY_EDGE = hex("#c9ced0"), BASS = hex("#8fc4e8")
  const sound = (key: number) => {
    // Browsers stay silent until a first tap or click; notes from before then would all pile up on it.
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return
    audio ??= new AudioContext()
    void audio.resume()
    const now = audio.currentTime, base = 261.63 * 2 ** (pitch[key] / 12)
    const out = audio.createGain()
    out.gain.setValueAtTime(0, now)
    out.gain.linearRampToValueAtTime(0.16, now + 0.008)
    out.gain.exponentialRampToValueAtTime(0.0005, now + 1.6)
    out.connect(audio.destination)
    for (const [multiple, level] of [[1, 1], [2, 0.35], [3, 0.12]]) {
      const tone = audio.createOscillator(), gain = audio.createGain()
      tone.frequency.value = base * multiple; gain.gain.value = level
      tone.connect(gain).connect(out)
      tone.start(now); tone.stop(now + 1.7)
    }
    rest(2500)
  }

  // Clair de lune, on the two voices an old games console had: a pulse wave over a triangle.
  // The piano has one octave, so every pitch lights the key with the same name.
  const EIGHTH = 0.37
  const seconds = (beat: number) => beat * EIGHTH + Math.max(0, beat - 63) ** 2 * 0.014 // slowing into the last bar
  const keyOf = (midi: number) => pitch.indexOf(midi % 12)
  const score = [...melody.map((chord) => ({ chord, high: true })), ...bass.map((chord) => ({ chord, high: false }))]
    .map(({ chord: [start, length, ...pitches], high }) => ({ from: seconds(start), to: seconds(start + length), pitches, high }))
    .sort((a, b) => a.from - b.from)
  const end = Math.max(...score.map((chord) => chord.to))
  const moon = cover.querySelector("button")!
  let song: { start: number; next: number; out: GainNode; tones: OscillatorNode[] } | undefined
  let lit = new Map<number, Rgb>()

  const send = (key: number, color: Rgb) => {
    live.push({ key, age: 0, color, sway: count++ })
    if (live.length > 24) live.shift()
  }
  const hush = () => {
    if (!song || !audio) return
    const { out, tones } = song, now = audio.currentTime
    out.gain.setTargetAtTime(0, now, 0.04)
    for (const tone of tones) tone.stop(now + 0.3)
    song = undefined
    rest(1000)
    lit.clear()
    moon.setAttribute("aria-label", "Play Clair de lune")
  }
  const perform = () => {
    audio ??= new AudioContext()
    void audio.resume()
    const start = audio.currentTime + 0.1
    const out = audio.createGain(), soft = audio.createBiquadFilter()
    soft.frequency.value = 4200
    soft.connect(out).connect(audio.destination)
    // A quarter-width pulse, the hollow lead of 8-bit music.
    const harmonics = Float32Array.from({ length: 24 }, (_, n) => (n ? (2 / (n * Math.PI)) * Math.sin(n * Math.PI * 0.25) : 0))
    const pulse = audio.createPeriodicWave(harmonics, new Float32Array(24))
    const tones: OscillatorNode[] = []
    for (const { from, to, pitches, high } of score)
      pitches.forEach((midi, i) => {
        const tone = audio!.createOscillator(), gain = audio!.createGain()
        if (high) tone.setPeriodicWave(pulse)
        else tone.type = "triangle"
        tone.frequency.value = 440 * 2 ** ((midi - 69) / 12)
        const level = high ? (i === pitches.length - 1 ? 0.13 : 0.06) : 0.09
        const at = start + from, off = start + to
        gain.gain.setValueAtTime(0, at)
        gain.gain.linearRampToValueAtTime(level, at + 0.006)
        gain.gain.setTargetAtTime(level * 0.12, at + 0.006, 0.7)
        gain.gain.setTargetAtTime(0, off, 0.06)
        tone.connect(gain).connect(soft)
        tone.start(at); tone.stop(off + 0.4)
        tones.push(tone)
      })
    song = { start, next: 0, out, tones }
    moon.setAttribute("aria-label", "Stop Clair de lune")
    document.dispatchEvent(new Event("clair:play"))
  }
  moon.addEventListener("click", () => {
    if (song) hush()
    else perform()
    cover.dispatchEvent(new Event("cover:wake"))
  })
  document.addEventListener("spotify:play", hush)
  document.addEventListener("visibilitychange", () => document.hidden && hush())

  const isNote = (x: number, y: number, nx: number, ny: number, flip: number) =>
    ny > 3 && (((y === ny || y === ny - 1) && (x === nx || x === nx + 1)) || (x === nx + 1 && y < ny && y >= ny - 4) || (x === nx + 2 && y === ny - 4 + flip))

  return {
    seconds: 8, rest: 0.4,
    pose: (t) => [t],
    hush,
    touch(x, y, loud) {
      hot = Math.hypot(x - 24, y - 7) < 5
      const key = keyAt(x, y)
      // Pressing a key you just moved onto sounds it without sending a second note up.
      const fresh = live.some((note) => note.key === key && note.age < 0.5)
      if (key >= 0 && loud) sound(key)
      if (key >= 0 && (key !== held || loud) && !fresh) send(key, NOTES[count % NOTES.length])
      held = key
      return key >= 0
    },
    release() { held = -1; hot = false },
    advance(dt) {
      for (const note of live) note.age += dt
      live = live.filter((note) => note.age < 4.2)
      if (song) {
        // The sound card's own clock keeps the keys in step with what you hear.
        const at = audio!.currentTime - song.start
        for (; song.next < score.length && score[song.next].from <= at; song.next++) {
          const { pitches, high } = score[song.next]
          if (high) { const key = keyOf(pitches[pitches.length - 1]); send(key, NOTES[key % NOTES.length]) }
        }
        lit = new Map()
        for (const { from, to, pitches, high } of score)
          if (from <= at && at < to - 0.07) for (const midi of pitches) if (high || !lit.has(keyOf(midi))) lit.set(keyOf(midi), high ? NOTES[keyOf(midi) % NOTES.length] : BASS)
        if (at > end + 0.4) hush()
      }
      return live.length > 0 || held >= 0 || !!song
    },
    paint(x, y, [t], clock) {
      // Once you start playing, the piano stops playing itself.
      const yours = live.length > 0 || held >= 0 || !!song
      const beat = t * phrase.length
      const now = Math.floor(beat) % phrase.length
      if (y >= top) {
        const key = keyAt(x, y)
        if (yours && key === held) return live.findLast((note) => note.key === held)?.color ?? NOTES[0]
        if (lit.has(key)) return lit.get(key)!
        if (key >= WHITE) return NIGHT[0]
        if (!yours && key === phrase[now] && beat % 1 < 0.75) return NOTES[now % NOTES.length]
        return x % 4 === 3 || y === N - 1 ? KEY_EDGE : KEY
      }
      if (yours) {
        for (const note of live)
          if (isNote(x, y, keyX(note.key) + Math.round(Math.sin(note.age * 2 + note.sway)), Math.round(top - 2 - note.age * rise), note.sway % 2)) return note.color
      } else {
        for (let ago = 0; ago < 6 && now - ago >= 0; ago++) {
          const n = now - ago, age = beat - n
          if (isNote(x, y, phrase[n] * 4 + 1 + Math.round(Math.sin(age * 1.3 + n)), Math.round(top - 2 - age * 3.6), n % 2)) return NOTES[n % NOTES.length]
        }
      }
      // The crescent fills out while its song plays.
      const fromMoon = Math.hypot(x - 24, y - 7)
      if (fromMoon < 4.6 && (song || Math.hypot(x - 21.8, y - 5.8) > 4.2)) return hot ? OAT : moonlight
      if (song && fromMoon < 6.2 + 0.7 * Math.sin(clock * 1.5)) return SKY[3]
      if (hash(x, y + 3) > 0.968 && fromMoon > 7) return Math.sin(clock * 5 + hash(y, x) * 9) > -0.5 ? OAT : NIGHT[2]
      return pick(SKY, y / top * 0.95, x, y)
    },
  }
}

const scenes: Record<string, (cover: HTMLElement) => Scene> = { eclipse, day, nocturne }

export function mountCover(cover: HTMLElement) {
  const canvas = cover.querySelector("canvas")!
  const ctx = canvas.getContext("2d")!
  const scene = scenes[cover.dataset.scene!](cover)
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches
  // Whole pixels per stud keep every stud identical.
  const s = Math.max(6, Math.round((canvas.clientWidth * Math.min(devicePixelRatio || 1, 2)) / N))
  canvas.width = canvas.height = N * s

  // One stud's light and shadow, laid over whatever colour the scene picks.
  const stud = document.createElement("canvas")
  stud.width = stud.height = s
  const g = stud.getContext("2d")!
  const r = s * 0.33, m = s / 2
  g.fillStyle = "rgba(0,0,0,.28)"; g.fillRect(0, s - 1, s, 1); g.fillRect(s - 1, 0, 1, s)
  g.beginPath(); g.arc(m + s * 0.06, m + s * 0.08, r, 0, 7); g.fill()
  g.globalCompositeOperation = "destination-out"; g.fillStyle = "#000"
  g.beginPath(); g.arc(m, m, r, 0, 7); g.fill()
  g.globalCompositeOperation = "source-over"
  g.fillStyle = "rgba(255,255,255,.1)"; g.beginPath(); g.arc(m, m, r, 0, 7); g.fill()
  g.strokeStyle = "rgba(255,255,255,.34)"; g.lineWidth = Math.max(1, s * 0.07)
  g.beginPath(); g.arc(m, m, r - g.lineWidth / 2, Math.PI * 0.95, Math.PI * 1.6); g.stroke()

  const shown = new Int32Array(N * N).fill(-1)
  let ripples: { x: number; y: number; age: number }[] = []
  const draw = () => {
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        let [red, green, blue] = scene.paint(x, y, pose, clock)
        for (const { x: rx, y: ry, age } of ripples) {
          const off = Math.abs(Math.hypot(x - rx, y - ry) - age * 26)
          if (off > 1.8) continue
          const lift = 0.6 * (1 - off / 1.8) * (1 - age / 1.1)
          red += (255 - red) * lift; green += (255 - green) * lift; blue += (255 - blue) * lift
        }
        red |= 0; green |= 0; blue |= 0
        const value = (red << 16) | (green << 8) | blue
        if (shown[y * N + x] === value) continue
        shown[y * N + x] = value
        ctx.fillStyle = `rgb(${red},${green},${blue})`
        ctx.fillRect(x * s, y * s, s, s)
        ctx.drawImage(stud, x * s, y * s)
      }
  }

  // Scenes you steer follow the page; the others play once when first seen.
  const follows = !!scene.aim && !reduced
  const progress = () => {
    if (!follows) return scene.rest
    const box = cover.getBoundingClientRect()
    return clamp(1 - (box.top + box.height / 2) / innerHeight)
  }
  let moment = progress(), pose = scene.pose(moment), clock = 0
  let frame = 0, before = 0, drawn = 0, visible = false, playing = false
  let opening = scene.aim || reduced ? 0 : scene.seconds // seconds left of the first run
  let held: number[] | null = null // the pose the pointer is asking for
  let hovering = false

  const step = (now: number) => {
    const dt = Math.min(0.05, (now - before) / 1000)
    before = now
    clock += dt
    ripples = ripples.filter((ripple) => (ripple.age += dt) < 1.1)
    const busy = scene.advance?.(dt) ?? false
    const looping = !held && (playing || opening > 0)
    let goal = held
    if (looping) {
      const next = moment + dt / scene.seconds
      moment = next % 1
      opening -= dt
      goal = scene.pose(moment)
      // Both ends of a loop look alike, so jump across rather than rewind.
      if (next >= 1) pose = goal
    }
    goal ??= scene.pose((moment = progress()))
    const ease = reduced ? 1 : 1 - Math.exp(-dt * (held ? 16 : 11))
    let moving = false
    pose = pose.map((value, i) => {
      const gap = goal[i] - value
      if (Math.abs(gap) < 0.004) return goal[i]
      moving = true
      return value + gap * ease
    })
    // Shimmer alone is slow, and does not need every frame.
    if (moving || looping || busy || ripples.length || !hovering || now - drawn > 45) { draw(); drawn = now }
    // The picture stays alive under a pointer, and is still otherwise.
    if (visible && (moving || looping || busy || ripples.length || (hovering && !reduced))) frame = requestAnimationFrame(step)
    else frame = 0
  }
  const run = () => {
    if (frame || !visible) return
    before = performance.now()
    frame = requestAnimationFrame(step)
  }

  draw()
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (visible) run()
    else scene.hush?.()
  }, { threshold: scene.aim ? 0 : 0.35 }).observe(cover)

  // Whichever moved last leads: scrolling takes the scene back from a pointer that is only resting on it.
  if (follows) addEventListener("scroll", () => { held = null; run() }, { passive: true })

  const locate = (e: PointerEvent) => {
    const box = canvas.getBoundingClientRect()
    return { x: ((e.clientX - box.left) / box.width) * N, y: ((e.clientY - box.top) / box.height) * N }
  }
  /** Returns whether a piano key was pressed. */
  const follow = (e: PointerEvent, pressed: boolean) => {
    const { x, y } = locate(e)
    opening = 0
    if (scene.aim) held = scene.aim(x - 0.5, y - 0.5)
    const onKey = scene.touch?.(Math.floor(x), Math.floor(y), pressed) ?? false
    if (scene.touch) cover.style.cursor = onKey ? "pointer" : ""
    run()
    return pressed && onKey
  }
  let lastKey = "", lastX = NaN, lastY = NaN
  const keyBelow = (x: number, y: number) => `${Math.floor(x / 4)}${y > 28}`
  const press = (e: PointerEvent) => {
    const { x, y } = locate(e)
    lastKey = keyBelow(x, y)
    if (!follow(e, true) && !reduced) ripples.push({ x, y, age: 0 })
  }
  // A finger might be about to scroll, so it only counts once it moves sideways or lifts.
  let touch: { x: number; y: number; sliding: boolean } | null = null
  cover.addEventListener("pointermove", (e) => {
    // Browsers also send this when the page moves under a still pointer.
    if (e.clientX === lastX && e.clientY === lastY) return
    lastX = e.clientX; lastY = e.clientY
    if (e.pointerType === "touch") {
      if (!touch) return
      const across = Math.abs(e.clientX - touch.x)
      touch.sliding ||= across > 8 && across > Math.abs(e.clientY - touch.y)
      if (!touch.sliding) return
    }
    hovering = true
    // Sliding with the button down plays each new key once.
    const { x, y } = locate(e)
    const at = keyBelow(x, y)
    const slid = e.buttons > 0 && at !== lastKey
    lastKey = at
    follow(e, slid)
  })
  cover.addEventListener("pointerdown", (e) => {
    lastX = e.clientX; lastY = e.clientY
    if (e.pointerType === "touch") touch = { x: e.clientX, y: e.clientY, sliding: false }
    else press(e)
  })
  cover.addEventListener("pointerup", (e) => { if (touch && !touch.sliding) press(e) })
  const letGo = (e: PointerEvent) => {
    // Where a finger leaves the sun or moon, it stays until the page scrolls.
    if (e.pointerType !== "touch") held = null
    touch = null
    hovering = false
    scene.release?.()
    run()
  }
  cover.addEventListener("pointerleave", letGo)
  cover.addEventListener("pointercancel", letGo)
  cover.addEventListener("cover:wake", () => { opening = 0; run() })
  cover.addEventListener("cover:play", () => { playing = !reduced; run() })
  cover.addEventListener("cover:stop", () => { playing = false })
}
