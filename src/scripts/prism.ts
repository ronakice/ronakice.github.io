// Draws the brick prism on a 2D canvas. Nothing runs while nothing moves.
import { APEX, BEAM_ROW, PRISM_ROWS, RAINBOW, ROW_H, sceneBricks, type Brick } from "../lib/scene"

interface Live extends Brick {
  /** How far the brick has risen towards you, 0 to 1. */
  z: number
  /** Offset, rotation and their velocities, for when the prism is knocked apart. */
  x: number; y: number; r: number
  vx: number; vy: number; vr: number
  /** Seconds of falling left, then until its turn to go home. It hangs in the air in between. */
  air: number
  wait: number
  /** Where the trip home began, and how much of it is done, 0 to 1. */
  from: [x: number, y: number, r: number] | null
  trip: number
  /** Seconds until the brick lands during the opening build. */
  delay: number
  /** Brightness pulse, 1 to 0, as light passes through. */
  glow: number
  glowDelay: number
  /** Rays lose their colour while the prism is apart: no prism, no rainbow. */
  unlit: boolean
  switchDelay: number
  faces: Faces
  /** What sits on each stud, and to the right. */
  above: (Live | undefined)[]
  right: Live | undefined
}
interface Faces { front: string; top: string; side: string; edge: string; stud: string }

/** Sideways lean of the bricks' depth, in studs. */
const TILT = 0.34
/** Seconds a brick takes to get home. */
const TRIP = 0.45

/** Not in its place in the wall, so it shows all its sides and hides nothing. */
const away = (b: Live) => b.delay > 0 || b.wait > 0 || b.from !== null
/** Coming down onto the bricks below: drawn as part of the wall, so later rows cover its studs. */
const landing = (b: Live) => b.from !== null && Math.abs(b.x) < 0.02 && b.y <= 0

const reduced = matchMedia("(prefers-reduced-motion: reduce)")

const mix = (hex: string, target: number, amount: number) => {
  const n = parseInt(hex.slice(1), 16)
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (target - v) * amount))
  return `rgb(${c.join()})`
}
const shade = (hex: string): Faces => ({
  front: hex, top: mix(hex, 255, 0.28), side: mix(hex, 0, 0.35), edge: mix(hex, 0, 0.42), stud: mix(hex, 255, 0.42),
})

const rayFaces = RAINBOW.map(shade)

function facesFor(b: Brick & { unlit?: boolean }, dark: boolean): Faces {
  if (b.part === "ray" && b.unlit)
    return dark
      ? { front: "#0b2026", top: "#1b3139", side: "#061318", edge: "#3f5a64", stud: "#2f4a54" }
      : { front: "#e9eeef", top: "#f7fafa", side: "#c5d0d4", edge: "#8fa1a8", stud: "#ffffff" }
  if (b.part === "ray") return rayFaces[b.ray]
  if (b.part === "beam")
    return dark
      ? { front: "#e9e9ec", top: "#ffffff", side: "#a9a9b0", edge: "#8a8a92", stud: "#ffffff" }
      : { front: "#ffffff", top: "#ffffff", side: "#cfcfd6", edge: "#5d757e", stud: "#ffffff" }
  // Clear bricks: light enters at the beam and widens towards the right face.
  const across = (b.col + 1 - (APEX - BEAM_ROW - 1)) / (BEAM_ROW * 2)
  const spread = 0.6 + Math.max(0, across) * 5
  const lit = across > -0.05 ? Math.max(0, 1 - Math.abs(b.row - BEAM_ROW) / spread) * 0.55 : 0
  return dark
    ? { front: mix("#0b2026", 255, lit), top: mix("#1b3139", 255, lit), side: mix("#061318", 255, lit * 0.7), edge: "#7f98a1", stud: mix("#2f4a54", 255, lit) }
    : { front: mix("#c6d3d7", 255, lit * 1.6), top: "#f3f7f8", side: "#93a6ad", edge: "#5d757e", stud: "#ffffff" }
}

const isDark = () => document.documentElement.dataset.theme !== "light"

