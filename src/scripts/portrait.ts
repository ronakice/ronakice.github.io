// Scribbly self-portrait on a plain 2D canvas. The drawing lives in an 800x750
// space centred on the face; everything below is in those units.

type Ctx = CanvasRenderingContext2D
type Point = [x: number, y: number]
type Palette = Record<"base" | "accent" | "lip" | "hair" | "glasses", string> & { weight: number }

const WIDTH = 800
const HEIGHT = 750
const FRAME_MS = 1000 / 24
const { PI, abs, cos, sin, max } = Math
const TAU = PI * 2

// Proportions that carry the likeness.
const FACE_WIDTH = 0.72
const FACE_HEIGHT = 1.18
const HAIR_VOLUME = 130
const BEARD_LENGTH = 1.15

// Where he looks until the pointer has moved: up and left, towards the page.
const REST: Point = [-190, -225]

const DARK: Palette = {
  base: "rgb(245 240 235 / 0.745)",
  accent: "rgb(166 163 155 / 0.686)",
  lip: "rgb(220 150 140 / 0.725)",
  hair: "rgb(180 170 160 / 0.373)",
  glasses: "rgb(215 210 205 / 0.745)",
  weight: 1,
}
const LIGHT: Palette = {
  base: "rgb(45 38 32 / 0.902)",
  accent: "rgb(102 100 95 / 0.667)",
  lip: "rgb(150 85 75 / 0.824)",
  hair: "rgb(40 35 28 / 0.392)",
  glasses: "rgb(45 40 35 / 0.922)",
  weight: 1.4,
}

const MESSAGES = [
  "Welcome to my tiny corner of the web!",
  "I'm the sketchy version of Ronak. Nice to meet you.",
  "RAG is cool, but have you seen my spline curves?",
  "Evaluating LLMs is hard. Drawing them is harder.",
  "My graduation cap is virtual, but my pride is real.",
  "That's a lot of papers. I hope you're using a good retriever.",
  "RankZephyr is my favorite. Don't tell the others.",
  "If you find a typo, it was definitely the 'other' LLM.",
  "Always happy to chat! Just mind the sketchiness.",
  "Did you hear that beat? Oh, it's just my jitter function.",
  "I'm watching you... in a non-creepy, sketchy way.",
  "Stop staring! I'm shy.",
  "The dark side of the Force is strong with this one.",
]

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, max(lo, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const map = (v: number, a: number, b: number, c: number, d: number) => c + ((v - a) / (b - a)) * (d - c)

// p5's noise(): four octaves of value noise, cosine-interpolated, falloff 0.5.
const SIZE = 4095
const lattice = Float32Array.from({ length: SIZE + 1 }, Math.random)
const fade = (t: number) => 0.5 * (1 - cos(t * PI))

function noise(x: number, y = 0, z = 0) {
  x = abs(x); y = abs(y); z = abs(z)
  let xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z)
  let xf = x - xi, yf = y - yi, zf = z - zi
  let total = 0
  let amp = 0.5
  for (let octave = 0; octave < 4; octave++) {
    const fx = fade(xf), fy = fade(yf), fz = fade(zf)
    const at = (i: number) => lerp(lattice[i & SIZE], lattice[(i + 1) & SIZE], fx)
    const o = xi + (yi << 4) + (zi << 8)
    total += amp * lerp(lerp(at(o), at(o + 16), fy), lerp(at(o + 256), at(o + 272), fy), fz)
    amp *= 0.5
    xi <<= 1; xf *= 2; if (xf >= 1) { xi++; xf-- }
    yi <<= 1; yf *= 2; if (yf >= 1) { yi++; yf-- }
    zi <<= 1; zf *= 2; if (zf >= 1) { zi++; zf-- }
  }
  return total
}
/** Noise mapped to -amount..amount. */
const jitter = (amount: number, x: number, y = 0, z = 0) => (noise(x, y, z) * 2 - 1) * amount

/** Catmull-Rom through every point. Each call is its own stroke, so overlaps build up like pen. */
function spline(c: Ctx, pts: Point[], closed = false) {
  const n = pts.length
  if (n < 2) return
  const at = (i: number) => (closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)])
  c.beginPath()
  c.moveTo(pts[0][0], pts[0][1])
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2)
    c.bezierCurveTo(
      p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6,
      p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6,
      p2[0], p2[1],
    )
  }
  if (closed) c.closePath()
  c.stroke()
}

function polygon(c: Ctx, pts: Point[]) {
  c.beginPath()
  for (const [x, y] of pts) c.lineTo(x, y)
  c.closePath()
  c.stroke()
}

