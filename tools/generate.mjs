// Builds the still picture of Neon Horizon and the tables its shader reads.
// Run: node tools/generate.mjs                    writes hooks/still.ts and the tables in hooks/scene.ts
//      node tools/generate.mjs --preview <file>   also writes the bare SVG for a look in a browser
//      --no-write                                 writes only the preview
//      --tables                                   prints the shader's tables
// Everything here is drawn by this script from random numbers with a fixed seed: no picture, font, logo or name of
// anyone's. The signs carry a made-up script, and the advertising panels abstract shapes.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const ARGS = process.argv.slice(2)
const W = 1600
const H = 1000
// Where the water begins: what stands lower is under it.
const SHORE = 944
// How much darker the whole picture is than it is drawn: a share of black laid over everything, 0 for none. The one
// number to turn for a darker or a lighter backdrop; nothing of the drawing changes with it.
const DIM = 0.2

const INK = {
  cyan: '#00F0FF',
  teal: '#37D6C4',
  pale: '#C8FBFF',
  yellow: '#FCEE0A',
  warm: '#F5D76E',
  magenta: '#F0389E',
  violet: '#9A5CF5',
  blue: '#4F7DFF',
}
const TONES = Object.keys(INK)
const DARK = '#070A12'

function mulberry32(a) {
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rnd = mulberry32(4711)
const R = (a, b) => a + (b - a) * rnd()
const RI = (a, b) => Math.floor(R(a, b + 1))
const chance = p => rnd() < p
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
/** One of a list of [value, weight]. */
const pick = list => {
  let at = rnd() * list.reduce((sum, [, weight]) => sum + weight, 0)
  for (const [value, weight] of list) {
    at -= weight
    if (at < 0) return value
  }
  return list[0][0]
}
/** A number to one decimal, without a leading zero. */
const f = n => {
  const s = (Math.round(n * 10) / 10).toString()
  return s.startsWith('0.') ? s.slice(1) : s.startsWith('-0.') ? '-' + s.slice(2) : s
}
const f0 = n => Math.round(n).toString()
const box = (x, y, w, h) => `M${f(x)} ${f(y)}h${f(w)}v${f(h)}h${f(-w)}z`
/** Paths gathered by a key, one tag each in the end. */
const bag = () => {
  const held = {}
  const add = (key, d) => {
    held[key] = (held[key] ?? '') + d
  }
  add.of = key => held[key] ?? ''
  add.keys = () => Object.keys(held)
  return add
}

// What the panels, the signs, the strips and the lit fronts are colored: magenta and violet are as much the city's
// colors as cyan, and yellow is the accent that is never missing.
const AD_INKS = [['cyan', 3], ['teal', 1], ['yellow', 6], ['magenta', 6], ['violet', 5], ['blue', 2]]
const SIGN_INKS = [['cyan', 3], ['yellow', 3], ['magenta', 4], ['violet', 2]]
const STRIP_INKS = [['cyan', 4], ['yellow', 3], ['magenta', 4], ['violet', 3], ['blue', 2]]
const WINDOW_INKS = [['cyan', 34], ['pale', 12], ['warm', 30], ['yellow', 5], ['magenta', 8], ['violet', 7], ['blue', 4]]
const FRONT_INKS = [['cyan', 3], ['magenta', 4], ['violet', 4], ['blue', 3], ['warm', 2]]

// The picture is a wide view of a whole city: six layers of towers one behind another, small and many, running on
// across the middle, where they stand lower. It fills about the lower half of what a wide, low window shows.
// The picture is made for a wide, low window with a panel at each side, as well as for a plain one. Such a window
// shows the picture's lower two thirds only (it is fitted to the window's width and kept at its bottom edge), and of
// those only two strips beside the column of text: about x 240 to 530 at the left and 960 to 1250 at the right, or
// 1140 to 1600 where the right panel is shut. So nothing stands higher than about 640, and what the eye should find
// stands in those strips: the tall tower and the station at the left, the bridge, the tower with the column of light
// and a hologram at the right.
// The two sides are not alike. The left stands higher and begins nearer the middle; the right is a little lower,
// behind the bridge.
const LEAN = { left: { rise: 1.14, from: -0.04 }, right: { rise: 1, from: 0 } }
/** How high the skyline stands at x, from the bottom: low in the middle, rising to both sides. */
function profile(x, { base, rise, from, pow }) {
  const lean = x < W / 2 ? LEAN.left : LEAN.right
  const e = Math.abs(x - W / 2) / (W / 2)
  const start = clamp(from + lean.from, 0, 0.9)
  const t = clamp((e - start) / (1 - start), 0, 1)
  return base + rise * lean.rise * Math.pow(t, pow)
}
const side = x => Math.abs(x - W / 2)

const LAYERS = {
  far2: { base: 232, rise: 150, from: 0, pow: 1.2, w: [13, 28], gap: 0, jit: [0.74, 1.16], fill: '#16303B', cap: 430 },
  far: { base: 192, rise: 168, from: 0, pow: 1.2, w: [12, 28], gap: 0, jit: [0.72, 1.18], fill: '#12232F', cap: 410 },
  mid: { base: 152, rise: 188, from: 0.03, pow: 1.15, w: [14, 32], gap: 0.15, jit: [0.7, 1.2], fill: '#0C1622', cap: 390 },
  mid2: { base: 122, rise: 208, from: 0.05, pow: 1.12, w: [16, 38], gap: 0.2, jit: [0.66, 1.2], fill: '#0A111B', cap: 370 },
  fore: { base: 96, rise: 228, from: 0.08, pow: 1.1, w: [20, 46], gap: 0.3, jit: [0.6, 1.2], fill: '#080C16', cap: 355 },
  near: { base: 70, rise: 250, from: 0.1, pow: 1.1, w: [26, 60], gap: 0.45, jit: [0.55, 1.16], fill: '#05070B', cap: 340 },
}

/** One layer's buildings, each a list of blocks { x, w, top } (top from the bottom) and a few extras. */
function buildings(name) {
  const spec = LAYERS[name]
  const list = []
  let x = -30
  while (x < W + 30) {
    const w = R(spec.w[0], spec.w[1])
    const mid = x + w / 2
    let top = profile(mid, spec) * R(spec.jit[0], spec.jit[1])
    // A few towers stand out.
    if (chance(0.18)) top *= R(1.12, 1.34)
    top = Math.min(top, spec.cap)
    const b = { x, w, top, blocks: [{ x, w, top }], slant: null, antenna: null, round: 0, gate: false }
    // The layer furthest back keeps to plain blocks and slanted roofs: it is seen as an outline only.
    const kind = name === 'far2' ? 0.46 + rnd() * 0.54 : rnd()
    if (kind < 0.1 && w > 18) {
      // Tiers: two or three blocks, each narrower than the one beneath and set in its middle.
      let tw = w
      let tt = top
      for (let tier = RI(2, 3); tier > 0; tier--) {
        tw *= R(0.58, 0.74)
        tt = Math.min(tt + top * R(0.07, 0.15), spec.cap + 50)
        b.blocks.push({ x: x + (w - tw) / 2, w: tw, top: tt })
      }
    } else if (kind < 0.18 && w > 18 && name !== 'far' && name !== 'far2') {
      // A round tower: its top is a low dome.
      b.round = Math.min(w / 2, R(6, 11))
    } else if (kind < 0.25 && w > 34 && top > 150 && (name === 'fore' || name === 'near')) {
      // A gate: two legs and a block across their tops, with the open air between.
      const leg = w * R(0.26, 0.33)
      const deep = top * R(0.24, 0.36)
      b.gate = true
      b.blocks = [{ x, w: leg, top }, { x: x + w - leg, w: leg, top }, { x, w, top, bottom: top - deep }]
    } else if (kind < 0.46 && w > 15) {
      // A narrower block on top, and sometimes one more on that.
      const uw = w * R(0.45, 0.72)
      const ux = x + R(0, w - uw)
      const ut = Math.min(top + top * R(0.1, 0.26), spec.cap + 30)
      b.blocks.push({ x: ux, w: uw, top: ut })
      if (chance(0.5)) {
        const vw = uw * R(0.35, 0.6)
        b.blocks.push({ x: ux + R(0, uw - vw), w: vw, top: Math.min(ut + top * R(0.05, 0.14), spec.cap + 50) })
      }
    } else if (kind < 0.6) {
      // A slanted roof: one corner higher, sometimes much higher.
      b.slant = { rise: chance(0.3) ? R(18, 30) : R(5, 15), left: chance(0.5) }
    }
    if (chance(name === 'far' || name === 'far2' ? 0.12 : 0.36)) {
      const last = b.blocks[b.blocks.length - 1]
      b.antenna = { x: last.x + last.w * R(0.25, 0.75), from: last.top, len: R(8, name === 'near' ? 40 : 24) }
    }
    list.push(b)
    x += w + (chance(spec.gap) ? R(2, name === 'near' ? 13 : 6) : 0)
  }
  return list
}

/**
 * The outline of all the blocks that stand on the ground, as one line from left to right: up to each roof, along
 * it, and on. It says in a third of the characters what a box for every block says.
 */
function skyline(list) {
  const blocks = list.flatMap(b => b.blocks.filter(k => !k.bottom)).map(k => ({ from: Math.round(k.x), to: Math.round(k.x + k.w), top: Math.round(k.top) }))
  const cuts = [...new Set(blocks.flatMap(k => [k.from, k.to]))].sort((one, other) => one - other)
  let d = `M${cuts[0]} ${H}`
  let high = 0
  for (let i = 0; i + 1 < cuts.length; i++) {
    const at = (cuts[i] + cuts[i + 1]) / 2
    let top = 0
    for (const k of blocks) if (k.from < at && at < k.to && k.top > top) top = k.top
    if (top !== high) {
      d += `H${cuts[i]}V${H - top}`
      high = top
    }
  }
  return d + `H${cuts[cuts.length - 1]}V${H}z`
}

function silhouette(list) {
  let d = skyline(list)
  for (const b of list) {
    for (const k of b.blocks) {
      // A block that does not stand on the ground is drawn by itself; all the others make the skyline below.
      if (k.bottom) d += `M${f0(k.x)} ${f0(H - k.bottom)}V${f0(H - k.top)}h${f0(k.w)}V${f0(H - k.bottom)}z`
    }
    if (b.round) {
      const k = b.blocks[0]
      d += `M${f0(k.x)} ${f0(H - k.top)}a${f(k.w / 2)} ${f(b.round)} 0 0 1 ${f0(k.w)} 0z`
    }
    if (b.slant) {
      const k = b.blocks[0]
      const y = Math.round(H - k.top)
      d += b.slant.left
        ? `M${f0(k.x)} ${y}v${f0(-b.slant.rise)}l${f0(k.w)} ${f0(b.slant.rise)}z`
        : `M${f0(k.x)} ${y}l${f0(k.w)} ${f0(-b.slant.rise)}v${f0(b.slant.rise)}z`
    }
    if (b.antenna) {
      d += `M${f(b.antenna.x - 0.6)} ${f0(H - b.antenna.from)}v${f0(-b.antenna.len)}h1.2v${f0(b.antenna.len)}z`
    }
  }
  return d
}

// Windows are dashed lines: one stroke per lit run of a floor, the dashes its windows.
const WINDOWS = {
  mid2: { sw: 1.3, on: 1.4, off: 1.8, floor: 4.9, lit: 0.11, pad: 2.5, n: f0, glow: 0.5 },
  fore: { sw: 1.6, on: 1.8, off: 2, floor: 5.8, lit: 0.2, pad: 3, n: f0, glow: 0.64 },
  near: { sw: 1.9, on: 2.1, off: 2.3, floor: 6.8, lit: 0.19, pad: 3.5, n: f0, glow: 0.76 },
}
const lit = bag()
// Ribs and bands: whole fronts lined with light, dimmer than windows.
const ribs = bag()

// The layer that stands before each: its towers hide the lower floors, which are then not drawn at all.
const BEFORE = { far2: 'far', far: 'mid', mid: 'mid2', mid2: 'fore', fore: 'near' }

function windows(name, list) {
  const s = WINDOWS[name]
  const period = s.on + s.off
  const before = BEFORE[name] ? LAYERS[BEFORE[name]] : null
  for (const b of list) {
    // Each building leans to one color.
    const tone = pick(WINDOW_INKS)
    const busy = R(0.6, 1.6)
    const front = name === 'mid2' ? 'rows' : pick([['rows', 72], ['bands', 13], ['ribs', 15]])
    // A lined front is in a color of its own, a neon one more often than not.
    const lined = pick(FRONT_INKS)
    for (const k of b.blocks) {
      // Nothing is drawn under the water, nor where the towers in front stand.
      const foot = Math.min(SHORE - 6, H - (k.bottom ?? 0) - s.pad, H - (before ? profile(k.x + k.w / 2, before) * 0.72 : 0))
      if (front === 'bands' && k.w > 14) {
        // A striped front: a line of light every other floor.
        for (let y = H - k.top + s.pad + 2; y < foot; y += s.floor * 2) {
          ribs(`${name}-${lined}-h`, `M${f0(k.x + 2.5)} ${s.n(y)}h${f0(k.w - 5)}`)
        }
        continue
      }
      if (front === 'ribs' && k.w > 14) {
        // A ribbed front: thin lines of light from the roof down.
        const step = R(4.2, 6.5)
        const down = Math.min(foot - (H - k.top) - 6, k.top * R(0.5, 0.95))
        for (let x = k.x + 3; x < k.x + k.w - 2 && down > 10; x += step) {
          ribs(`${name}-${lined}-v`, `M${f(x)} ${f0(H - k.top + 4)}v${f0(down)}`)
        }
      }
      const cols = Math.floor((k.w - 2 * s.pad + s.off) / period)
      const y0 = H - k.top + s.pad + s.sw
      const floors = Math.floor((foot - y0) / s.floor)
      if (cols < 2 || floors < 1) continue
      const left = k.x + (k.w - (cols * period - s.off)) / 2
      const other = () => `${name}-${chance(0.14) ? (tone === 'cyan' ? 'warm' : 'cyan') : tone}`
      // Lit windows come in groups, as floors and rooms in use do, with dark front between them: no even rows of
      // dots from roof to ground.
      const share = (s.lit / 0.24) * busy * (front === 'ribs' ? 0.45 : 1)
      const groups = Math.min(7, Math.round(((cols * floors) / 58) * share) + (chance(0.5) ? 1 : 0))
      for (let g = 0; g < groups; g++) {
        const wide = RI(2, Math.max(2, Math.min(cols, 10)))
        const deep = Math.min(floors, RI(2, Math.max(2, Math.min(floors, 9))))
        const col = RI(0, cols - wide)
        const row = RI(0, floors - deep)
        const key = other()
        for (let r = row; r < row + deep; r++) {
          // A dark floor within the group now and then, and a ragged edge.
          if (chance(0.16)) continue
          let c = col + (chance(0.3) ? RI(0, 1) : 0)
          const end = col + wide - (chance(0.3) ? RI(0, 1) : 0)
          while (c < end) {
            // Most rows of a group are lit from end to end; some have a gap.
            const run = chance(0.62) ? end - c : RI(1, end - c)
            lit(key, `M${s.n(left + c * period)} ${s.n(y0 + r * s.floor)}h${f(run * period - s.off)}`)
            c += run + RI(1, 2)
          }
        }
      }
      // A few single lit windows elsewhere.
      for (let n = Math.round(floors * 0.12 * share); n > 0; n--) {
        lit(other(), `M${s.n(left + RI(0, cols - 1) * period)} ${s.n(y0 + RI(0, floors - 1) * s.floor)}h${f(s.on)}`)
      }
    }
  }
}

// The three layers furthest back are too small and too many to draw a stroke for each lit floor. Their windows are a
// patterned fill: three tiles of lit windows in groups, each wider and taller than a tower, so that every tower shows
// another part of a tile and no two look alike. The fill is laid on each tower from its roof down to where the
// towers before it hide it.
const TILE = { w: 46, h: 58, col: 2.7, row: 4.3 }
function tile(id) {
  // Each group is a few rows of lit windows; each row is one dashed stroke.
  const by = bag()
  for (let g = 0; g < 10; g++) {
    const tone = pick([['cyan', 44], ['warm', 34], ['pale', 10], ['magenta', 6], ['violet', 6]])
    const col = RI(0, 12)
    const row = RI(0, 10)
    for (let r = row; r < row + RI(1, 4); r++) {
      if (chance(0.2)) continue
      const from = col + (chance(0.3) ? 1 : 0)
      by(tone, `M${f(from * TILE.col)} ${f(((r * TILE.row) % TILE.h) + 1)}h${f(RI(2, 5) * TILE.col - 1.3)}`)
    }
  }
  return `<pattern id="${id}" width="${TILE.w}" height="${TILE.h}" patternUnits="userSpaceOnUse">${by.keys().map(tone => `<path d="${by.of(tone)}" fill="none" stroke="${INK[tone]}" stroke-width="1.5" stroke-dasharray="1.4 1.3"/>`).join('')}</pattern>`
}
const TILES = [0, 1, 2].map(k => tile(`n-tile-${k}`))
// The same tiles drawn smaller, for the layers further off.
const tilesAt = (name, scale) => [0, 1, 2].map(k => `<pattern id="n-tile-${k}-${name}" href="#n-tile-${k}" patternTransform="scale(${scale})"/>`).join('')
/** A far layer's windows: the part of each tower that shows, filled with one of the tiles. */
function tiled(name, list, strength, suffix) {
  const before = LAYERS[BEFORE[name]]
  const by = ['', '', '']
  for (const b of list) {
    const k = RI(0, 2)
    for (const block of b.blocks) {
      const down = block.top - profile(block.x + block.w / 2, before) * 0.7
      if (down > 6 && block.w > 5) by[k] += `M${f0(block.x + 1.5)} ${f0(H - block.top + 2)}h${f0(block.w - 3)}v${f0(down)}h${f0(-(block.w - 3))}z`
    }
  }
  return `<g opacity="${strength}">${by.map((d, k) => tag(d, `fill="url(#n-tile-${k}${suffix})"`)).join('')}</g>`
}

// Glyphs: a made-up script. Each is three or four strokes between the points of a 3 by 4 grid, sometimes with a dot.
function glyph(x, y, gw, gh) {
  const px = i => x + (i * gw) / 2
  const py = j => y + (j * gh) / 3
  let d = ''
  const n = RI(3, 4)
  let ci = RI(0, 2)
  let cj = RI(0, 3)
  for (let s = 0; s < n; s++) {
    // Start anew now and then, so a glyph is two parts.
    if (s > 0 && chance(0.35)) {
      ci = RI(0, 2)
      cj = RI(0, 3)
    }
    let ni = ci
    let nj = cj
    for (let tries = 0; tries < 8 && ni === ci && nj === cj; tries++) {
      const way = rnd()
      if (way < 0.4) nj = clamp(cj + (chance(0.5) ? 1 : -1) * RI(1, 3), 0, 3)
      else if (way < 0.8) ni = clamp(ci + (chance(0.5) ? 1 : -1) * RI(1, 2), 0, 2)
      else {
        ni = clamp(ci + (chance(0.5) ? 1 : -1), 0, 2)
        nj = clamp(cj + (chance(0.5) ? 1 : -1), 0, 3)
      }
    }
    d += `M${f(px(ci))} ${f(py(cj))}L${f(px(ni))} ${f(py(nj))}`
    ci = ni
    cj = nj
  }
  if (chance(0.3)) d += `M${f(px(RI(0, 2)))} ${f(py(RI(0, 3)))}h.1`
  return d
}

/** A sign: a dark box with a neon border and glyphs. `tall` stacks the glyphs. */
function sign(x, top, count, gw, tall, tone) {
  const gh = gw * 1.35
  const pad = gw * 0.45
  const gap = gw * 0.42
  const w = tall ? gw + 2 * pad : count * gw + (count - 1) * gap + 2 * pad
  const h = tall ? count * gh + (count - 1) * gap + 2 * pad : gh + 2 * pad
  const y = H - top
  let glyphs = ''
  for (let i = 0; i < count; i++) {
    glyphs += tall ? glyph(x + pad, y + pad + i * (gh + gap), gw, gh) : glyph(x + pad + i * (gw + gap), y + pad, gw, gh)
  }
  return { x, y, w, h, tone, glyphs, box: box(x, y, w, h) }
}

/**
 * What an advertising panel shows: a field of pattern, as a screen that plays an advertisement does, not a sign with
 * one picture on it. Stripes, hatching, rows of dots, lines and blocks of the made-up script. `plain` keeps to what
 * still reads from far away. It answers a filled path, a stroked one with its width, and rows of square dots with
 * their size.
 */
function motif(x, y, w, h, plain = false) {
  const m = Math.min(w, h)
  const p = m * 0.12
  // Two weights of stroke and two sizes of dot, no more: every weight and size is a tag of its own in the picture.
  let sw = m > 30 ? 2.2 : 1.3
  const dot = m > 30 ? 2.6 : 1.6
  const left = x + p
  const top = y + p
  const iw = w - 2 * p
  const ih = h - 2 * p
  let fill = ''
  let line = ''
  let rows = ''
  /** Lines of writing: strokes of uneven length, one under another, as far down as there is room. */
  const writing = (fromY, most) => {
    const gap = sw * 3
    for (let i = 0; i < most && fromY + i * gap < top + ih; i++) {
      let at = left
      while (at < left + iw - sw * 2) {
        const run = Math.min(R(iw * 0.15, iw * 0.6), left + iw - at)
        line += `M${f(at)} ${f(fromY + i * gap)}h${f(run)}`
        at += run + sw * R(2, 3.5)
        if (chance(0.35)) break
      }
    }
  }
  /** Rows of square dots, each row some runs of them. */
  const period = dot * 1.8
  const cols = Math.max(2, Math.floor((iw + dot * 0.8) / period))
  const dots = (c, run, yy) => {
    rows += `M${f(left + c * period)} ${f(yy)}h${f(run * period - dot * 0.8)}`
  }
  const kind = pick(
    plain
      ? [['bands', 4], ['matrix', 5], ['halftone', 4], ['split', 2], ['writing', 2]]
      : [['bands', 3], ['bars', 3], ['hatch', 3], ['matrix', 4], ['halftone', 3], ['script', 4], ['glyph', 3], ['split', 2], ['zigzag', 2], ['frame', 3], ['writing', 3]],
  )
  if (kind === 'bands') {
    // Bands across the field, of uneven depth, some cut short.
    let yy = top
    while (yy < top + ih - 1) {
      const t = Math.min(R(ih * 0.03, ih * 0.12), top + ih - yy)
      const part = rnd()
      const bw = part < 0.65 ? iw : iw * R(0.3, 0.8)
      fill += box(part < 0.85 ? left : left + iw - bw, yy, bw, t)
      yy += t + R(ih * 0.03, ih * 0.09)
    }
  } else if (kind === 'bars') {
    // Upright bars of uneven width, all of one height, with writing beneath.
    const tall = ih * R(0.55, 0.75)
    let xx = left
    while (xx < left + iw - 0.8) {
      const t = Math.min(R(iw * 0.03, iw * 0.13), left + iw - xx)
      fill += box(xx, top, t, tall)
      xx += t + R(iw * 0.03, iw * 0.08)
    }
    writing(top + tall + sw * 2.4, 3)
  } else if (kind === 'hatch') {
    // Slanted lines across the whole field, a few left out.
    const step = m * R(0.13, 0.2)
    const up = chance(0.5)
    for (let c = -ih + step; c < iw; c += step) {
      const x0 = Math.max(c, 0)
      const y0 = Math.max(-c, 0)
      const x1 = Math.min(iw, c + ih)
      const y1 = Math.min(ih, iw - c)
      if (x1 - x0 < 2 || chance(0.15)) continue
      line += up
        ? `M${f(left + x0)} ${f(top + ih - y0)}L${f(left + x1)} ${f(top + ih - y1)}`
        : `M${f(left + x0)} ${f(top + y0)}L${f(left + x1)} ${f(top + y1)}`
    }
  } else if (kind === 'matrix') {
    // A screen of dots, with gaps.
    for (let yy = top + dot / 2; yy < top + ih; yy += dot * 1.9) {
      if (chance(0.18)) continue
      let c = chance(0.5) ? 0 : RI(0, cols - 1)
      while (c < cols) {
        const run = RI(1, cols - c)
        dots(c, run, yy)
        c += run + RI(1, 3)
      }
    }
  } else if (kind === 'halftone') {
    // Dots that thin out from one end of the field to the other.
    const n = Math.max(2, Math.floor(ih / (dot * 1.9)))
    const grow = chance(0.5)
    const right = chance(0.5)
    for (let i = 0; i < n; i++) {
      const run = Math.max(1, Math.round((cols * (grow ? i + 1 : n - i)) / n))
      dots(right ? cols - run : 0, run, top + dot / 2 + i * dot * 1.9)
    }
  } else if (kind === 'script') {
    // A block of the made-up script, in rows.
    const gw = clamp(iw * 0.2, 4.5, 11)
    const gh = gw * 1.35
    sw = gw < 8 ? 1.3 : 2.2
    const across = Math.max(1, Math.floor((iw + gw * 0.5) / (gw * 1.5)))
    const down = Math.min(Math.max(1, Math.floor((ih + gh * 0.4) / (gh * 1.4))), Math.ceil(10 / across))
    for (let i = 0; i < down; i++) {
      for (let j = 0; j < across; j++) {
        if (chance(0.82)) line += glyph(left + j * gw * 1.5, top + i * gh * 1.4, gw, gh)
      }
    }
  } else if (kind === 'glyph') {
    // One glyph, large, with writing beneath.
    const gw = Math.min(iw * 0.62, ih * 0.4)
    const gh = gw * 1.35
    line += glyph(x + (w - gw) / 2, top + ih * 0.04, gw, gh)
    writing(top + gh + ih * 0.16, 3)
  } else if (kind === 'split') {
    // The field cut on a slant, one half dark, with writing in the other.
    fill += chance(0.5)
      ? `M${f(x)} ${f(y + h)}L${f(x + w)} ${f(y + h * R(0.3, 0.6))}V${f(y + h)}z`
      : `M${f(x)} ${f(y + h * R(0.3, 0.6))}L${f(x + w)} ${f(y + h)}H${f(x)}z`
    writing(top + sw, 2)
  } else if (kind === 'zigzag') {
    const n = RI(3, 5)
    const teeth = RI(4, 7)
    for (let r = 0; r < n; r++) {
      const cy = top + ih * (0.14 + (0.72 * r) / (n - 1))
      line += `M${f(left)} ${f(cy)}`
      for (let i = 1; i <= teeth; i++) line += `L${f(left + (iw * i) / teeth)} ${f(cy + (i % 2 ? -1 : 1) * ih * 0.045)}`
    }
  } else if (kind === 'frame') {
    // A frame with two corner marks and one glyph in the middle.
    line += box(left, top, iw, ih)
    fill += box(left, top, iw * 0.3, ih * 0.06) + box(left + iw * 0.7, top + ih * 0.94, iw * 0.3, ih * 0.06)
    const gw = Math.min(iw * 0.4, ih * 0.3)
    line += glyph(x + (w - gw) / 2, y + (h - gw * 1.35) / 2, gw, gw * 1.35)
  } else {
    // A heading bar and lines of writing.
    fill += box(left, top, iw * R(0.3, 0.6), ih * 0.07)
    writing(top + ih * 0.07 + sw * 2.4, 6)
  }
  return { fill, line, sw, rows, dot }
}
const WIDTHS = ['1.3', '2.2']
const DOTS = ['1.6', '2.6']
/** The attributes that make a stroke a row of square dots of that size. */
const dotted = dot => `stroke-width="${dot}" stroke-dasharray="${dot} ${Math.round(dot * 80) / 100}" stroke-linecap="butt"`

// Advertising panels, gathered by color: the lit fields, what they show, and their edges.
const adSet = () => ({
  panel: bag(), fades: [], fill: '', lines: bag(), rows: bag(), all: '', list: [],
  darkBox: '', neonBorder: bag(), neonFill: bag(), neonLine: bag(), neonRows: bag(),
})
const ads = adSet()
const foreAds = adSet()
const backAds = adSet()
/**
 * A panel is a lit field with a dark pattern on it, or (`isDark`) a dark field with the pattern and the border lit.
 * Four in ten of the lit ones fade from their color into a neighboring one, as the holograms do. `plain`: far away.
 */
function panel(into, x, y, w, h, tone, isDark = false, plain = false) {
  const made = motif(x, y, w, h, plain)
  into.list.push({ x, y, w, h, tone })
  if (isDark) {
    into.darkBox += box(x, y, w, h)
    into.neonBorder(tone, box(x, y, w, h))
    into.neonFill(tone, made.fill)
    into.neonLine(`${tone}|${made.sw}`, made.line)
    into.neonRows(`${tone}|${made.dot}`, made.rows)
    return
  }
  // Yellow stays yellow: it is the accent.
  if (!plain && tone !== 'yellow' && chance(0.45)) into.fades.push({ x, y, w, h, tone })
  else into.panel(tone, box(x, y, w, h))
  into.all += box(x, y, w, h)
  into.fill += made.fill
  into.lines(`${made.sw}`, made.line)
  into.rows(`${made.dot}`, made.rows)
}

// Light that the panels throw on what is about them: a wash down the front beneath each, and a glint along the
// edges of the tower that carries it, in the panel's color.
const washes = { fore: [], near: [] }
const glints = bag()
function spill(layer, block, lit, tone) {
  const room = SHORE - 8 - (lit.y + lit.h)
  if (room > 8) washes[layer].push({ x: lit.x - 3, y: lit.y + lit.h, w: lit.w + 6, h: Math.min(lit.h * 0.9, 76, room), tone })
  for (const edge of [block.x + 0.7, block.x + block.w - 0.7]) {
    if (Math.abs(edge - (lit.x + lit.w / 2)) < lit.w / 2 + 28) glints(tone, `M${f(edge)} ${f0(lit.y - 5)}v${f0(lit.h + 12)}`)
  }
}
const overlaps = (one, list, room = 7) =>
  list.some(o => one.x < o.x + o.w + room && o.x < one.x + one.w + room && one.y < o.y + o.h + room && o.y < one.y + one.h + room)

const far2 = buildings('far2')
const far = buildings('far')
const mid = buildings('mid')
const mid2 = buildings('mid2')
const fore = buildings('fore')
const near = buildings('near')
windows('mid2', mid2)
windows('fore', fore)
windows('near', near)

// The great towers: four at the left and three lower ones at the right, behind the others, so tall that their tops
// are lost in the haze. Each carries a column of panels one over another, and lines of light up its edges.
let megaShape = ''
const megaEdges = bag()
const megaTops = []
{
  for (const [half, reach, tall] of [[-1, R(0.3, 0.35), 0.82], [-1, R(0.62, 0.66), 0.96], [-1, R(0.76, 0.8), 1], [-1, R(0.9, 0.96), 0.92], [1, R(0.5, 0.56), 0.9], [1, R(0.66, 0.72), 0.8], [1, R(0.86, 0.94), 0.86]]) {
    const w = R(28, 46)
    const x = W / 2 + half * reach * (W / 2) - w / 2
    const top = clamp((330 + reach * R(260, 360)) * tall, 330, 560)
    megaShape += `M${f0(x)} ${H}V${f0(H - top)}h${f0(w)}V${H}z`
    megaTops.push([Math.round(x + w / 2), Math.round(top)])
    // A crown: a narrower block or two spires.
    megaShape += chance(0.5)
      ? `M${f0(x + w * 0.3)} ${f0(H - top)}v-28h${f0(w * 0.4)}v28z`
      : `M${f0(x + w * 0.12)} ${f0(H - top)}v-36h3v36zM${f0(x + w * 0.82)} ${f0(H - top)}v-24h3v24z`
    const edge = pick(STRIP_INKS)
    megaEdges(edge, `M${f(x + 1)} ${f0(H - top + 6)}V${H - 200}M${f(x + w - 1)} ${f0(H - top + 6)}V${H - 200}`)
    if (chance(0.5)) megaEdges(pick(STRIP_INKS), `M${f(x + w * 0.5)} ${f0(H - top - 18)}V${f0(H - top + 18)}`)
    const pw = w * R(0.52, 0.66)
    const px = x + (w - pw) / 2
    // Each great tower keeps to two colors.
    const pair = [pick(AD_INKS), pick(AD_INKS)]
    let y = H - top + R(24, 46)
    while (y < H - 250) {
      const ph = chance(0.6) ? R(46, 88) : R(20, 36)
      panel(backAds, px, y, pw, ph, chance(0.6) ? pair[0] : pair[1], chance(0.4), true)
      y += ph + R(2, 4)
    }
  }
}

// The one tower that stands over all the others: left of the middle, nearer than the great towers and not lost in
// the haze. A shaft that steps in twice, a crown of three masts, ribs of light down its front, lines of light up its
// edges, and a column of large panels. What stands before it hides its foot.
const LEAD = { x: 384, w: 82, top: 392 }
const leadAds = adSet()
let leadShape = ''
let leadRibs = ''
let leadBands = ''
const leadEdges = bag()
const leadBeacons = []
{
  const { x, w, top } = LEAD
  const steps = [[x, w, top], [x + 12, w - 24, top + 38], [x + 25, w - 50, top + 60]]
  for (const [sx, sw, st] of steps) leadShape += `M${f0(sx)} ${H}V${f0(H - st)}h${f0(sw)}V${H}z`
  for (const [at, tall] of [[0.34, 24], [0.5, 40], [0.66, 17]]) {
    leadShape += `M${f(x + w * at - 0.9)} ${f0(H - top - 60)}v${-tall}h1.8v${tall}z`
    leadBeacons.push({ x: x + w * at, y: H - top - 60 - tall, tone: tall > 35 ? 'magenta' : 'yellow' })
  }
  // Ribs down the two outer thirds of the front; the middle third carries the panels.
  for (let rx = x + 4; rx < x + w - 3; rx += 4) {
    if (rx > x + w * 0.24 && rx < x + w * 0.76) continue
    leadRibs += `M${f(rx)} ${f0(H - top + 6)}V${H - 236}`
  }
  for (const [sx, sw, st] of steps) leadBands += `M${f0(sx + 2)} ${f(H - st + 1.2)}h${f0(sw - 4)}`
  leadEdges('cyan', `M${f(x + 0.9)} ${f0(H - top + 2)}V${H - 232}M${f(x + w - 0.9)} ${f0(H - top + 2)}V${H - 232}`)
  leadEdges('magenta', `M${f(x + w * 0.22)} ${f0(H - top + 10)}V${H - 250}M${f(x + w * 0.78)} ${f0(H - top + 10)}V${H - 250}`)
  leadEdges('yellow', `M${f(x + 13)} ${f0(H - top - 35)}V${f0(H - top - 3)}M${f(x + w - 13)} ${f0(H - top - 35)}V${f0(H - top - 3)}`)
  const pw = w * 0.46
  let y = H - top + 14
  while (y < H - 262) {
    const ph = chance(0.5) ? R(40, 60) : R(24, 36)
    panel(leadAds, x + (w - pw) / 2, y, pw, ph, pick(AD_INKS), chance(0.3))
    y += ph + R(3, 5)
  }
}

// What stands on and between the towers: walkways from one tower to the next, landing decks that jut out from a
// side, and cranes on roofs. All dark shapes; a walkway and a deck carry a little light.
const extras = { fore: '', near: '' }
let cranes = ''
let walkLights = ''
const pads = []
for (const name of ['fore', 'near']) {
  const list = name === 'fore' ? fore : near
  for (let i = 0; i + 1 < list.length; i++) {
    const a = list[i]
    const b = list[i + 1]
    const gap = b.x - (a.x + a.w)
    if (side(a.x + a.w) < 150) continue
    if (gap > 2 && gap < 15 && Math.min(a.top, b.top) > 135 && !a.gate && !b.gate && chance(0.55)) {
      // A walkway across the gap.
      const high = Math.min(a.top, b.top) * R(0.45, 0.82)
      extras[name] += `M${f0(a.x + a.w - 1)} ${f0(H - high)}h${f0(gap + 2)}v3.4h${f0(-gap - 2)}z`
      walkLights += `M${f0(a.x + a.w)} ${f(H - high + 1.7)}h${f0(gap)}`
    }
    if (name === 'near' && a.top > 165 && !a.gate && chance(0.2)) {
      // A landing deck on a bracket, with a lamp at its tip.
      const out = chance(0.5) ? -1 : 1
      const from = out < 0 ? a.x : a.x + a.w
      const high = a.top * R(0.55, 0.85)
      extras.near += `M${f0(from)} ${f0(H - high)}h${out * 12}v1.8h${-out * 12}zM${f0(from)} ${f0(H - high + 8)}l${out * 8} -6.4v1.6l${-out * 8} 6.4z`
      pads.push({ x: from + out * 11, y: H - high - 1.3, tone: 'yellow', near: true })
    }
  }
}
{
  // Cranes stand on roofs of the nearer middle ground, where the sky's glow is behind them.
  let built = 0
  for (const b of fore) {
    if (built >= 7 || b.gate || side(b.x + b.w / 2) > 620 || b.top < 105 || b.top > 250 || !chance(0.26)) continue
    const k = b.blocks[b.blocks.length - 1]
    const out = b.x + b.w / 2 < W / 2 ? 1 : -1
    const mx = k.x + k.w * 0.5
    const my = H - k.top
    const mast = R(22, 34)
    const jib = R(26, 40)
    // A mast, a long arm toward the middle and a short one back, a stay over the top, and a line with a load.
    cranes +=
      `M${f0(mx)} ${f0(my)}v${f0(-mast)}M${f0(mx - out * 8)} ${f0(my - mast + 4)}h${f0(out * (jib + 8))}` +
      `M${f0(mx - out * 8)} ${f0(my - mast + 4)}L${f0(mx)} ${f0(my - mast - 3)}L${f0(mx + out * jib * 0.7)} ${f0(my - mast + 4)}` +
      `M${f0(mx + out * jib * 0.8)} ${f0(my - mast + 4)}v${f0(R(8, 14))}`
    pads.push({ x: mx, y: my - mast - 4, tone: 'magenta', near: false })
    built++
  }
}

// A tower that sends a column of light into the sky, at the right: the second thing the eye finds, after the tall
// tower at the left.
const SHAFT = { x: 1132, w: 24, top: 322 }
const shaftTower =
  `M${SHAFT.x} ${H}V${H - SHAFT.top}h${SHAFT.w}V${H}zM${SHAFT.x + 4} ${H - SHAFT.top}v-16h${SHAFT.w - 8}v16z` +
  `M${SHAFT.x + 8} ${H - SHAFT.top - 16}v-10h${SHAFT.w - 16}v10z`
const shaftLight = `M${SHAFT.x + SHAFT.w / 2 - 3.5} ${H - SHAFT.top - 26}L${SHAFT.x + SHAFT.w / 2 - 15} 150h30L${SHAFT.x + SHAFT.w / 2 + 3.5} ${H - SHAFT.top - 26}z`

// Edges, strips and braces on the nearer towers.
const edges = bag()
let dimEdges = ''
let dimEdges2 = ''
const strips = bag()
let braces = ''
const beacons = []
for (const [list, name] of [[mid, 'mid'], [mid2, 'mid2'], [fore, 'fore'], [near, 'near']]) {
  const isNear = name === 'fore' || name === 'near'
  const dim = line => (name === 'mid' ? (dimEdges += line) : (dimEdges2 += line))
  for (const b of list) {
    const k = b.blocks[b.blocks.length - 1]
    if (k.top > (isNear ? 105 : 135) && chance(isNear ? 0.75 : 0.45)) {
      const both = chance(0.45)
      const tone = chance(0.6) ? 'cyan' : pick(STRIP_INKS)
      for (const at of both ? [k.x + 0.7, k.x + k.w - 0.7] : [chance(0.5) ? k.x + 0.7 : k.x + k.w - 0.7]) {
        const line = `M${f(at)} ${f0(H - k.top + 1)}v${f0(Math.min(k.top * R(0.3, 0.8), k.top - 60, k.top - (k.bottom ?? 0) - 3))}`
        if (isNear) edges(tone, line)
        else dim(line)
      }
      if (chance(0.5)) {
        const roof = `M${f0(k.x + 1)} ${f(H - k.top + 0.8)}h${f0(k.w - 2)}`
        if (isNear) edges(tone, roof)
        else dim(roof)
      }
    }
    if (isNear && side(b.x + b.w / 2) > 110 && b.top > 115) {
      const main = b.blocks[0]
      // A solid bar of light down the front, sometimes two side by side.
      if (chance(0.62)) {
        const x = main.x + R(2, main.w - 4)
        const from = H - main.top + R(4, 12)
        const len = Math.min(main.top * R(0.2, 0.6), main.top - 66)
        const tone = pick(STRIP_INKS)
        strips(tone, `M${f(x)} ${f0(from)}v${f0(len)}`)
        if (chance(0.3)) strips(tone, `M${f(x + 3)} ${f0(from + 5)}v${f0(len * 0.7)}`)
      }
      if (name === 'near' && chance(0.24) && main.w > 32) {
        // Cross braces down the front.
        const step = main.w * 0.9
        let y = H - main.top + 8
        let left = true
        braces += `M${f0(main.x + (left ? 3 : main.w - 3))} ${f0(y)}`
        while (y + step < SHORE - 10) {
          y += step
          left = !left
          braces += `L${f0(main.x + (left ? 3 : main.w - 3))} ${f0(y)}`
        }
      }
    }
    if (b.antenna && (isNear || chance(0.3))) {
      beacons.push({ x: b.antenna.x, y: H - b.antenna.from - b.antenna.len, tone: pick([['yellow', 4], ['pale', 3], ['magenta', 3]]), near: isNear })
    }
  }
}

// Panels and signs on the towers at both sides, where the margins beside the text are.
const signs = []
const backSigns = []
let stilts = ''
const taken = () => [...ads.list, ...foreAds.list, ...signs]
for (const [list, set, least] of [[fore, foreAds, 0.5], [near, ads, 0.75]]) {
  for (const half of [-1, 1]) {
    const towers = list
      .filter(b => !b.gate && (b.x + b.w / 2 - W / 2) * half > 60 && b.top > 118 && b.x > 6 && b.x + b.w < W - 6)
      .sort((one, other) => other.top - one.top)
    let yellow = set === ads ? 0 : 1
    for (const b of towers) {
      const k = b.blocks[0]
      // Lit panels on the front: upright mostly, one to three a tower.
      const count = k.w > 40 && chance(0.5) ? 2 : chance(least * 0.8) ? 1 : 0
      for (let n = 0; n < count; n++) {
        for (let tries = 0; tries < 6; tries++) {
          const upright = chance(0.72)
          const w = Math.min(k.w - 5, upright ? R(15, 30) : R(26, 48))
          const h = upright ? w * R(1.4, 2.6) : w * R(0.45, 0.7)
          const x = k.x + R(2.5, k.w - w - 2.5)
          const top = k.top - R(6, Math.max(8, k.top * 0.5))
          const made = { x, y: H - top, w, h }
          if (w < 11 || top - h < 104 || overlaps(made, taken(), 4)) continue
          // The first panel of each side is yellow, so yellow is never missing from a margin.
          const tone = yellow === 0 ? 'yellow' : pick(AD_INKS)
          if (tone === 'yellow') yellow++
          panel(set, x, H - top, w, h, tone, chance(0.45))
          spill(set === ads ? 'near' : 'fore', k, made, tone)
          break
        }
      }
      // A sign of glyphs: hung off the side, across the front, or standing on the roof.
      if (set !== ads || !chance(0.85)) continue
      const where = pick([['hung', 5], ['front', 3], ['roof', 3]])
      const tall = where === 'hung'
      const gw = R(6, 9)
      const glyphs = tall ? RI(3, 5) : RI(2, 4)
      const tone = pick(SIGN_INKS)
      const probe = sign(0, 0, glyphs, gw, tall, tone)
      if (where !== 'hung' && probe.w > k.w - 6) continue
      for (let tries = 0; tries < 14; tries++) {
        const x = tall
          ? chance(0.5) ? k.x - probe.w * R(0.3, 0.8) : k.x + k.w - probe.w * R(0.2, 0.7)
          : k.x + R(3, k.w - probe.w - 3)
        const top = where === 'roof' ? k.top + probe.h + R(3, 6) : k.top - R(8, Math.max(10, k.top * 0.5))
        const made = { x, y: H - top, w: probe.w, h: probe.h }
        if (top - probe.h < 104 || x < 6 || x + probe.w > W - 6 || overlaps(made, taken(), 4)) continue
        signs.push(sign(x, top, glyphs, gw, tall, tone))
        if (where === 'roof') {
          stilts += `M${f(x + probe.w * 0.2)} ${f(H - top + probe.h)}V${f(H - k.top)}M${f(x + probe.w * 0.8)} ${f(H - top + probe.h)}V${f(H - k.top)}`
        }
        break
      }
    }
  }
}
// Smaller and dimmer, further back.
for (const b of mid) {
  const k = b.blocks[0]
  if (k.top < 150) continue
  if (chance(0.3)) {
    const w = Math.min(k.w - 4, R(8, 15))
    const h = w * R(1.2, 2.2)
    const top = k.top - R(8, k.top * 0.4)
    if (w > 6 && top - h > 150) panel(backAds, k.x + R(4, k.w - w - 4), H - top, w, h, pick(AD_INKS), chance(0.4), true)
  }
  if (chance(0.2)) {
    const tall = chance(0.6)
    const gw = R(3.2, 4.6)
    const count = tall ? RI(2, 4) : RI(2, 3)
    const probe = sign(0, 0, count, gw, tall, 'cyan')
    if (probe.w > k.w - 6) continue
    backSigns.push(sign(k.x + R(3, k.w - probe.w - 3), k.top - R(8, k.top * 0.4), count, gw, tall, pick(SIGN_INKS)))
  }
}

// Holograms: a few very large fields of light at each side, each fading from one neon color into another, with a
// large shape of its own. They are what the margins beside the text are lit by.
const holos = []
let holoTowers = ''
let holoFrames = ''
for (const half of [-1, 1]) {
  // They keep clear of the tower that stands over all, at the left, and of the bridge's pier, at the right.
  for (const [from, to] of half < 0 ? [[0.7, 0.74], [0.87, 0.91]] : [[0.5, 0.52], [0.7, 0.74], [0.88, 0.92]]) {
    for (let tries = 0; tries < 12; tries++) {
      const w = R(34, 50)
      const h = w * R(1.5, 2.2)
      const x = W / 2 + half * R(from, to) * (W / 2) - w / 2
      const y = H - R(245, 350)
      const made = { x, y, w, h }
      if (x < 12 || x + w > W - 12 || overlaps(made, [...signs, ...holos], 10)) continue
      const kind = holos.length % 3
      holos.push({ ...made, kind, ...motif(x + 4, y + 4, w - 8, h - 8) })
      // The tower that carries it: a dark slab a little wider, with a mast.
      holoTowers += `M${f0(x - 6)} ${H}V${f0(y - 10)}h${f0(w + 12)}V${H}zM${f0(x + w * 0.5 - 0.8)} ${f0(y - 10)}v-22h1.6v22z`
      holoFrames += box(x + 2.5, y + 2.5, w - 5, h - 5)
      spill('near', { x: x - 6, w: w + 12 }, made, ['magenta', 'violet', 'yellow'][kind])
      break
    }
  }
}

// The bridge, at the right, over the open water before the towers: one pier of two legs that lean together, and stays
// from its top down to the deck at both sides. Its deck is the right road. Where the pier stands, how high its top is.
const BRIDGE = { x: 1040, top: 318 }

// A raised road at each side, low over the water: a deck on piers with a row of small yellow lamps. Cars drive on
// it where the shader plays, so the shader is told where each deck runs.
let track = ''
let lamps = ''
let kerbs = ''
const roads = []
for (const half of [-1, 1]) {
  const from = half < 0 ? -10 : W + 10
  // The right road reaches further in: it is the deck of the bridge.
  const to = half < 0 ? W / 2 - R(230, 290) : BRIDGE.x - 232
  const y = H - R(92, 100)
  const left = Math.min(from, to)
  const right = Math.max(from, to)
  track += `M${f0(left)} ${f0(y)}H${f0(right)}v5H${f0(left)}z`
  for (let x = left + 30; x < right - 10; x += 74) track += `M${f0(x)} ${f0(y + 5)}h7V${H}h-7z`
  // The left deck ends in a ramp down toward the middle. The right one, the bridge's, runs on as the highway.
  if (half < 0) track += `M${f0(right)} ${f0(y)}l70 ${f0(SHORE - y)}h-12l-58 ${f0(y + 5 - SHORE)}z`
  lamps += `M${f0(left + 6)} ${f(y - 1.6)}H${f0(right - 6)}`
  kerbs += `M${f0(left)} ${f(y + 0.4)}H${f0(right)}`
  // Where the deck begins outside the picture, which way it runs inward, how long it is, how high its top stands.
  roads.push([from, -half, Math.round(right - left), Math.round(H - y)])
}
// The highway: from the bridge's deck on to the left, climbing, on stilts, further back than the near towers, which
// hide stretches of it. For each road, what comes after its level deck: how far it runs on and how high it ends
// (the highway), or how long its ramp down to the shore is (the left road).
const HIGHWAY = { to: -10, top: 150 }
const roadEnds = [[0, 0, 70], [BRIDGE.x - 232 - HIGHWAY.to, HIGHWAY.top, 0]]
let highway = ''
let highwayLamps = ''
{
  const from = BRIDGE.x - 232
  const low = roads[1][3]
  const at = x => H - (low + ((HIGHWAY.top - low) * (from - x)) / (from - HIGHWAY.to))
  highway += `M${from} ${f0(at(from))}L${HIGHWAY.to} ${f0(at(HIGHWAY.to))}v3.4L${from} ${f(at(from) + 3.4)}z`
  for (let x = from - 46; x > 0; x -= 64) highway += `M${x} ${f0(at(x) + 3)}h3.6V${H}h-3.6z`
  highwayLamps = `M${from} ${f(at(from) - 1.3)}L${HIGHWAY.to} ${f(at(HIGHWAY.to) - 1.3)}`
}

// The bridge's pier and stays, from the deck the right road has just laid.
let bridge = ''
let stays = ''
{
  const deck = H - roads[1][3]
  const apex = H - BRIDGE.top
  const px = BRIDGE.x
  // Two legs from the deck to the top, a beam across them, a mast, and the foot down into the water.
  bridge += `M${px - 16} ${deck}L${px - 2.8} ${apex}h5.6L${px + 16} ${deck}h-5.5L${px} ${apex + 28}L${px - 10.5} ${deck}z`
  bridge += `M${px - 9} ${f0(deck - (deck - apex) * 0.42)}h18v4h-18zM${px - 1} ${apex}v-22h2v22zM${px - 8} ${deck}h16V${H}h-16z`
  for (let n = 1; n <= 6; n++) {
    // Each stay leaves the pier a little lower than the last, and meets the deck further out.
    stays += `M${px} ${f0(apex + 6 + n * 5.5)}L${px - n * 31} ${deck}M${px} ${f0(apex + 6 + n * 5.5)}L${px + n * 31} ${deck}`
  }
}

// The monorail: one beam across the whole picture, before everything else, on slender piers. It does not run level:
// at both sides it is high and near, and across the middle it swings away, lower, thinner and paler, as a line seen
// far off. A train runs on it now and then where the shader plays, and stops at the station.
// How high the beam's top stands at the sides and in the middle, where the middle is, how far from it the beam stays
// low, and over what length it then climbs.
const RAIL = { side: 206, mid: 156, at: 860, flat: 60, rise: 280 }
const railEase = x => {
  const t = clamp((Math.abs(x - RAIL.at) - RAIL.flat) / RAIL.rise, 0, 1)
  return t * t * (3 - 2 * t)
}
const railTop = x => RAIL.mid + (RAIL.side - RAIL.mid) * railEase(x)
/** How near the beam is at x: 1 at the sides, a half in the middle. */
const railNear = x => 0.5 + 0.5 * railEase(x)
let rail = ''
let railLine = ''
let railLamps = ''
{
  let back = ''
  for (let x = -10; x <= W + 10; x += 30) {
    const y = H - railTop(x)
    rail += `${x === -10 ? 'M' : 'L'}${x} ${f(y)}`
    railLine += `${x === -10 ? 'M' : 'L'}${x} ${f(y - 0.5)}`
    back = `L${x} ${f(y + 3.4 * railNear(x))}` + back
  }
  rail += back + 'z'
  for (let x = 64; x < W; x += Math.max(84, 158 * railNear(x))) {
    // A pier with a head under the beam, and a lamp at the head.
    const near = railNear(x)
    const y = H - railTop(x) + 3.4 * near
    rail += `M${f(x - 1.6 * near)} ${f(y)}h${f(3.2 * near)}V${H}h${f(-3.2 * near)}zM${f(x - 6 * near)} ${f(y)}h${f(12 * near)}v${f(2.2 * near)}h${f(-12 * near)}z`
    if (near > 0.8) railLamps += `M${f0(x)} ${f(y + 5)}h.1`
  }
}
// The station: at the tall tower, where the beam is level. A deck beside the beam, a roof on posts with a strip of
// light under it, and a yellow line along the deck's edge.
const STATION = LEAD.x + LEAD.w / 2
let station = ''
let stationLight = ''
let stationEdge = ''
let stationGlow = ''
{
  const y = H - railTop(STATION)
  const half = 56
  station += `M${STATION - half} ${f(y - 17)}h${half * 2}v2.4h${-half * 2}zM${STATION - half + 4} ${f(y + 1)}h${half * 2 - 8}v3.4h${-(half * 2 - 8)}z`
  for (const at of [-49, -17, 17, 49]) station += `M${STATION + at - 0.8} ${f(y - 14.6)}h1.6V${f(y + 1)}h-1.6z`
  stationLight = `M${STATION - half + 3} ${f(y - 13.8)}h${half * 2 - 6}`
  stationEdge = `M${STATION - half + 5} ${f(y + 0.6)}h${half * 2 - 10}`
  stationGlow = `<rect x="${STATION - half + 3}" y="${f(y - 13.5)}" width="${half * 2 - 6}" height="14.5" fill="${INK.warm}" opacity=".11"/>`
}

const signPaths = (list, tone, key) => list.filter(s => s.tone === tone).map(s => s[key]).join('')
const dots = (list, r) => list.map(b => `M${f(b.x - r)} ${f(b.y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`).join('')
const tag = (d, attrs) => (d ? `<path d="${d}" ${attrs}/>` : '')

const windowTags = name => {
  const s = WINDOWS[name]
  let out = ''
  for (const tone of TONES) {
    out += tag(lit.of(`${name}-${tone}`), `fill="none" stroke="${INK[tone]}" stroke-width="${s.sw}" stroke-dasharray="${s.on} ${s.off}" opacity="${s.glow}"`)
    out += tag(ribs.of(`${name}-${tone}-h`), `fill="none" stroke="${INK[tone]}" stroke-width=".8" opacity="${f(s.glow * 0.62)}"`)
    out += tag(ribs.of(`${name}-${tone}-v`), `fill="none" stroke="${INK[tone]}" stroke-width=".6" opacity="${f(s.glow * 0.55)}"`)
  }
  return out
}

/** The lit parts of a set's dark panels: borders and shapes in the panel's color. */
const adNeon = set =>
  TONES.map(
    tone =>
      tag(set.neonBorder.of(tone), `stroke="${INK[tone]}" stroke-width="1.1"`) +
      tag(set.neonFill.of(tone), `fill="${INK[tone]}" stroke="none"`) +
      WIDTHS.map(sw => tag(set.neonLine.of(`${tone}|${sw}`), `stroke="${INK[tone]}" stroke-width="${sw}"`)).join('') +
      DOTS.map(dot => tag(set.neonRows.of(`${tone}|${dot}`), `stroke="${INK[tone]}" ${dotted(dot)}`)).join(''),
  ).join('')
/** A set's lit panels: the fields, the dark shapes on them, and rows of dark lines over all, as a screen has. */
const adTags = (set, id) =>
  `<g id="${id}">` +
  TONES.map(tone => tag(set.panel.of(tone), `fill="${INK[tone]}"`)).join('') +
  set.fades.map(o => `<rect x="${f(o.x)}" y="${f(o.y)}" width="${f(o.w)}" height="${f(o.h)}" fill="url(#n-fade-${o.tone})"/>`).join('') +
  `</g>` +
  tag(set.fill, `fill="${DARK}" opacity=".82"`) +
  set.lines.keys().map(sw => tag(set.lines.of(sw), `fill="none" stroke="${DARK}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" opacity=".82"`)).join('') +
  DOTS.map(dot => tag(set.rows.of(dot), `fill="none" stroke="${DARK}" ${dotted(dot)} opacity=".82"`)).join('') +
  tag(set.all, `fill="url(#n-led)"`)

// The neon that glows: drawn once sharp, and once more blurred beneath.
const SIGN_TONES = ['cyan', 'yellow', 'magenta', 'violet']
const neon =
  `<g id="n-neon" fill="none" stroke-linecap="round" stroke-linejoin="round">` +
  TONES.map(tone => tag(edges.of(tone), `stroke="${INK[tone]}" stroke-width=".7" opacity=".62"`)).join('') +
  TONES.map(tone => tag(strips.of(tone), `stroke="${INK[tone]}" stroke-width="1.3" opacity=".88"`)).join('') +
  TONES.map(tone => tag(glints.of(tone), `stroke="${INK[tone]}" stroke-width=".8" opacity=".5"`)).join('') +
  SIGN_TONES.map(tone => tag(signPaths(signs, tone, 'box'), `stroke="${INK[tone]}" stroke-width="1.3"`)).join('') +
  SIGN_TONES.map(tone => tag(signPaths(signs, tone, 'glyphs'), `stroke="${tone === 'cyan' ? INK.pale : INK[tone]}" stroke-width="1.5"`)).join('') +
  adNeon(ads) +
  tag(lamps, `stroke="${INK.yellow}" stroke-width="1.9" stroke-dasharray=".1 15" opacity=".9"`) +
  tag(stationLight, `stroke="${INK.pale}" stroke-width="1.4" opacity=".9"`) +
  tag(stationEdge, `stroke="${INK.yellow}" stroke-width="1" stroke-dasharray="3 3" stroke-linecap="butt" opacity=".8"`) +
  tag(walkLights, `stroke="${INK.warm}" stroke-width="1.6" stroke-dasharray="1.6 2.2" stroke-linecap="butt" opacity=".8"`) +
  tag(dots(pads.filter(o => o.near), 1.5), `fill="${INK.yellow}"`) +
  tag(stays, `stroke="${INK.pale}" stroke-width=".8" opacity=".42"`) +
  tag(dots([{ x: BRIDGE.x, y: H - BRIDGE.top - 23 }], 1.5), `fill="${INK.yellow}"`) +
  tag(railLamps, `stroke="${INK.pale}" stroke-width="2.2" opacity=".85"`) +
  ['pale', 'yellow', 'magenta'].map(tone => tag(dots(beacons.filter(b => b.near && b.tone === tone), 1.5), `fill="${INK[tone]}"`)).join('') +
  `</g>`

const washTags = layer =>
  washes[layer].map(o => `<rect x="${f0(o.x)}" y="${f0(o.y)}" width="${f0(o.w)}" height="${f0(o.h)}" fill="url(#n-wash-${o.tone})"/>`).join('')
// What each color fades into, where a lit panel is a fade.
const FADE_TO = { cyan: 'blue', teal: 'violet', yellow: 'magenta', magenta: 'violet', violet: 'blue', blue: 'cyan', pale: 'cyan', warm: 'yellow' }

// Pools of light in the haze around the signs.
const pools = signs
  .map(s => `<circle cx="${f0(s.x + s.w / 2)}" cy="${f0(s.y + s.h / 2)}" r="${f0(Math.max(s.w, s.h) * 1.6 + 28)}" fill="url(#n-pool-${s.tone[0]})"/>`)
  .join('')

// The holograms: the fields, each in one of three fades, and their shapes.
const holoTags =
  `<g id="n-holos">` +
  holos.map(o => `<rect x="${f0(o.x)}" y="${f0(o.y)}" width="${f0(o.w)}" height="${f0(o.h)}" fill="url(#n-holo-${o.kind})"/>`).join('') +
  `</g>` +
  tag(holos.map(o => o.fill).join(''), `fill="${DARK}" opacity=".7"`) +
  WIDTHS.map(sw => tag(holos.filter(o => `${o.sw}` === sw).map(o => o.line).join(''), `fill="none" stroke="${DARK}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" opacity=".7"`)).join('') +
  DOTS.map(dot => tag(holos.filter(o => `${o.dot}` === dot).map(o => o.rows).join(''), `fill="none" stroke="${DARK}" ${dotted(dot)} opacity=".7"`)).join('') +
  tag(holoFrames, `fill="none" stroke="${DARK}" stroke-width="1.2" opacity=".6"`) +
  tag(holos.map(o => box(o.x, o.y, o.w, o.h)).join(''), `fill="url(#n-led)"`)

// Rain seen as a veil: slanted sheets of lit haze. The drops themselves fall only where the shader plays.
let veil = ''
for (let x = -200; x < W + 200; x += R(70, 190)) {
  veil += `<rect x="${f0(x)}" y="250" width="${f0(R(26, 90))}" height="760" opacity="${f(R(0.35, 1))}"/>`
}

const fade = (id, stops, attrs) =>
  `<linearGradient id="${id}" ${attrs}>${stops.map(([at, color, strength]) => `<stop offset="${at}" stop-color="${color}"${strength === undefined ? '' : ` stop-opacity="${strength}"`}/>`).join('')}</linearGradient>`
const glow = (id, color, strength, attrs = '') =>
  `<radialGradient id="${id}" ${attrs}><stop offset="0" stop-color="${color}" stop-opacity="${strength}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`
const DOWN = 'x1="0" y1="0" x2="0" y2="1"'
const UP = 'x1="0" y1="1" x2="0" y2="0"'
const dome = 'cx=".5" cy="1" r=".5"'

const svg =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" height="100%" preserveAspectRatio="xMidYMax slice">` +
  `<title>Neon Horizon</title>` +
  `<defs>` +
  fade('n-sky', [[0, '#07070B'], [0.5, '#0A0A0F'], [1, '#0C1424']], DOWN) +
  fade('n-haze', [[0, INK.cyan, 0.15], [0.45, INK.cyan, 0.055], [1, INK.cyan, 0]], UP) +
  // The air between the layers: what stands further back is seen through more of it, so it is paler and nearer to
  // petrol, most of all low down where the haze lies. Only the towers take this color, never the sky.
  fade('n-far2', [[0, '#1C4250'], [1, '#15303B']], `gradientUnits="userSpaceOnUse" x1="0" y1="${H}" x2="0" y2="${H - 400}"`) +
  fade('n-far', [[0, '#173440'], [1, '#12242F']], `gradientUnits="userSpaceOnUse" x1="0" y1="${H}" x2="0" y2="${H - 380}"`) +
  fade('n-mid', [[0, '#10242E'], [1, '#0C1823']], `gradientUnits="userSpaceOnUse" x1="0" y1="${H}" x2="0" y2="${H - 360}"`) +
  TILES.join('') + tilesAt('far2', 0.72) + tilesAt('far', 0.86) +
  fade('n-dusk', [[0, INK.violet, 0.15], [0.5, INK.violet, 0.05], [1, INK.violet, 0]], UP) +
  fade('n-mist', [[0, '#7FE9F5', 0.14], [1, '#7FE9F5', 0]], UP) +
  fade('n-sheet', [[0, INK.pale, 0], [0.5, INK.pale, 0.05], [1, INK.pale, 0]], 'x1="0" y1="0" x2="1" y2="0"') +
  fade('n-fade', [[0.25, '#000'], [0.8, '#fff']], DOWN) +
  // What stands tall is lost in the haze toward its top.
  fade('n-lost', [[0, '#fff', 1], [0.45, '#fff', 0.8], [1, '#fff', 0.1]], `gradientUnits="userSpaceOnUse" x1="0" y1="${H}" x2="0" y2="40"`) +
  fade('n-mega', [[0, '#112933', 1], [0.5, '#101F2B', 1], [1, '#131D31', 0.8]], `gradientUnits="userSpaceOnUse" x1="0" y1="${H}" x2="0" y2="40"`) +
  fade('n-holo-0', [[0, INK.magenta], [1, INK.violet]], DOWN) +
  fade('n-holo-1', [[0, INK.violet], [1, INK.blue]], DOWN) +
  fade('n-holo-2', [[0, INK.yellow], [0.55, INK.magenta], [1, INK.violet]], DOWN) +
  Object.keys(FADE_TO).map(tone => fade(`n-fade-${tone}`, [[0, INK[tone]], [0.2, INK[tone]], [1, INK[FADE_TO[tone]]]], DOWN)).join('') +
  ['cyan', 'teal', 'yellow', 'magenta', 'violet', 'blue'].map(tone => fade(`n-wash-${tone}`, [[0, INK[tone], 0.2], [1, INK[tone], 0]], DOWN)).join('') +
  fade('n-rail', [[0, '#04060A'], [0.5, '#16323D'], [1, '#04060A']], `gradientUnits="userSpaceOnUse" x1="${RAIL.at - RAIL.flat - RAIL.rise}" y1="0" x2="${RAIL.at + RAIL.flat + RAIL.rise}" y2="0"`) +
  fade('n-shaft', [[0, '#8FF3FF', 0], [0.55, '#8FF3FF', 0.1], [1, '#8FF3FF', 0.36]], `gradientUnits="userSpaceOnUse" x1="0" y1="150" x2="0" y2="${H - SHAFT.top - 26}"`) +
  fade('n-lead', [[0, '#0D1B26'], [0.5, '#0A121E'], [1, '#0B1020']], `gradientUnits="userSpaceOnUse" x1="0" y1="${H}" x2="0" y2="60"`) +
  fade('n-deep', [[0, '#05070D', 0.86], [1, '#03040A', 0.97]], DOWN) +
  glow('n-dome', INK.cyan, 0.15, dome) +
  glow('n-dome-m', INK.magenta, 0.13, dome) +
  glow('n-dome-v', INK.violet, 0.16, dome) +
  `<radialGradient id="n-dawn" ${dome}><stop offset="0" stop-color="${INK.yellow}" stop-opacity=".24"/><stop offset=".6" stop-color="${INK.yellow}" stop-opacity=".07"/><stop offset="1" stop-color="${INK.yellow}" stop-opacity="0"/></radialGradient>` +
  glow('n-pool-c', INK.cyan, 0.2) +
  glow('n-pool-y', INK.yellow, 0.17) +
  glow('n-pool-m', INK.magenta, 0.2) +
  glow('n-pool-v', INK.violet, 0.22) +
  `<mask id="n-low"><rect width="${W}" height="${H}" fill="url(#n-fade)"/></mask>` +
  `<mask id="n-high"><rect width="${W}" height="${H}" fill="url(#n-lost)"/></mask>` +
  `<mask id="n-wet"><rect y="${SHORE}" width="${W}" height="${H - SHORE}" fill="#fff"/></mask>` +
  `<pattern id="n-led" width="4" height="3.2" patternUnits="userSpaceOnUse"><rect width="4" height="1.1" fill="#000" opacity=".3"/></pattern>` +
  `<filter id="n-blur" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="5"/></filter>` +
  `<filter id="n-bloom" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="16"/></filter>` +
  // The wide light a lit field throws on the fronts beside it and into the haze.
  `<filter id="n-spill" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="40"/></filter>` +
  `<pattern id="n-ripple" width="23" height="5" patternUnits="userSpaceOnUse"><rect width="15" height="1.3" fill="#03040A" opacity=".7"/><rect x="9" y="2.6" width="14" height="1" fill="#03040A" opacity=".5"/></pattern>` +
  `<filter id="n-smear" x="-5%" y="-20%" width="110%" height="140%"><feGaussianBlur stdDeviation="1.6 9"/></filter>` +
  `</defs>` +
  `<rect width="${W}" height="${H}" fill="url(#n-sky)"/>` +
  // The city's light on the sky: a wide low dome of cyan, magenta and violet over the towers at the sides, and a
  // yellow glow low at the horizon.
  `<ellipse cx="800" cy="1000" rx="1100" ry="330" fill="url(#n-dome)"/>` +
  `<ellipse cx="60" cy="1000" rx="560" ry="660" fill="url(#n-dome)"/>` +
  `<ellipse cx="1540" cy="1000" rx="560" ry="660" fill="url(#n-dome)"/>` +
  `<ellipse cx="250" cy="1000" rx="470" ry="760" fill="url(#n-dome-v)"/>` +
  `<ellipse cx="1380" cy="1000" rx="500" ry="780" fill="url(#n-dome-m)"/>` +
  `<ellipse cx="1560" cy="1000" rx="330" ry="600" fill="url(#n-dome-v)"/>` +
  `<ellipse cx="40" cy="1000" rx="300" ry="560" fill="url(#n-dome-m)"/>` +
  `<ellipse cx="1130" cy="1000" rx="520" ry="230" fill="url(#n-dawn)"/>` +
  `<ellipse cx="330" cy="1000" rx="360" ry="170" fill="url(#n-dawn)"/>` +
  tag(silhouette(far2), `fill="url(#n-far2)"`) +
  tiled('far2', far2, 0.34, '-far2') +
  // The great towers, fading upward, with their columns of panels.
  `<g mask="url(#n-high)">` +
  tag(megaShape, `fill="url(#n-mega)"`) +
  TONES.map(tone => tag(megaEdges.of(tone), `fill="none" stroke="${INK[tone]}" stroke-width="1.3" opacity=".55"`)).join('') +
  `</g>` +
  `<rect y="440" width="${W}" height="560" fill="url(#n-haze)"/>` +
  `<rect y="380" width="${W}" height="620" fill="url(#n-dusk)"/>` +
  tag(silhouette(far), `fill="url(#n-far)"`) +
  tiled('far', far, 0.44, '-far') +
  `<rect y="560" width="${W}" height="440" fill="url(#n-haze)" opacity=".6"/>` +
  tag(silhouette(mid), `fill="url(#n-mid)"`) +
  tiled('mid', mid, 0.56, '') +
  tag(dimEdges, `fill="none" stroke="${INK.cyan}" stroke-width=".6" opacity=".3"`) +
  `<g mask="url(#n-high)" opacity=".45">` +
  `<use href="#n-back-ads" filter="url(#n-bloom)" opacity=".8"/>` +
  adTags(backAds, 'n-back-ads') +
  tag(backAds.darkBox, `fill="#05080E" opacity=".9"`) +
  `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${adNeon(backAds)}</g>` +
  `</g>` +
  `<g fill="none" stroke-linecap="round" opacity=".6">` +
  SIGN_TONES.map(tone => tag(signPaths(backSigns, tone, 'box'), `stroke="${INK[tone]}" stroke-width=".8"`)).join('') +
  SIGN_TONES.map(tone => tag(signPaths(backSigns, tone, 'glyphs'), `stroke="${tone === 'cyan' ? INK.pale : INK[tone]}" stroke-width=".9"`)).join('') +
  tag(dots(beacons.filter(b => !b.near), 1.1), `fill="${INK.pale}"`) +
  `</g>` +
  `<rect y="540" width="${W}" height="460" fill="url(#n-haze)"/>` +
  // The tower that stands over all, with what it carries.
  tag(leadShape, `fill="url(#n-lead)"`) +
  tag(leadRibs, `fill="none" stroke="${INK.violet}" stroke-width=".8" opacity=".42"`) +
  tag(leadBands, `fill="none" stroke="${INK.cyan}" stroke-width="1.2" opacity=".6"`) +
  `<use href="#n-lead-ads" filter="url(#n-spill)" opacity=".3"/>` +
  `<use href="#n-lead-ads" filter="url(#n-bloom)" opacity=".55"/>` +
  `<g opacity=".52">${adTags(leadAds, 'n-lead-ads')}</g>` +
  tag(leadAds.darkBox, `fill="#05080E" opacity=".9"`) +
  `<g fill="none" stroke-linecap="round" stroke-linejoin="round">` +
  adNeon(leadAds) +
  TONES.map(tone => tag(leadEdges.of(tone), `stroke="${INK[tone]}" stroke-width="1.3" opacity=".8"`)).join('') +
  ['yellow', 'magenta'].map(tone => tag(dots(leadBeacons.filter(o => o.tone === tone), 1.6), `fill="${INK[tone]}" stroke="none"`)).join('') +
  `</g>` +
  tag(holoTowers, `fill="#0A0F1C"`) +
  tag(silhouette(mid2), `fill="${LAYERS.mid2.fill}"`) +
  windowTags('mid2') +
  tag(dimEdges2, `fill="none" stroke="${INK.cyan}" stroke-width=".7" opacity=".34"`) +
  `<rect y="640" width="${W}" height="360" fill="url(#n-haze)" opacity=".5"/>` +
  tag(silhouette(fore), `fill="${LAYERS.fore.fill}"`) +
  tag(extras.fore, `fill="${LAYERS.fore.fill}"`) +
  tag(cranes, `fill="none" stroke="#0A111C" stroke-width="1.7" stroke-linejoin="round"`) +
  tag(dots(pads.filter(o => !o.near), 1.3), `fill="${INK.magenta}" opacity=".85"`) +
  windowTags('fore') +
  // The tower with the column of light.
  tag(shaftLight, `fill="url(#n-shaft)" filter="url(#n-blur)"`) +
  tag(shaftTower, `fill="#0A0F1C"`) +
  `<rect x="${SHAFT.x + 1}" y="${H - SHAFT.top + 1}" width="1.4" height="${SHAFT.top - 120}" fill="${INK.cyan}" opacity=".7"/>` +
  `<rect x="${SHAFT.x + SHAFT.w - 2.4}" y="${H - SHAFT.top + 1}" width="1.4" height="${SHAFT.top - 120}" fill="${INK.cyan}" opacity=".7"/>` +
  washTags('fore') +
  `<g opacity=".7">` +
  `<use href="#n-fore-ads" filter="url(#n-spill)" opacity=".3"/>` +
  `<use href="#n-fore-ads" filter="url(#n-bloom)" opacity=".7"/>` +
  `<g opacity=".7">${adTags(foreAds, 'n-fore-ads')}</g>` +
  tag(foreAds.darkBox, `fill="#05080E" opacity=".9"`) +
  `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${adNeon(foreAds)}</g>` +
  `</g>` +
  `<rect y="620" width="${W}" height="380" fill="url(#n-haze)"/>` +
  `<g mask="url(#n-low)"><g transform="skewX(-11)" fill="url(#n-sheet)">${veil}</g></g>` +
  // The highway runs behind the near towers.
  tag(highway, `fill="#060A11"`) +
  tag(highwayLamps, `fill="none" stroke="${INK.warm}" stroke-width="1.5" stroke-dasharray=".1 14" stroke-linecap="round" opacity=".7"`) +
  tag(silhouette(near) + extras.near, `fill="${LAYERS.near.fill}"`) +
  tag(braces, `fill="none" stroke="${INK.cyan}" stroke-width=".8" opacity=".16"`) +
  windowTags('near') +
  tag(stilts, `fill="none" stroke="#0A0E16" stroke-width="1.6"`) +
  pools +
  washTags('near') +
  `<use href="#n-holos" filter="url(#n-spill)" opacity=".36"/>` +
  `<use href="#n-ads" filter="url(#n-spill)" opacity=".36"/>` +
  `<use href="#n-holos" filter="url(#n-bloom)" opacity=".6"/>` +
  `<g opacity=".46">${holoTags}</g>` +
  `<use href="#n-ads" filter="url(#n-bloom)" opacity=".7"/>` +
  `<g opacity=".56">${adTags(ads, 'n-ads')}</g>` +
  tag(signs.map(s => s.box).join('') + ads.darkBox, `fill="#04070B" opacity=".92"`) +
  `<use href="#n-neon" filter="url(#n-blur)"/>` +
  neon +
  tag(track + bridge, `fill="#04060A"`) +
  tag(kerbs, `fill="none" stroke="#1E4350" stroke-width=".9"`) +
  stationGlow +
  tag(station, `fill="#04060A"`) +
  tag(rail, `fill="url(#n-rail)"`) +
  tag(railLine, `fill="none" stroke="${INK.cyan}" stroke-width=".9" opacity=".24"`) +
  // The water: dark, with the lights above it drawn again upside down, squeezed and smeared.
  `<rect y="${SHORE}" width="${W}" height="${H - SHORE}" fill="url(#n-deep)"/>` +
  `<g mask="url(#n-wet)"><g transform="matrix(1 0 0 -.45 0 ${f(SHORE * 1.45)})" filter="url(#n-smear)" opacity=".38">` +
  `<use href="#n-holos"/><use href="#n-ads"/><use href="#n-fore-ads"/><use href="#n-neon"/>` +
  `</g></g>` +
  `<rect y="${SHORE}" width="${W}" height="${H - SHORE}" fill="url(#n-ripple)"/>` +
  `<rect y="${SHORE - 0.6}" width="${W}" height="1.2" fill="${INK.cyan}" opacity=".22"/>` +
  `<rect y="${SHORE - 70}" width="${W}" height="70" fill="url(#n-mist)"/>` +
  (DIM > 0 ? `<rect width="${W}" height="${H}" fill="#000" opacity="${DIM}"/>` : '') +
  `</svg>`

// The tables the shader reads: the near towers a light can pass behind, the signs and panels a glitch can strike,
// the two roads, and how high the monorail's beam and the shore stand.
const towerRows = []
for (const b of near) {
  for (const k of b.blocks) {
    if (k.top > 135 && !k.bottom) towerRows.push([Math.round(k.x), Math.round(k.x + k.w), Math.round(k.top)])
  }
}
// The holograms are left out: a glitch stays a small patch.
// What moves where the shader plays, and has to be told where the picture has it.
// Screens whose picture runs or changes: the near panels, the holograms and the tall tower's upper panels, but only
// those that nothing drawn later crosses (the monorail's beam, the station, the bridge and its stays, the roads).
const clear = o => {
  const low = H - o.y - o.h
  const high = H - o.y
  const beam = Math.max(railTop(o.x), railTop(o.x + o.w))
  if (low < beam + 22 && high > Math.min(railTop(o.x), railTop(o.x + o.w)) - 6) return false
  if (o.x + o.w > BRIDGE.x - 200 && o.x < BRIDGE.x + 200 && low < BRIDGE.top) return false
  return low > 128 && o.w >= 12 && o.h >= 12
}
const screenRows = [...ads.list, ...holos, ...leadAds.list.filter(o => H - o.y - o.h > 300)]
  .filter(clear)
  .slice(0, 40)
  .map(o => [Math.round(o.x), Math.round(H - o.y - o.h), Math.round(o.w), Math.round(o.h)])
// Search lights: on three of the great towers, one in each strip beside the text and one far right.
const beamRows = [megaTops[1], megaTops[4], megaTops[6]].map(([x, top], i) => [x, top, i * 2.1])
// Lamps that blink: on masts, landing decks, cranes, the tall tower and the bridge. Each: where, and its color
// (0 pale, 1 yellow, 2 magenta).
const tones3 = { pale: 0, yellow: 1, magenta: 2 }
const blinkRows = [...beacons.filter(o => o.near), ...leadBeacons, ...pads, { x: BRIDGE.x, y: H - BRIDGE.top - 23, tone: 'yellow' }]
  .filter(o => o.y > 330)
  .slice(0, 30)
  .map(o => [Math.round(o.x), Math.round(H - o.y), tones3[o.tone] ?? 0])
// Roofs that steam: a handful of the nearer towers, spread across the picture.
const ventRows = []
for (const b of fore) {
  const at = b.x + b.w / 2
  if (b.top > 120 && b.top < 250 && !b.gate && ventRows.every(row => Math.abs(row[0] - at) > 190)) ventRows.push([Math.round(at), Math.round(b.top)])
}
const signRows = [...signs, ...ads.list].map(s => [Math.round(s.x), Math.round(H - s.y - s.h), Math.round(s.w), Math.round(s.h)])
const rows = list => list.map(row => `  [${row.join(', ')}],`).join('\n')
const tables =
  `// <tables> written by tools/generate.mjs\n` +
  `const TOWERS = table([\n${rows(towerRows)}\n])\nconst TOWER_COUNT = ${towerRows.length}\n` +
  `const SIGNS = table([\n${rows(signRows)}\n])\nconst SIGN_COUNT = ${signRows.length}\n` +
  `const SCREENS = table([\n${rows(screenRows)}\n])\nconst SCREEN_COUNT = ${screenRows.length}\n` +
  `const BEAMS = table([\n${rows(beamRows)}\n])\nconst BEAM_COUNT = ${beamRows.length}\n` +
  `const BLINKS = table([\n${rows(blinkRows)}\n])\nconst BLINK_COUNT = ${blinkRows.length}\n` +
  `const VENTS = table([\n${rows(ventRows.slice(0, 7))}\n])\nconst VENT_COUNT = ${Math.min(ventRows.length, 7)}\n` +
  `const ROADS = table([\n${rows(roads)}\n])\nconst ROAD_ENDS = table([\n${rows(roadEnds)}\n])\n` +
  `const RAIL_SIDE = ${RAIL.side}\nconst RAIL_MID = ${RAIL.mid}\nconst RAIL_AT = ${RAIL.at}\nconst RAIL_FLAT = ${RAIL.flat}\nconst RAIL_RISE = ${RAIL.rise}\n` +
  `const STATION = ${STATION}\nconst SHORE = ${H - SHORE}\n` +
  `// </tables>`

if (!ARGS.includes('--no-write')) {
  writeFileSync(
    join(ROOT, 'hooks', 'still.ts'),
    '// Written by tools/generate.mjs: change that and run it again.\n' +
      '/** The still picture of Neon Horizon, as Svg source: what shows alone wherever the shader does not play, and under it where it does. */\n' +
      `export const STILL =\n  ${JSON.stringify(svg)}\n`,
  )
  const scenePath = join(ROOT, 'hooks', 'scene.ts')
  if (existsSync(scenePath)) {
    const source = readFileSync(scenePath, 'utf8')
    const next = source.replace(/\/\/ <tables>[\s\S]*?\/\/ <\/tables>/, tables)
    if (next !== source) writeFileSync(scenePath, next)
  }
}

const at = ARGS.indexOf('--preview')
if (at !== -1 && ARGS[at + 1]) writeFileSync(ARGS[at + 1], svg)

console.log(
  `svg ${svg.length} characters, ${svg.split('<').length - 1} tags; ${far.length + mid.length + fore.length + near.length} buildings; ` +
    `${signs.length} signs, ${ads.list.length}+${foreAds.list.length}+${backAds.list.length} panels, ${holos.length} holograms; ` +
    `${towerRows.length} tower rows, ${signRows.length} glitch rows`,
)
if (ARGS.includes('--tables')) console.log(tables)