export function mountPrism(root: HTMLElement) {
  const canvas = root.querySelector("canvas")!
  const stage = root.querySelector<HTMLElement>("[data-stage]")!
  const ctx = canvas.getContext("2d")!

  let bricks: Live[] = []
  let cells = new Map<string, Live>()
  let u = 20, ox = 0, oy = 0, W = 0, H = 0
  let pointer: { col: number; row: number } | null = null
  let frame = 0, last = 0
  let built = false
  // On the page that does not exist, the light is out until someone fixes it.
  let dim = root.hasAttribute("data-dim")

  const key = (col: number, row: number) => `${col},${row}`

  function layout() {
    const box = canvas.getBoundingClientRect()
    const stageBox = stage.getBoundingClientRect()
    u = stage.offsetWidth / (PRISM_ROWS * 2)
    const dpr = Math.min(devicePixelRatio || 1, 2)
    W = box.width; H = box.height
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ox = stageBox.left - box.left; oy = stageBox.top - box.top

    const dark = isDark()
    const all = sceneBricks(-ox / u, (W - ox) / u)
    cells = new Map()
    bricks = all.map((b) => ({
      ...b, z: 0, x: 0, y: 0, r: 0, vx: 0, vy: 0, vr: 0, air: 0, wait: 0, from: null, trip: 0, delay: 0,
      glow: 0, glowDelay: 0, unlit: dim, switchDelay: 0,
      faces: facesFor({ ...b, unlit: dim }, dark), above: [], right: undefined,
    }))
    for (const b of bricks) for (let s = 0; s < b.studs; s++) cells.set(key(b.col + s, b.row), b)
    for (const b of bricks) {
      b.above = Array.from({ length: b.studs }, (_, s) => cells.get(key(b.col + s, b.row - 1)))
      b.right = cells.get(key(b.col + b.studs, b.row))
    }
    // Back to front: lower rows first, because each row hides the studs beneath it.
    bricks.sort((a, b) => b.row - a.row || a.col - b.col)
  }

  function drawBrick(b: Live) {
    const { front, top, side, edge, stud } = b.faces
    const w = b.studs * u, h = ROW_H * u
    const dx = TILT * u, dy = 0.42 * u
    const loose = away(b)
    const open = (s: number) => loose || !b.above[s] || away(b.above[s]!)
    ctx.save()
    ctx.translate(ox + (b.col + b.x) * u, oy + (b.row * ROW_H + b.y) * u)
    if (b.r) { ctx.translate(w / 2, h / 2); ctx.rotate(b.r); ctx.translate(-w / 2, -h / 2) }
    if (b.z > 0) {
      // Rising straight towards you: larger around its own centre, over a soft shadow.
      const scale = 1 + b.z * 0.16
      ctx.translate(w / 2, h / 2); ctx.scale(scale, scale); ctx.translate(-w / 2, -h / 2)
      ctx.fillStyle = `rgba(0,0,0,${b.z * 0.3})`
      ctx.fillRect(-u * 0.06, u * 0.06, w + u * 0.12, h + u * 0.1)
    }
    ctx.lineWidth = Math.max(0.6, u * 0.045)
    ctx.lineJoin = "round"
    ctx.strokeStyle = edge

    // Side, unless a neighbour hides it.
    const sideHidden = !loose && b.right && !away(b.right)
    const sd = sideHidden ? 0 : 1
    if (sd > 0.02) {
      const sx = w
      ctx.fillStyle = side
      ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx + dx * sd, -dy * sd); ctx.lineTo(sx + dx * sd, h - dy * sd); ctx.lineTo(sx, h); ctx.closePath()
      ctx.fill(); ctx.stroke()
    }
    // Top and studs, one stud at a time since the row above may cover only half.
    for (let s = 0; s < b.studs; s++) {
      if (!open(s)) continue
      const td = 1
      ctx.fillStyle = top
      ctx.beginPath(); ctx.moveTo(s * u, 0); ctx.lineTo((s + 1) * u, 0); ctx.lineTo((s + 1) * u + dx * td, -dy * td); ctx.lineTo(s * u + dx * td, -dy * td); ctx.closePath()
      ctx.fill(); ctx.stroke()
    }
    for (let s = 0; s < b.studs; s++) {
      if (!open(s)) continue
      const cx = (s + 0.5) * u + dx * 0.5, cy = -dy * 0.5
      const rx = 0.3 * u, ry = 0.13 * u, sh = 0.2 * u
      ctx.fillStyle = front
      ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI); ctx.lineTo(cx - rx, cy - sh); ctx.ellipse(cx, cy - sh, rx, ry, 0, Math.PI, 0, true); ctx.closePath()
      ctx.fill(); ctx.stroke()
      ctx.fillStyle = stud
      ctx.beginPath(); ctx.ellipse(cx, cy - sh, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    }
    ctx.fillStyle = front
    ctx.fillRect(0, 0, w, h)
    const light = Math.max(b.glow * 0.75, b.z * 0.22)
    if (light > 0.01) { ctx.fillStyle = `rgba(255,255,255,${light})`; ctx.fillRect(0, 0, w, h) }
    ctx.strokeRect(0, 0, w, h)
    ctx.restore()
  }

  function draw() {
    ctx.clearRect(0, 0, W, H)
    const front: Live[] = []
    for (const b of bricks) {
      if (b.delay > 0) continue
      if (b.z > 0.02 || (away(b) && !landing(b))) front.push(b)
      else drawBrick(b)
    }
    front.sort((a, b) => a.z - b.z)
    for (const b of front) drawBrick(b)
  }

  function step(dt: number) {
    let moving = false
    const ease = 1 - Math.exp(-dt * 14)
    const settle = (from: number, to: number) => {
      const next = from + (to - from) * ease
      if (Math.abs(to - next) < 0.004) return to
      moving = true
      return next
    }
    for (const b of bricks) {
      if (b.delay > 0) { b.delay -= dt; moving = true; continue }
      // Bricks near the pointer rise and catch the light.
      let z = 0
      if (pointer) {
        const d = Math.hypot(b.col + b.studs / 2 - pointer.col, (b.row + 0.5 - pointer.row) * ROW_H)
        z = Math.max(0, 1 - d / 3) ** 1.5
      }
      b.z = settle(b.z, z)
      if (b.switchDelay > 0) {
        b.switchDelay -= dt; moving = true
        if (b.switchDelay <= 0) {
          b.unlit = !b.unlit
          b.faces = facesFor(b, isDark())
          if (!b.unlit) b.glow = 1
        }
      }
      if (b.glowDelay > 0) {
        b.glowDelay -= dt; moving = true
        if (b.glowDelay <= 0) b.glow = 1
      } else if (b.glow) b.glow = settle(b.glow, 0)
      if (b.wait > 0) {
        b.wait -= dt
        if (b.air > 0) { b.air -= dt; b.vy += 42 * dt }
        else { const drag = Math.exp(-dt * 5); b.vx *= drag; b.vy *= drag; b.vr *= drag }
        b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.vr * dt
        if (b.wait <= 0) { b.from = [b.x, b.y, Math.atan2(Math.sin(b.r), Math.cos(b.r))]; b.trip = 0 }
      } else if (b.from) {
        // First to just above its place, then straight down onto the studs below.
        b.trip += dt / TRIP
        const glide = Math.min(1, b.trip / 0.7), go = glide * glide * (3 - 2 * glide)
        const press = Math.min(1, Math.max(0, (b.trip - 0.7) / 0.3))
        const [x, y, r] = b.from
        b.x = x * (1 - go); b.r = r * (1 - go)
        b.y = y * (1 - go) - 0.8 * go * (1 - press * press)
        if (b.trip >= 1) { b.x = b.y = b.r = 0; b.from = null }
      } else continue
      moving = true
    }
    return moving
  }

  function tick(now: number) {
    const dt = Math.min((now - last) / 1000, 1 / 30)
    last = now
    const moving = step(dt)
    draw()
    frame = moving ? requestAnimationFrame(tick) : 0
  }
  function wake() {
    if (frame) return
    if (reduced.matches) { for (let i = 0; i < 60; i++) step(1 / 20); draw(); return }
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }

  /** The one entrance: the beam is laid, the prism goes up from its base, the rays run out. */
  function build() {
    built = true
    if (reduced.matches) return draw()
    const beam = bricks.filter((b) => b.part === "beam").length || 1
    const start = 0.35
    for (const b of bricks) {
      if (b.part === "beam") b.delay = (1 - (APEX - BEAM_ROW - 3 - b.col) / 2 / beam) * start
      else if (b.part === "prism") b.delay = start + (PRISM_ROWS - 1 - b.row) * 0.03 + Math.random() * 0.04
      else b.delay = start + 0.42 + (b.col - APEX) * 0.022
      b.delay = Math.max(b.delay, 0.001)
      if (b.part !== "beam") { b.y = -1.6; b.from = [0, -1.6, 0]; b.trip = 0.3 }
    }
    wake()
    // Then the light comes on.
    if (!dim) setTimeout(pulse, 1500)
  }

  /** Bricks fly away from the point that was hit, then go home from the lowest row up, so each has something to land on. */
  function knock(col: number, row: number, part: Brick["part"]) {
    if (reduced.matches) return
    const hit: Live[] = []
    for (const b of bricks) {
      if (b.part !== part) continue
      const dx = b.col + b.studs / 2 - col, dy = (b.row + 0.5 - row) * ROW_H
      const d = Math.hypot(dx, dy) + 0.6
      // A hit takes the whole prism, but only the nearby part of the rainbow.
      if (part === "ray" && d > 5.5) continue
      const force = 34 / (1 + d * 0.22)
      b.vx = (dx / d) * force + (Math.random() - 0.5) * 8
      b.vy = (dy / d) * force * 0.6 - 9 - Math.random() * 9
      b.vr = (Math.random() - 0.5) * 14
      b.air = 0.36 + Math.random() * 0.16
      b.from = null
      hit.push(b)
    }
    const base = Math.max(...hit.map((b) => b.row))
    for (const b of hit) b.wait = 0.55 + (base - b.row) * 0.055 + Math.random() * 0.05
    wake()
  }

  /** Colour drains from, or returns to, the rays from the prism outwards. */
  let relight = 0
  function switchRays(unlit: boolean) {
    const lead = unlit ? 0 : (APEX - Math.min(...bricks.map((b) => b.col))) * 0.011
    for (const b of bricks)
      if (b.part === "ray") b.switchDelay = b.unlit === unlit ? 0 : 0.001 + lead + (b.col - APEX) * 0.011
    wake()
  }

  /** A pulse of light along the beam, through the prism and out along every ray. */
  function pulse() {
    if (reduced.matches) return
    const from = Math.min(...bricks.map((b) => b.col))
    for (const b of bricks)
      if (b.part !== "prism" || Math.abs(b.row - BEAM_ROW) < 3) b.glowDelay = 0.001 + (b.col - from) * 0.011
    wake()
  }

  function locate(e: PointerEvent | MouseEvent) {
    const box = canvas.getBoundingClientRect()
    const col = (e.clientX - box.left - ox) / u, row = (e.clientY - box.top - oy) / u / ROW_H
    return { col, row, brick: cells.get(key(Math.floor(col), Math.floor(row))) ?? null }
  }

  root.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return
    const { col, row, brick } = locate(e)
    pointer = { col, row }
    root.style.cursor = brick ? "pointer" : ""
    wake()
  })
  root.addEventListener("pointerleave", () => {
    pointer = null
    wake()
  })
  root.addEventListener("click", (e) => {
    const { col, row, brick } = locate(e)
    if (!brick) return
    if (brick.part === "beam") return pulse()
    knock(col, row, brick.part)
    if (brick.part !== "prism") return
    document.dispatchEvent(new CustomEvent("prism:knock"))
    if (reduced.matches) return
    clearTimeout(relight)
    switchRays(true)
    relight = window.setTimeout(() => { dim = false; switchRays(false); pulse() }, 1750)
  })

  new MutationObserver(() => {
    const dark = isDark()
    for (const b of bricks) b.faces = facesFor(b, dark)
    wake()
  }).observe(document.documentElement, { attributeFilter: ["data-theme"] })

  new ResizeObserver(() => {
    const box = canvas.getBoundingClientRect()
    if (Math.round(box.width) === Math.round(W) && Math.round(box.height) === Math.round(H)) return
    layout()
    built ? draw() : build()
  }).observe(canvas)
}