function at(c: Ctx, x: number, y: number, draw: () => void) {
  c.save()
  c.translate(x, y)
  draw()
  c.restore()
}

function pen(c: Ctx, color: string, width: number) {
  c.strokeStyle = color
  c.lineWidth = width
}

/** `look` is the gaze target relative to the face centre. */
function drawPortrait(c: Ctx, ink: Palette, t: number, look: Point, nervous: number) {
  const mx = clamp(look[0] * 0.05, -30, 30)
  const my = clamp(look[1] * 0.05, -30, 30)
  const w = ink.weight

  drawHead(c, ink, t, mx, my, nervous)
  for (const side of [-1, 1]) {
    at(c, side * 60 + mx, -30 + my, () => drawEye(c, ink, side < 0 ? t : t + 100, look[0] - side * 60, look[1] + 30, nervous))
  }
  at(c, mx, -30 + my, () => drawGlasses(c, ink, t))
  at(c, mx * 1.2, my * 1.2, () => drawNose(c, ink, t, nervous))
  at(c, mx * 1.1, my * 1.1, () => drawBeard(c, ink, t, nervous))
  at(c, mx * 1.1, 105 + my * 1.1, () => drawMouth(c, ink, t, look[1], nervous))
  at(c, mx * 1.2, 55 + my * 1.2, () => drawMoustache(c, ink, t))
  pen(c, ink.hair, 0.75 * w)
  drawHair(c, ink, t, mx, my)
}

function drawHead(c: Ctx, ink: Palette, t: number, mx: number, my: number, nervous: number) {
  pen(c, ink.base, 1.8 * ink.weight)
  for (let k = 0; k < 3; k++) {
    const pts: Point[] = []
    for (let a = 0; a < TAU; a += 0.1) {
      const r = 170 + jitter(18, cos(a) + 1 + k, sin(a) + 1 + k, t * 0.5) * nervous
      const chin = a > PI / 4 && a < (3 * PI) / 4 ? 1.02 : 1
      pts.push([r * cos(a) * FACE_WIDTH + mx * 0.5, r * sin(a) * FACE_HEIGHT * chin + my * 0.5])
    }
    spline(c, pts, true)
  }
}

function drawEye(c: Ctx, ink: Palette, t: number, dx: number, dy: number, nervous: number) {
  pen(c, ink.base, 1.5 * ink.weight)
  const rim: Point[] = []
  for (let a = 0; a < TAU; a += 0.2) {
    const r = 25 + jitter(2, cos(a) + t, sin(a))
    rim.push([r * cos(a), r * sin(a)])
  }
  spline(c, rim, true)

  const angle = Math.atan2(dy, dx)
  const reach = Math.min(Math.hypot(dx, dy), 20) * 0.5
  pen(c, ink.accent, 1.2 * ink.weight)
  const pupil: Point[] = []
  for (let i = 0; i < 40; i++) {
    const r = map(i, 0, 40, 1, 8)
    const theta = i * 0.8 + t * 2
    pupil.push([
      cos(angle) * reach + r * cos(theta) + jitter(2, i, t * 5) * nervous,
      sin(angle) * reach + r * sin(theta) + jitter(2, i + 100, t * 5) * nervous,
    ])
  }
  spline(c, pupil)
}

function drawGlasses(c: Ctx, ink: Palette, t: number) {
  pen(c, ink.glasses, 1.5 * ink.weight)
  for (let k = 0; k < 6; k++) {
    const s = (v: number) => v + jitter(2, v, k, t)
    polygon(c, [[s(-130 - k), s(-45 - k)], [s(-20 + k), s(-45 - k)], [s(-30 + k), s(40 + k)], [s(-115 - k), s(40 + k)]])
    polygon(c, [[s(20 - k), s(-45 - k)], [s(130 + k), s(-45 - k)], [s(115 + k), s(40 + k)], [s(30 - k), s(40 + k)]])
    polygon(c, [[s(-20), s(-35)], [s(20), s(-35)]])
  }
  c.lineWidth = 1.2
  for (const side of [-1, 1]) {
    c.beginPath()
    c.moveTo(side * 130, -45)
    c.bezierCurveTo(side * 150, -50, side * 170, -30, side * 185, -20)
    c.stroke()
  }
}

function drawNose(c: Ctx, ink: Palette, t: number, nervous: number) {
  pen(c, ink.base, 2.5 * ink.weight)
  const bridge: Point[] = []
  for (let i = 0; i < 50; i++) {
    const hook = i > 40 ? 18 * sin((i - 40) * 0.5) : 0
    bridge.push([
      lerp(0, -10, i / 50) + jitter(5, i * 0.2, t) * nervous + hook,
      lerp(-30, 45, i / 50) + jitter(2, i * 0.2 + 10, t),
    ])
  }
  spline(c, bridge)

  c.lineWidth = 1.8 * ink.weight
  const nostril: Point[] = []
  for (let i = 0; i < 20; i++) {
    nostril.push([lerp(5, 25, i / 20) + jitter(3, i * 0.5, t), 45 + sin((i / 20) * PI) * 10])
  }
  spline(c, nostril)
}

function drawBeard(c: Ctx, ink: Palette, t: number, nervous: number) {
  pen(c, ink.base, 0.75 * ink.weight)
  for (let b = 0; b < 55; b++) {
    const pts: Point[] = []
    for (let a = -0.35; a <= PI + 0.35; a += 0.05) {
      const thick = map(sin(a), 0, 1, 18, 85)
      const r = 170 * BEARD_LENGTH + map(noise(a * 3, b * 0.15, t), 0, 1, -thick, thick * 0.6)
      const y = r * sin(a) * FACE_HEIGHT
      // The cheek line: the beard starts higher at the sideburns.
      if (y > map(abs(cos(a)), 0, 1, 70, -20)) {
        pts.push([r * cos(a) * FACE_WIDTH + jitter(2, a * 10, b) * nervous, y])
      }
    }
    spline(c, pts)
  }
}

function drawMouth(c: Ctx, ink: Palette, t: number, lookY: number, nervous: number) {
  c.strokeStyle = ink.lip
  // Pointer high: the corners lift into a smile. Low: they drop.
  const curve = map(clamp(lookY + HEIGHT / 2, 0, 600), 0, 600, -0.4, 0.4)
  for (let l = 0; l < 3; l++) {
    c.lineWidth = (1.5 + l * 0.5) * ink.weight
    const pts: Point[] = []
    for (let x = -40; x <= 40; x += 5) {
      const bow = abs(x) < 10 ? 3 * (1 - abs(x) / 10) : 0
      const n = jitter(2, x * 0.1, l, t) * nervous
      pts.push([x + n, x * x * 0.015 * curve - 2 + l + bow + n])
    }
    spline(c, pts)
  }
  for (let l = 0; l < 3; l++) {
    c.lineWidth = (2 + l * 0.5) * ink.weight
    const pts: Point[] = []
    for (let x = -35; x <= 35; x += 5) {
      const n = jitter(2, x * 0.1, l + 10, t) * nervous
      pts.push([x + n, x * x * 0.025 * curve + 8 + l + n])
    }
    spline(c, pts)
  }
}

function drawMoustache(c: Ctx, ink: Palette, t: number) {
  pen(c, ink.base, ink.weight)
  for (const side of [-1, 1]) {
    for (let s = 0; s < 15; s++) {
      const pts: Point[] = []
      for (let i = 0; i <= 40; i++) {
        const u = i / 40
        const curl = max(0, u * 2 - 1)
        const x = side * (150 * u - curl ** 2 * 20)
        const y = u < 0.5 ? u * 60 : 30 - curl ** 2.5 * 120
        pts.push([x + jitter(4, i, s, t), y + jitter(4, i + 10, s, t) + s * 1.5])
      }
      spline(c, pts)
    }
  }
}

function drawHair(c: Ctx, ink: Palette, t: number, mx: number, my: number) {
  const start = PI - 1
  const end = TAU + 1.2
  for (let j = 0; j < 38; j++) {
    const pts: Point[] = []
    for (let a = start; a <= end; a += 0.1) {
      const left = max(0, 1 - (a - start) / 1.2)
      const right = max(0, 1 - (end - a) / 1.2)
      let r = 150 + map(noise(a * 2, t + j * 10), 0, 1, -25, HAIR_VOLUME)
      if (a > PI * 1.2 && a < PI * 1.8) r += 25
      r += max(left, right) ** 1.5 * (50 + j * 1.3)
      let x = r * cos(a) * 0.82 + mx * 0.2
      let y = r * sin(a) * 1.08 + my * 0.2
      // The ends flick outwards and down.
      if (left > 0.3) { x -= left * 25; y += left * 15 }
      if (right > 0.3) { x += right * 25; y += right * 15 }
      pts.push([x, y])
    }
    spline(c, pts)
  }

  c.lineWidth = 0.5 * ink.weight
  for (let k = 0; k < 7; k++) {
    const pts: Point[] = []
    for (let i = 0; i < 22; i++) {
      const u = i / 22
      pts.push([
        map(k, 0, 6, -70, 70) + sin(u * 2.8 + t + k) * 14 + mx * 0.1,
        -185 - u * 55 + noise(k, i * 0.2, t) * 28 + my * 0.1,
      ])
    }
    spline(c, pts)
  }
}

/** Deals every message once before any comes round again. */
function messageDeck() {
  let deck: string[] = []
  let last = ""
  return () => {
    if (!deck.length) deck = MESSAGES.filter((m) => m !== last)
    last = deck.splice(Math.floor(Math.random() * deck.length), 1)[0]
    return last
  }
}

export function mountPortrait(root: HTMLElement) {
  const button = root.querySelector("button")
  const canvas = root.querySelector("canvas")
  const line = root.querySelector<HTMLElement>("[aria-live]")
  const c = canvas?.getContext("2d")
  if (!button || !canvas || !line || !c) return

  const still = matchMedia("(prefers-reduced-motion: reduce)")
  let pointer: { x: number; y: number } | null = null
  let nervous = 1
  let look: Point = [...REST]
  let t = 0.02
  let onScreen = false
  let raf = 0
  let lastFrame = 0

  function draw(target: Point) {
    const { clientWidth, clientHeight } = canvas!
    const dpr = Math.min(devicePixelRatio || 1, 3)
    const w = Math.round(clientWidth * dpr)
    const h = Math.round(clientHeight * dpr)
    if (canvas!.width !== w || canvas!.height !== h) {
      canvas!.width = w
      canvas!.height = h
    }
    c!.setTransform(1, 0, 0, 1, 0, 0)
    c!.clearRect(0, 0, w, h)
    c!.setTransform(w / WIDTH, 0, 0, h / HEIGHT, w / 2, h / 2)
    c!.lineJoin = c!.lineCap = "round"
    const ink = document.documentElement.dataset.theme !== "light" ? DARK : LIGHT
    drawPortrait(c!, ink, t, target, nervous)
  }

  // Near the face this tracks the pointer one to one; further out it eases towards
  // a limit, so his gaze keeps moving right across the window.
  function gaze(): Point {
    if (!pointer) return REST
    const box = canvas!.getBoundingClientRect()
    const soften = (d: number) => (600 * d) / (abs(d) + 0.75 * box.width)
    return [soften(pointer.x - box.left - box.width / 2), soften(pointer.y - box.top - box.height / 2)]
  }

  function frame(now: number) {
    raf = requestAnimationFrame(frame)
    const elapsed = now - lastFrame
    if (elapsed < FRAME_MS) return
    // Carry the remainder so the average holds at 24fps on any refresh rate.
    lastFrame = now - (elapsed % FRAME_MS)
    t += 0.02
    const target = gaze()
    look = [lerp(look[0], target[0], 0.4), lerp(look[1], target[1], 0.4)]
    draw(look)
  }

  const onMove = (e: PointerEvent) => { pointer = { x: e.clientX, y: e.clientY } }
  const onDown = (e: PointerEvent) => { onMove(e); nervous = 5 }
  const onUp = () => { nervous = 1 }

  // Everything that costs anything, listeners included, exists only while running.
  function update() {
    const run = onScreen && !document.hidden && !still.matches
    if (run && !raf) {
      addEventListener("pointermove", onMove, { passive: true })
      addEventListener("pointerdown", onDown, { passive: true })
      addEventListener("pointerup", onUp)
      addEventListener("pointercancel", onUp)
      raf = requestAnimationFrame(frame)
    } else if (!run && raf) {
      cancelAnimationFrame(raf)
      raf = 0
      nervous = 1
      removeEventListener("pointermove", onMove)
      removeEventListener("pointerdown", onDown)
      removeEventListener("pointerup", onUp)
      removeEventListener("pointercancel", onUp)
    }
  }

  const redraw = () => { if (!raf) draw(look) }
  new MutationObserver(redraw).observe(document.documentElement, { attributeFilter: ["data-theme"] })
  new IntersectionObserver((entries) => {
    onScreen = entries[entries.length - 1].isIntersecting
    update()
  }).observe(canvas)
  document.addEventListener("visibilitychange", update)
  still.addEventListener("change", update)

  const nextMessage = messageDeck()
  button.addEventListener("click", () => { line.textContent = nextMessage() })
  button.disabled = false
  redraw()
}
