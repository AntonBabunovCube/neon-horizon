// Neon Horizon. What moves over the still city: fine rain, small lights flying between the towers, windows and
// screens that breathe, run and change, haze that drifts, search lights that lean about, lamps that blink, steam
// from roofs, trains on the monorail, cars on the roads, streets of small lights far off in the air, two cabins and a
// band of writing on the lattice tower, water that shows the city upside down, a faint light at the pointer and a
// yellow line behind it, a short glitch on one sign now and then, a yellow pulse the mod sets off, and scan lines.
// Everything here is light added over the Svg, or a thin veil that dims it: the city itself is the Svg, drawn by
// tools/generate.mjs, which also writes the tables below.
// Passes: "turned" reads once which way up the Svg comes, "glow" keeps the pointer's light (a quarter-scale buffer
// that fades in under a second), "follow" keeps a point that chases the pointer, "trail" keeps the curve that point
// draws (fading in under two seconds),
// "flash" keeps the yellow pulse (one texel), "city" draws over every pixel, "screens" lets the pictures on some
// panels run or change, "steam" rises from roofs, "traffic" lays the flying lights on top, near and far, "blinks" the
// lamps that blink and the lattice tower's cabins, "train" the trains on the monorail, and "cars" the cars on the roads.
import {
  abs, buffer, clamp, composer, cos, dot, dt, exp, first, floor, int, length, max, min, mix, mod, normalize, picture,
  pointers,
  scene, shader, shapes, sin, size, smoothstep, sqrt, step, table, time, unsigned, values, vec2, vec3, vec4,
} from 'claude-code/shader'
import type { Buffer } from 'claude-code/shader'

// The picture is 2000 by 1250 units, laid over the window from its bottom edge and its middle, and cut at the sides or
// the top: the Svg's own viewBox and preserveAspectRatio, said again here. It counts across from the left end of the
// city as tools/generate.mjs draws it, 1600 wide, and shows 200 more at each side: so it runs from LEFT to RIGHT.
// `seen` is how many points one unit of the picture is.
const WIDE = 2000
const TALL = 1250
const LEFT = -200
const RIGHT = 1800
const MIDDLE = 800
const seen = () => max(max(size.x / WIDE, size.y / TALL), 0.05)

// Inks, as the Svg has them.
const CYAN = vec3(0, 0.94, 1)
const PALE = vec3(0.78, 0.98, 1)
const YELLOW = vec3(0.99, 0.93, 0.04)
// The yellow where it burns hottest: the core of the pointer's trail.
const HOT = vec3(1, 0.97, 0.72)
const MAGENTA = vec3(0.94, 0.22, 0.62)
const VIOLET = vec3(0.6, 0.36, 0.96)
const RED = vec3(1, 0.26, 0.2)
const WARM = vec3(1, 0.93, 0.72)
// The two colors a glitch alone has.
const GLITCH_RED = vec3(1, 0.165, 0.3)
const GLITCH_PINK = vec3(1, 0.17, 0.84)

// What the mod sets while the scene plays: 1 while a pulse is asked for, else 0.
const live = values({ pulse: [0, 1] })

// <tables> written by tools/generate.mjs
const TOWERS = table([
  [-30, 29, 255, 0],
  [29, 76, 266, 0],
  [42, 72, 308, 0],
  [76, 122, 343, 0],
  [128, 183, 310, 0],
  [183, 229, 263, 0],
  [190, 222, 290, 0],
  [196, 215, 318, 0],
  [199, 213, 337, 0],
  [240, 293, 269, 0],
  [259, 289, 320, 0],
  [293, 334, 249, 0],
  [297, 317, 273, 0],
  [339, 385, 192, 0],
  [392, 422, 177, 0],
  [401, 420, 200, 0],
  [430, 471, 232, 0],
  [475, 507, 203, 0],
  [520, 533, 181, 0],
  [535, 585, 183, 0],
  [538, 561, 211, 0],
  [540, 548, 225, 0],
  [1132, 1164, 221, 0],
  [1281, 1312, 195, 0],
  [1318, 1366, 293, 0],
  [1366, 1418, 196, 0],
  [1455, 1498, 197, 0],
  [1498, 1538, 322, 0],
  [1538, 1574, 362, 0],
  [1542, 1568, 406, 0],
  [1583, 1634, 288, 0],
  [529, 559, 384, 1],
  [258, 300, 533, 1],
  [150, 194, 596, 1],
  [56, 94, 579, 1],
  [1180, 1224, 495, 1],
  [1332, 1360, 485, 1],
  [1475, 1521, 577, 1],
  [384, 466, 428, 1],
  [409, 441, 488, 1],
  [1132, 1156, 384, 1],
  [1071, 1119, 312, 1],
  [1083, 1107, 526, 1],
  [1570, 1629, 255, 0],
  [1629, 1676, 266, 0],
  [1642, 1672, 308, 0],
  [1676, 1722, 343, 0],
  [1728, 1783, 310, 0],
  [1783, 1829, 263, 0],
  [1790, 1822, 290, 0],
  [1796, 1815, 318, 0],
  [1799, 1813, 337, 0],
  [-234, -182, 196, 0],
  [-145, -102, 197, 0],
  [-102, -62, 322, 0],
  [-62, -26, 362, 0],
  [-58, -32, 406, 0],
  [-17, 34, 288, 0],
  [1750, 1794, 596, 1],
  [1656, 1694, 579, 1],
  [-125, -79, 577, 1],
])
const TOWER_COUNT = 61
const SIGNS = table([
  [89, 292, 27, 18],
  [142, 203, 25, 17],
  [228, 200, 16, 50],
  [1167, 160, 21, 14],
  [144, 177, 30, 20],
  [248, 218, 29, 17],
  [32, 153, 30, 15],
  [31, 176, 42, 20],
  [191, 201, 31, 17],
  [296, 207, 35, 24],
  [479, 163, 16, 30],
  [351, 141, 23, 40],
  [394, 149, 25, 11],
  [1508, 270, 20, 43],
  [1506, 172, 28, 66],
  [1320, 253, 43, 26],
  [1135, 182, 26, 18],
  [1462, 147, 19, 35],
  [1057, 342, 14, 60],
])
const SIGN_COUNT = 19
const SCREENS = table([
  [144, 177, 30, 20],
  [248, 218, 29, 17],
  [31, 176, 42, 20],
  [191, 201, 31, 17],
  [296, 207, 35, 24],
  [1508, 270, 20, 43],
  [220, 286, 37, 70],
  [406, 379, 38, 35],
  [406, 344, 38, 31],
])
const SCREEN_COUNT = 9
const BEAMS = table([
  [279, 533, 0],
  [1202, 495, 2.1],
  [1498, 577, 4.2],
])
const BEAM_COUNT = 3
const BLINKS = table([
  [1095, 620, 3],
  [1072, 415, 3],
  [1118, 413, 3],
  [57, 321, 2],
  [85, 355, 1],
  [167, 301, 1],
  [228, 345, 1],
  [258, 217, 1],
  [577, 229, 0],
  [624, 175, 1],
  [649, 199, 0],
  [750, 176, 1],
  [851, 153, 0],
  [927, 151, 0],
  [1029, 200, 2],
  [1172, 181, 0],
  [1201, 349, 1],
  [1300, 348, 1],
  [1423, 250, 1],
  [1523, 348, 0],
  [1619, 399, 2],
  [368, 226, 1],
  [415, 218, 2],
  [672, 109, 0],
  [879, 145, 0],
  [1040, 183, 1],
  [1202, 208, 2],
  [1301, 220, 2],
  [1347, 311, 2],
  [1430, 192, 1],
  [412, 512, 1],
  [425, 528, 2],
])
const BLINK_COUNT = 32
const VENTS = table([
  [158, 284],
  [376, 215],
  [575, 216],
  [995, 187],
  [1203, 265],
  [1414, 239],
])
const VENT_COUNT = 6
const ROADS = table([
  [-210, 1, 777, 133],
  [1810, -1, 1002, 133],
])
const ROAD_ENDS = table([
  [0, 0, 70],
  [818, 186, 0],
])
const RAIL_SIDE = 242
const RAIL_MID = 192
const RAIL_AT = 860
const RAIL_FLAT = 60
const RAIL_RISE = 280
const STATION = 425
const SHORE = 92
const LIFT = 36
const TOWER_X = 1095
const TOWER_FOOT = 224
const METER = 1.1892
// </tables>

// Numbers from cells: an integer mix, and ten bits of it as a number from 0 to 1.
const mixed = (ix: number, iy: number, salt: number) => {
  let h = int(ix) * 0x27d4eb2f + int(iy) * 0x165667b1 + salt
  h = (h ^ (h >>> 15)) * 0x2c1b3c6d
  h = (h ^ (h >>> 12)) * 0x297a2d39
  return h ^ (h >>> 15)
}
const share = (h: number, from: number) => unsigned((h >>> from) & 1023) / 1024

// How far a point is outside the column of text, 0 to 1: the column is as wide as the prompt box and stands over it.
// Before the app has measured the box, take a column 784 points wide in the middle. Whatever moves is held down
// inside the column, so what passes behind the words stays gentle.
const marginOf = (x: number) => {
  const known = step(0.001, composer.z - composer.x)
  const middle = mix(0.5, (composer.x + composer.z) * 0.5, known) * size.x
  const half = mix(392, (composer.z - composer.x) * 0.5 * size.x + 24, known)
  return smoothstep(half - 70, half + 50, abs(x - middle))
}

// Which way up the picture of the Svg is handed to a shader is written nowhere, so it is read off the picture once:
// tools/generate.mjs draws a strip of dark green along the picture's bottom edge, under the water drawn here, and
// nothing else in the picture is greener than it is red and blue. 1 where that strip comes at the top.
const WEIGH = vec3(0.3, 0.55, 0.15)
const turned = buffer({ size: [1, 1], filter: 'nearest', once: true }, (): vec4 => {
  const edge = (1.5 * seen()) / size.y
  let low = 0
  let high = 0
  for (const across of [0.1, 0.3, 0.5, 0.7, 0.9]) {
    const foot = scene.sample(vec2(across, edge)).rgb
    const head = scene.sample(vec2(across, 1 - edge)).rgb
    low += foot.g - max(foot.r, foot.b)
    high += head.g - max(head.r, head.b)
  }
  return vec4(step(low + 0.02, high), 0, 0, 1)
})

// The pointer's light: a faint round glow that lingers a moment where the pointer was. A press does nothing more.
const glow: Buffer = buffer({ scale: 0.25, float: 16, filter: 'linear' }, (p): vec4 => {
  let lit = first ? 0 : glow.sample(p.uv).r * exp(-dt / 0.55)
  for (const finger of pointers) {
    const d = length(vec2(p.point - finger.at))
    const here = 1 - smoothstep(0, 0.5, finger.gone)
    lit = max(lit, here * (1 - 0.4 * finger.over) * exp(-(d * d) / 15000))
  }
  return vec4(lit, 0, 0, 1)
})

// The follower: a point that chases the pointer and is always a moment behind it. The trail is drawn where the
// follower goes, not where the pointer is, so a hasty or shaky stroke comes out calm. Its last three places are
// kept, for the trail to bend through. Texel 0: where the follower is, and where it was a frame ago. Texel 1: where
// it was the frame before that, and whether a pointer was in the window.
const follow: Buffer = buffer({ size: [2, 1], float: 32, filter: 'nearest' }, (p): vec4 => {
  const kept = follow.at(vec2(0, 0))
  const older = follow.at(vec2(1, 0))
  const seen = first ? 0 : older.z
  let target = vec2(kept.xy)
  let present = 0
  // A press comes as one more pointer at the same place: the last one that is there leads.
  for (const finger of pointers) {
    const here = 1 - step(0.0001, finger.gone)
    target = vec2(mix(target, finger.at, here))
    present = max(present, here)
  }
  // Where the pointer has just come into the window, or leapt, the follower is set down beside it and draws nothing.
  const leap = length(vec2(target - kept.xy))
  const landed = max(max(1 - seen, step(260, leap)), first ? 1 : 0)
  const eased = vec2(kept.xy + (target - kept.xy) * (1 - exp(-dt / 0.024)))
  if (p.cell.x > 0.5) return vec4(mix(kept.zw, target, landed), present, 0)
  return vec4(mix(eased, target, landed), mix(kept.xy, target, landed))
})
// The stretch of the trail drawn this frame: a curve from halfway between the follower's two older places to halfway
// between its two newer ones, bent toward the place in the middle. Each frame's curve begins where the last one ended
// and leaves it in the same direction, so the whole trail is one smooth line with no corners, however few frames a
// stroke took.
const stretch = () => {
  const kept = follow.at(vec2(0, 0))
  const older = follow.at(vec2(1, 0))
  return { from: vec2((older.xy + kept.zw) * 0.5), bend: vec2(kept.zw), to: vec2((kept.zw + kept.xy) * 0.5) }
}
const BENDS = 6

// The pointer's trail: light laid down along that curve, which dies away in under two seconds. It is laid strongest
// in a fast stroke and not at all where the follower rests, so no dot stays lit under a pointer that stands still.
// Three texels to four points: sharp enough that the line stays a line, at half the cost of a buffer as sharp as
// the window.
const trail: Buffer = buffer({ scale: 0.75, float: 16, filter: 'linear' }, (p): vec4 => {
  // It fades by a share each frame, and by a little more, so that it ends and does not linger as a ghost.
  let line = first ? 0 : max(trail.at(p.cell).r * exp(-dt / 1.1) - 0.02 * dt, 0)
  const curve = stretch()
  // How far this point is from the curve, taken as six short straight pieces.
  let d = 100000
  let from = curve.from
  for (let k = 1; k <= BENDS; k++) {
    const t = k / BENDS
    const to = vec2(curve.from * ((1 - t) * (1 - t)) + curve.bend * (2 * t * (1 - t)) + curve.to * (t * t))
    const run = vec2(to - from)
    const along = clamp(dot(vec2(p.point - from), run) / max(dot(run, run), 0.0001), 0, 1)
    d = min(d, length(vec2(p.point - from - run * along)))
    from = to
  }
  const speed = length(vec2(curve.to - curve.from)) / max(dt, 0.004)
  const power = smoothstep(6, 60, speed) * (0.62 + 0.38 * smoothstep(120, 900, speed))
  line = max(line, power * exp(-(d * d) / 9))
  return vec4(line, 0, 0, 1)
})

// The pulse: it rises with the value the mod sets and dies away by itself in about two seconds.
const flash: Buffer = buffer({ size: [1, 1], float: 16, filter: 'nearest' }, (): vec4 => {
  const was = first ? 0 : flash.at(vec2(0, 0)).r
  return vec4(max(live.pulse, was * exp(-dt / 0.8)), 0, 0, 1)
})

// One layer of rain: thin streaks falling down and a little to the left, as the sheets of haze in the Svg lean.
// `wide` is a column's width, `fall` the speed, both in points; `long` a streak's length.
const rain = (q: vec2, wide: number, fall: number, long: number, salt: number, sharp: number) => {
  const across = q.x - 0.194 * q.y
  const column = floor(across / wide)
  const h = mixed(column, salt, 77)
  // Drops follow one another at least four tenths of a second apart, so no spot blinks.
  const apart = fall * (0.45 + 0.5 * share(h, 0))
  const speed = fall * (0.8 + 0.4 * share(h, 10))
  const behind = mod(q.y + mod(time, 512) * speed + share(h, 20) * apart, apart)
  const off = abs(across - (column + 0.2 + 0.6 * share(h, 4)) * wide)
  const streak = (1 - smoothstep(0, long * (0.7 + 0.6 * share(h, 14)), behind)) * clamp((0.75 - off) * sharp + 0.5, 0, 1)
  // Not every column rains.
  return streak * step(share(h, 7), 0.5)
}

// How far the water squeezes what it shows, and at how many heights it reads it.
const SQUEEZE = 0.33
const STREAKS = 5

const city = picture(p => {
  const q = p.point
  const unit = seen()
  // Where this pixel is in the picture: across from its left edge, and up from its bottom edge.
  const x = MIDDLE + (q.x - size.x * 0.5) / unit
  const y = q.y / unit
  const margin = marginOf(q.x)
  const hush = 0.35 + 0.65 * margin
  const sharp = 1 / p.px

  // Where this pixel is in the picture of the Svg.
  const flip = turned.at(vec2(0, 0)).r
  const under = vec2(p.uv.x, mix(p.uv.y, 1 - p.uv.y, flip))
  // Below the shore lies the water. It shows the city above it upside down, squeezed to a third of its height, so that
  // the lattice tower lies on it up to its main deck. Ripples run toward the window's edge, fine by the shore and broad
  // near by. They carry each row a little to one side and the other, and what stands there is read at five heights at
  // once, so windows and signs draw out into streaks of light.
  const wet = step(y, SHORE)
  let still = vec3(0, 0, 0)
  if (y < SHORE) {
    const deep = SHORE - y
    const swell = 6 * sqrt(deep) - time * 1.1
    for (let k = 0; k < STREAKS; k++) {
      const aside = (sin(swell + k * 0.7) * 1.1 + sin(swell * 0.43 + time * 1.1 + x * 0.03 + k * 0.4) * 1.7) * (0.3 + deep * 0.026)
      const high = ((SHORE + deep / SQUEEZE + (k - 2) * (2 + deep * 0.05)) * unit) / size.y
      still = vec3(still + scene.sample(vec2(p.uv.x + (aside * unit) / size.x, mix(high, 1 - high, flip))).rgb / STREAKS)
    }
    const ripple = 0.78 + 0.22 * sin(swell * 1.7 + 2.2 * sin(x * 0.031 + time * 0.3) + 1.1 * sin(x * 0.083 - time * 0.2))
    still = vec3(still * (0.85 * exp(-deep / 120) * ripple) + vec3(0.006, 0.01, 0.018))
  } else {
    still = vec3(scene.sample(under).rgb)
  }
  const bright = dot(still, WEIGH)
  // What counts as a lamp. The Svg is laid about a fifth darker than it is drawn (DIM in tools/generate.mjs), and
  // these two marks are set for that.
  const lamp = smoothstep(0.08, 0.29, bright)
  // Haze lies low over the city and thins upward.
  const low = 1 - smoothstep(60, 640, y)

  let light = vec3(0, 0, 0)
  let veil = 0

  // Windows and screens breathe: soft patches of the city are a little brighter now and then, slowly. The patches
  // have no edges, so a large screen shimmers and does not break into blocks.
  const wave =
    sin(x * 0.19 + time * 0.33 + 2.6 * sin(y * 0.071 + time * 0.11)) *
    sin(y * 0.23 - time * 0.27 + 2.2 * sin(x * 0.053 - time * 0.09))
  const breath = max(0, wave - 0.35) * 1.5
  light = vec3(light + still * lamp * breath * 0.4 * hush)
  // A soft band of light climbs the screens every seven seconds.
  const climb = mod(y - time * 38, 266) - 133
  light = vec3(light + still * lamp * exp(-(climb * climb) / 70) * 0.5 * hush)

  // Writing runs along the band of light about the lattice tower's main deck: the band is the one thing there that is
  // magenta, so it is known by its color.
  const deck = step(abs(x - TOWER_X), 26) * step(abs(y - TOWER_FOOT - 154 * METER), 9)
  const band = deck * smoothstep(0.03, 0.12, min(still.r, still.b) - still.g)
  const letter = step(share(mixed(floor((x + time * 6) / 1.7), 5, 41), 0), 0.56)
  light = vec3(light + MAGENTA * (band * letter * 0.5))
  veil = band * (1 - letter) * 0.7

  // Haze drifts: slow banks of faint light between the towers, cyan to one side and violet to the other.
  const bank =
    0.5 + 0.5 * sin(x * 0.0061 + time * 0.07) * sin(y * 0.0083 - time * 0.05 + x * 0.0021) +
    0.25 * sin((x + y) * 0.013 - time * 0.04)
  const fog = mix(vec3(0, 0.62, 0.68), vec3(0.4, 0.24, 0.66), 0.5 + 0.5 * sin(x * 0.0043 + 1 + time * 0.02))
  light = vec3(light + fog * 0.045 * clamp(bank, 0, 1.25) * low * hush)

  // Search lights: three thin cones of pale light that lean slowly this way and that from the tops of great towers.
  for (let i = 0; i < BEAM_COUNT; i++) {
    const beam = BEAMS.at(i)
    const lean = 0.5 * sin(time * 0.11 + beam.z) + 0.22 * sin(time * 0.047 + beam.z * 2)
    const aim = vec2(sin(lean), cos(lean))
    const from = vec2(vec2(x, y) - vec2(beam.x, beam.y + 4))
    const along = dot(from, aim)
    const off = from.x * aim.y - from.y * aim.x
    const wide = 2 + along * 0.034
    const cone = step(0, along) * exp(-(off * off) / (wide * wide)) * exp(-along / 250)
    light = vec3(light + mix(PALE, VIOLET, 0.3) * cone * 0.085 * hush)
  }

  // Rain: a near layer and a far one.
  const drops = rain(q, 9, 760, 34, 3, sharp) * 0.17 + rain(q, 6, 520, 16, 11, sharp) * 0.08
  light = vec3(light + PALE * drops * hush)

  // The pointer's light, barely there: the haze about it is a touch more cyan, and the windows and signs near it a
  // touch brighter in their own colors.
  const near = glow.sample(p.uv).r * (0.4 + 0.6 * margin)
  light = vec3(light + CYAN * near * (0.01 + 0.028 * low) + still * near * 0.16)
  // The pointer's trail, as a neon tube: where it is fresh a thin hot core, a yellow line about that, and a faint
  // halo. Each is a higher power of the light laid down, so as the light dies the core goes first, then the line
  // thins, and the halo is the last to leave: the trail tapers to nothing behind the pointer.
  const quiet = 0.4 + 0.6 * margin
  const laid = min(trail.sample(p.uv).r, 1)
  const thread = laid * laid * laid
  light = vec3(light + (YELLOW * (0.2 * laid * laid + 0.8 * thread) + HOT * 0.5 * smoothstep(0.78, 1, laid)) * quiet)
  // A small spark rides at the head of the trail while it moves.
  const head = stretch()
  const pace = length(vec2(head.to - head.from)) / max(dt, 0.004)
  const off = length(vec2(q - head.to))
  light = vec3(light + HOT * 0.55 * smoothstep(20, 220, pace) * exp(-(off * off) / 5) * quiet)

  // A glitch: every 30 to 60 seconds one sign or panel breaks up for a third of a second, in red and pink.
  const slot = floor(time / 45)
  const hs = mixed(slot, 3, 19)
  const since = time - (slot * 45 + 15 * share(hs, 0))
  const struck = step(0, since) * step(since, 0.32)
  const sign = SIGNS.at(floor(share(hs, 10) * SIGN_COUNT))
  // Only a band of the sign, 46 units high at most, so the patch that changes stays small.
  const patch = min(sign.w, 46)
  const foot = sign.y + (sign.w - patch) * share(hs, 20)
  const inside =
    step(sign.x - 4, x) * step(x, sign.x + sign.z + 4) * step(foot - 2, y) * step(y, foot + patch + 2) * struck
  // It changes once on the way: two looks, each a sixth of a second.
  const look = floor(since / 0.16)
  const hr = mixed(floor(y / 4.5), look + slot * 7, 91)
  const slip = (share(hr, 0) - 0.5) * 26 * step(share(hr, 5), 0.6)
  const torn = scene.sample(vec2(under.x + (slip * unit) / size.x, under.y)).rgb
  const split = scene.sample(vec2(under.x + ((slip + 4) * unit) / size.x, under.y)).rgb
  const tone = share(hr, 10)
  const weight = 0.3 + dot(torn, vec3(0.4, 0.4, 0.4))
  let broken = vec3(split.r, torn.g, torn.b)
  broken = mix(broken, vec3(GLITCH_RED * weight), step(tone, 0.34))
  broken = mix(broken, vec3(GLITCH_PINK * weight), step(0.34, tone) * step(tone, 0.5))
  light = mix(light, broken, inside)
  veil = mix(veil, 1, inside)

  // The pulse: the city's lights turn yellow and brighter, and a yellow glow rises from the horizon.
  const pulse = flash.at(vec2(0, 0)).r * (0.5 + 0.5 * margin)
  light = vec3(light + YELLOW * (bright * 1.35 * lamp + 0.1 * low) * pulse)
  veil = veil + (1 - veil) * 0.55 * lamp * pulse

  // Behind the column of text the city runs on, but dimmed, so the words stay easy to read.
  veil = veil + (1 - veil) * 0.5 * (1 - margin)

  // Scan lines: a fine dimming every three points, and one faint bar that rolls up the window.
  const lines = 0.5 + 0.5 * cos(q.y * 2.0944)
  veil = veil + (1 - veil) * 0.07 * lines * (0.5 + 0.5 * margin)
  const roll = mod(q.y - time * 30, size.y + 240) - 120
  light = vec3(light + PALE * 0.014 * exp(-(roll * roll) / 3600) * hush)

  // Over the water this pass shows the wavering picture in place of the Svg's own.
  return vec4(light + still * ((1 - veil) * wet), mix(veil, 1, wet))
})

// Flying lights. Each keeps a lane: how high it flies (units from the city's own foot; none above 700, as a wide, low
// window shows the picture's lower two thirds only), how fast (units a second, to the right or with a minus to the left),
// where on its lap it starts, and its color. A lap is 2100 units, so one crosses the picture in 35 to 70 seconds.
const LANES = table([
  [477, 46, 0.05, 0],
  [427, -38, 0.4, 1],
  [379, 54, 0.62, 2],
  [340, -31, 0.18, 0],
  [310, 42, 0.86, 3],
  [275, -50, 0.71, 1],
  [248, 34, 0.33, 4],
  [215, -44, 0.52, 0],
  [192, 57, 0.95, 2],
  [521, -29, 0.27, 3],
  [296, 61, 0.12, 0],
  [232, -36, 0.8, 4],
  [176, 40, 0.47, 1],
  [402, -55, 0.6, 2],
  [455, 33, 0.74, 0],
  [158, -48, 0.22, 3],
  [566, 37, 0.9, 2],
  [603, -43, 0.14, 0],
  [648, 31, 0.56, 1],
  [688, -34, 0.68, 4],
])
const LANE_COUNT = 20
const LAP = 2100
// Behind them, far off, four streets in the air: on each a line of small lights one way, pale, and one the other,
// red, as headlights and tail lights are, with gaps here and there. A street rises and sinks along its way, and its
// lights pass behind every tower that stands out, near or far.
const STREETS = 4
const STREET_LIGHTS = 56
const CORNERS = table([[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]])

const traffic = shapes(
  { count: 6, instances: LANE_COUNT + STREETS * 2 * STREET_LIGHTS, cover: 0.03 },
  (vertex, instance) => {
    const unit = seen()
    // The first ones keep the lanes; all after them are the streets' lights.
    const far = step(LANE_COUNT - 0.5, instance)
    const lane = LANES.at(min(instance, LANE_COUNT - 1))
    const nth = instance - LANE_COUNT
    const line = floor(nth / STREET_LIGHTS)
    const street = floor(line / 2)
    const back = line - street * 2
    const rolled = mixed(nth, 5, 23)
    const place = (nth - line * STREET_LIGHTS + 0.8 * share(rolled, 0)) / STREET_LIGHTS
    const speed = mix(lane.y, (10 + 3 * street) * (1 - 2 * back), far)
    const way = speed > 0 ? 1 : -1
    const x = mod(mix(lane.z, place, far) * LAP + time * speed, LAP) + LEFT - 50
    const high = 372 + 62 * street + 24 * sin(x * 0.0052 + street * 2.3) + 5 * back
    const y = LIFT + mix(lane.x + 7 * sin(time * 0.31 + instance * 1.7), high, far)
    // A light dims as it passes behind a tower that stands higher than it flies: a near one, and for the streets'
    // lights the tall ones further back as well.
    let hidden = 0
    for (let i = 0; i < TOWER_COUNT; i++) {
      const tower = TOWERS.at(i)
      hidden = max(hidden, smoothstep(tower.x - 7, tower.x + 3, x) * smoothstep(tower.y + 7, tower.y - 3, x) * step(y, tower.z) * step(tower.w, far))
    }
    const corner = CORNERS.at(vertex)
    // The quad reaches 44 units back along the lane for the tail, and 6 ahead; a far light has no tail.
    const along = mix(-19 + corner.x * 25, corner.x * 3, far)
    const local = vec2(along, corner.y * mix(6, 3, far))
    const at = vec2(((x + way * local.x - MIDDLE) * unit + size.x * 0.5) / size.x, ((y + local.y) * unit) / size.y)
    return { at: vec2(at * 2 - 1), a: vec4(local, (1 - hidden) * mix(1, step(share(rolled, 12), 0.72) * (0.5 + 0.5 * share(rolled, 5)), far), mix(lane.w, 5 + back, far)) }
  },
  spot => {
    const u = spot.a.x
    const v = spot.a.y
    const head = exp(-(u * u + v * v) / 2.4)
    const tail = step(u, 0) * exp(u / 13) * exp(-(v * v) / 0.9) * 0.45
    const halo = exp(-(u * u + v * v) / 22) * 0.16
    let ink = CYAN
    ink = mix(ink, YELLOW, step(0.5, spot.a.w) * step(spot.a.w, 1.5))
    ink = mix(ink, MAGENTA, step(1.5, spot.a.w) * step(spot.a.w, 2.5))
    ink = mix(ink, PALE, step(2.5, spot.a.w) * step(spot.a.w, 3.5))
    ink = mix(ink, VIOLET, step(3.5, spot.a.w))
    const far = step(4.5, spot.a.w)
    ink = mix(ink, mix(WARM, RED, step(5.5, spot.a.w)), far)
    // Behind the words a light is only a faint mark.
    const lit = mix(head + tail + halo, exp(-(u * u + v * v) / 0.7) * 0.6, far) * spot.a.z * (0.3 + 0.7 * marginOf(spot.point.x))
    return vec4(ink * lit, 0)
  },
)

// The monorail's beam, as tools/generate.mjs draws it: high and near at both sides, and swinging away across the
// middle, lower and further off. How high its top stands at x, and how near it is there (1 at the sides, a half in
// the middle): what runs on it is drawn that much smaller.
const railEase = (x: number) => {
  const t = clamp((abs(x - RAIL_AT) - RAIL_FLAT) / RAIL_RISE, 0, 1)
  return t * t * (3 - 2 * t)
}
const railTop = (x: number) => RAIL_MID + (RAIL_SIDE - RAIL_MID) * railEase(x)
// The train is small beside the towers of so wide a view: three quarters of its own measure at the sides.
const railNear = (x: number) => 0.75 * (0.5 + 0.5 * railEase(x))

// The trains. About every half minute one runs along the beam from one side of the picture to the other, then one
// the other way: four cars with lit windows, a lamp at the nose and a small one at the tail. It brakes into the station at the tall tower,
// stands there a few seconds and pulls out again. It runs before everything else in the picture, as the beam does,
// so nothing hides it. Each car is a shape of its own, so the train follows the beam's curve.
const CAR_LONG = 40
const CAR_COUNT = 4
const TRAIN_LONG = 160
const TRAIN_FAST = 150
// Seconds to brake or to pull out, and seconds at the platform.
const BRAKE = 3
const HALT = 4.5
const train = shapes(
  { count: 6, instances: CAR_COUNT * 2, cover: 0.08 },
  (vertex, instance) => {
    const unit = seen()
    // Two runs to a slot of 65 seconds: the first begins up to 9 seconds into it, one way or the other, and the
    // second 32 seconds after the first, the other way. The first four shapes are the first train's cars.
    const slot = floor(time / 65)
    const h = mixed(slot, 9, 131)
    const second = step(CAR_COUNT - 0.5, instance)
    const car = instance - CAR_COUNT * second
    const since = time - (slot * 65 + 9 * share(h, 0)) - 32 * second
    const way = (share(h, 10) > 0.5 ? 1 : -1) * (1 - 2 * second)
    // The clock the train's place is read from stands still while the train does: it slows through the braking,
    // stops for the halt, and picks up again. The halt comes when the train's middle is at the station.
    const reach = (way > 0 ? STATION - LEFT : RIGHT - STATION) + 80 + TRAIN_LONG * 0.5 * railNear(STATION)
    const brakes = reach / TRAIN_FAST - BRAKE * 0.5
    const slowing = clamp(since - brakes, 0, BRAKE)
    const leaving = clamp(since - (brakes + BRAKE + HALT), 0, BRAKE)
    const clock =
      min(since, brakes) + slowing - (slowing * slowing) / (2 * BRAKE) + (leaving * leaving) / (2 * BRAKE) +
      max(since - (brakes + 2 * BRAKE + HALT), 0)
    const gone = clock * TRAIN_FAST
    const nose = way > 0 ? LEFT - 80 + gone : RIGHT + 80 - gone
    const runs = step(0, since) * step(gone, WIDE + TRAIN_LONG + 240)
    // This car's middle on the beam, and the beam's slope there.
    const x = nose - way * (car + 0.5) * CAR_LONG * railNear(nose)
    const near = railNear(x)
    const slope = (railTop(x + 4) - railTop(x - 4)) / 8
    const ahead = normalize(vec2(1, slope))
    const corner = CORNERS.at(vertex)
    // The quad reaches 50 units ahead of the car's middle, for the lamp's light, and 22 behind.
    const local = vec2(14 + corner.x * 36, 6 + corner.y * 10)
    const world = vec2(vec2(x, railTop(x)) + (ahead * (way * local.x) + vec2(-ahead.y, ahead.x) * local.y) * near)
    const at = vec2(((world.x - MIDDLE) * unit + size.x * 0.5) / size.x, (world.y * unit) / size.y)
    // Between runs the quad is put away below the window.
    return { at: vec2(mix(vec2(-3, -3), at * 2 - 1, runs)), a: vec4(local, car, near), b: vec4(slot * 2 + second, 0, 0, 0) }
  },
  spot => {
    // Along the car from its middle, forward counted up; and up from the beam.
    const u = spot.a.x
    const v = spot.a.y
    const first = step(spot.a.z, 0.5)
    const last = step(CAR_COUNT - 1.5, spot.a.z)
    // The roof comes down toward the nose of the first car and the tail of the last.
    const roof = 11 * (1 - 0.5 * first * smoothstep(10, 19, u)) * (1 - 0.5 * last * smoothstep(-10, -19, u))
    const body = step(-19, u) * step(u, 19) * step(0.4, v) * step(v, roof)
    // Windows in a band, some of them dark.
    const pane = floor((u + 15.4) / 4.4) + spot.a.z * 9
    const lit = step(0.2, share(mixed(pane, spot.b.x, 57), 0))
    const band = body * step(4.8, v) * step(v, 8.4) * step(abs(u), 15.4) * step(mod(u + 15.4, 4.4), 3)
    const stripe = body * step(1.6, v) * step(v, 2.5)
    // The lamp at the nose throws a short cone ahead; the tail has a small pink lamp.
    const lamp = first * exp(-((u - 18) * (u - 18) + (v - 4.5) * (v - 4.5)) / 5)
    const cone = first * step(19, u) * exp(-(u - 19) / 20) * exp(-((v - 4.5) * (v - 4.5)) / (5 + (u - 19) * 0.5)) * 0.32
    const tail = last * exp(-((u + 18) * (u + 18) + (v - 4.5) * (v - 4.5)) / 3)
    // Behind the words the train is a dim shape, and far off across the middle it is fainter.
    const quiet = (0.3 + 0.7 * marginOf(spot.point.x)) * (0.4 + 0.8 * spot.a.w)
    const light = vec3(WARM * band * lit * 0.85 + YELLOW * stripe * 0.55 + PALE * (lamp + cone) + MAGENTA * tail * 0.7) * quiet
    return vec4(light + vec3(0.016, 0.022, 0.035) * body, body * 0.94)
  },
)

// Cars on the roads: each a pair of small lamps, a pale one before and a pink one behind. The left road is a deck
// with a ramp down to the shore. The right road is the bridge's deck and runs on as the highway, climbing to the
// left edge behind the near towers, which hide a car as it passes them; out there a car is smaller and fainter.
// Each row: which road, which way (1 from the road's outer end inward, -1 back), how fast in units a second, and
// where on its lap it starts.
const DRIVES = table([
  [0, 1, 27, 0.08],
  [0, 1, 33, 0.55],
  [0, 1, 22, 0.82],
  [0, -1, 30, 0.3],
  [0, -1, 24, 0.78],
  [0, -1, 35, 0.05],
  [0, 1, 29, 0.33],
  [0, -1, 27, 0.54],
  [1, 1, 31, 0.42],
  [1, 1, 25, 0.9],
  [1, 1, 36, 0.66],
  [1, 1, 28, 0.2],
  [1, 1, 23, 0.02],
  [1, 1, 33, 0.54],
  [1, -1, 28, 0.15],
  [1, -1, 34, 0.63],
  [1, -1, 26, 0.36],
  [1, -1, 31, 0.88],
  [1, -1, 22, 0.5],
  [1, -1, 37, 0.74],
  [1, 1, 27, 0.8],
  [1, -1, 30, 0.26],
])
const DRIVE_COUNT = 22
const cars = shapes(
  { count: 6, instances: DRIVE_COUNT, cover: 0.01 },
  (vertex, instance) => {
    const drive = DRIVES.at(instance)
    const road = ROADS.at(drive.x)
    const end = ROAD_ENDS.at(drive.x)
    const unit = seen()
    // A lap is the deck, what comes after it, and a pause out of sight.
    const whole = road.z + end.x + end.z
    const lap = whole + 90
    const turn = mod(drive.w * lap + time * drive.z, lap)
    const gone = drive.y > 0 ? turn : lap - turn
    // On the highway a car climbs; on the ramp it comes down to the shore.
    const climbed = clamp((gone - road.z) / max(end.x, 1), 0, 1) * step(0.5, end.x)
    const down = clamp((gone - road.z - end.x) / max(end.z, 1), 0, 1) * step(0.5, end.z)
    const x = road.x + road.y * gone
    // The lane toward the road's inner end lies a little nearer than the other.
    const y = road.w + climbed * (end.y - road.w) - down * (road.w - SHORE) + 2.4 + (drive.y > 0 ? 0 : 1.6)
    // A car on the highway dims as it passes behind a near tower.
    let hidden = 0
    for (let i = 0; i < TOWER_COUNT; i++) {
      const tower = TOWERS.at(i)
      hidden = max(hidden, smoothstep(tower.x - 5, tower.x + 2, x) * smoothstep(tower.y + 5, tower.y - 2, x) * step(y, tower.z) * step(tower.w, 0.5))
    }
    const far = smoothstep(0, 0.25, climbed)
    const shown = smoothstep(4, 30, gone) * (1 - smoothstep(whole - 30, whole - 4, gone)) * (1 - hidden * far)
    const corner = CORNERS.at(vertex)
    const local = vec2(corner.x * 12, corner.y * 4)
    // Which way the car faces in the picture.
    const way = road.y * drive.y
    const big = 1 - 0.3 * far
    const at = vec2(((x + way * local.x * big - MIDDLE) * unit + size.x * 0.5) / size.x, ((y + local.y * big) * unit) / size.y)
    return { at: vec2(at * 2 - 1), a: vec4(local, shown * (1 - 0.35 * far), 0) }
  },
  spot => {
    const u = spot.a.x
    const v = spot.a.y
    const front = exp(-((u - 2.6) * (u - 2.6) + v * v) / 1.6) + step(2.6, u) * exp(-(u - 2.6) / 4.5) * exp(-(v * v) / 1.8) * 0.3
    const rear = exp(-((u + 2.6) * (u + 2.6) + v * v) / 1.3)
    const lit = spot.a.z * (0.3 + 0.7 * marginOf(spot.point.x))
    return vec4((WARM * front + MAGENTA * rear * 0.75) * lit, 0)
  },
)

// Where a point of the picture (in its own units, y up from the bottom) lies in the window, 0 to 1 across and up.
const windowOf = (at: vec2) => {
  const unit = seen()
  return vec2(((at.x - MIDDLE) * unit + size.x * 0.5) / size.x, (at.y * unit) / size.y)
}

// Screens whose picture runs or changes. Each is drawn again over its place in the Svg, reading the Svg a little
// further on: some run upward, some sideways, and some stand and show another screen's picture every nine seconds,
// wiped in from the top. All of it slowly.
const screens = shapes(
  { count: 6, instances: SCREEN_COUNT, cover: 0.04 },
  (vertex, instance) => {
    const rect = SCREENS.at(instance)
    const corner = CORNERS.at(vertex)
    const local = vec2(corner * 0.5 + 0.5)
    const at = windowOf(vec2(rect.xy + rect.zw * local))
    return { at: vec2(at * 2 - 1), a: vec4(local, instance, 0) }
  },
  spot => {
    const own = SCREENS.at(spot.a.z)
    const h = mixed(spot.a.z, 7, 211)
    const kind = share(h, 0)
    const pace = 0.03 + 0.05 * share(h, 10)
    const up = step(kind, 0.42)
    const across = step(0.42, kind) * step(kind, 0.7)
    const stands = step(0.7, kind)
    // The other screen, and whether it is this one's turn or the other's: the new picture comes down from the top.
    const other = SCREENS.at(mod(spot.a.z + 3, SCREEN_COUNT))
    const turn = time / 9 + share(h, 20)
    const odd = mod(floor(turn), 2)
    const drawn = step(1 - spot.a.y, (turn - floor(turn)) * 7)
    const theirs = stands * mix(1 - odd, odd, drawn)
    const rect = vec4(mix(own, other, theirs))
    // Kept a little inside the screen's edge, so no part of what stands beside it is read.
    const within = vec2(mod(spot.a.x + across * time * pace, 1), mod(spot.a.y + up * time * pace, 1)) * 0.94 + 0.03
    const from = windowOf(vec2(rect.xy + rect.zw * within))
    const flip = turned.at(vec2(0, 0)).r
    return vec4(scene.sample(vec2(from.x, mix(from.y, 1 - from.y, flip))).rgb, 1)
  },
)

// Lamps that blink, on masts, landing decks, cranes, the tall towers and the bridge: each brightens and fades in its
// own time, once in three or four seconds. The last two are no lamps but the cabins in the lattice tower's shaft: one
// goes up while the other comes down, eleven seconds a ride, and both wait a while at the ends.
const CABINS = 2
const RIDE = 15
const blinks = shapes(
  { count: 6, instances: BLINK_COUNT + CABINS, cover: 0.01 },
  (vertex, instance) => {
    const cabin = step(BLINK_COUNT - 0.5, instance)
    const which = instance - BLINK_COUNT
    const turn = time / RIDE + which
    const gone = smoothstep(0.13, 0.87, turn - floor(turn))
    const rise = mix(gone, 1 - gone, mod(floor(turn), 2))
    const lamp = vec3(mix(BLINKS.at(min(instance, BLINK_COUNT - 1)), vec3(TOWER_X - 1.6 + 3.2 * which, TOWER_FOOT + (24 + 116 * rise) * METER, 4), cabin))
    const corner = CORNERS.at(vertex)
    const local = vec2(corner * 7)
    const at = windowOf(vec2(lamp.xy + local))
    return { at: vec2(at * 2 - 1), a: vec4(local, instance, lamp.z) }
  },
  spot => {
    const h = mixed(spot.a.z, 3, 97)
    const beat = 0.5 + 0.5 * sin(time * (1.5 + 0.7 * share(h, 0)) + share(h, 10) * 6.283)
    const lit = beat * beat * beat * (exp(-dot(spot.a.xy, spot.a.xy) / 2.2) + 0.25 * exp(-dot(spot.a.xy, spot.a.xy) / 16))
    let ink = PALE
    ink = mix(ink, YELLOW, step(0.5, spot.a.w) * step(spot.a.w, 1.5))
    ink = mix(ink, MAGENTA, step(1.5, spot.a.w))
    ink = mix(ink, RED, step(2.5, spot.a.w))
    // A cabin: a small upright light, steady.
    const cabin = step(3.5, spot.a.w)
    const room = smoothstep(1.4, 0.8, abs(spot.a.x)) * smoothstep(2.6, 1.9, abs(spot.a.y)) * 0.62 + 0.12 * exp(-dot(spot.a.xy, spot.a.xy) / 12)
    const shine = vec3(mix(ink * lit, WARM * room, cabin))
    return vec4(shine * (0.3 + 0.7 * marginOf(spot.point.x)), 0)
  },
)

// Steam from roofs: three puffs to a vent, one after another. Each rises some 70 units in 22 seconds, drifts a
// little, widens and thins away.
const PUFFS = 3
const steam = shapes(
  { count: 6, instances: VENT_COUNT * PUFFS, cover: 0.06 },
  (vertex, instance) => {
    const which = floor(instance / PUFFS)
    const vent = VENTS.at(which)
    const age = mod(time * 0.045 + (instance - which * PUFFS) / PUFFS + which * 0.37, 1)
    const corner = CORNERS.at(vertex)
    const big = 7 + 20 * age
    const local = vec2(corner * big * 1.6)
    const drift = vec2(9 * sin(age * 4 + which) + 14 * age, 4 + 70 * age)
    const at = windowOf(vec2(vent.xy + drift + local))
    return { at: vec2(at * 2 - 1), a: vec4(local, age, big) }
  },
  spot => {
    const thin = sin(spot.a.z * 3.1416)
    const puff = exp(-dot(spot.a.xy, spot.a.xy) / (spot.a.w * spot.a.w)) * thin * 0.1
    return vec4(vec3(0.5, 0.78, 0.84) * puff * (0.3 + 0.7 * marginOf(spot.point.x)), 0)
  },
)

export default shader({
  fps: 30,
  passes: [turned, glow, follow, trail, flash, city, screens, steam, traffic, blinks, train, cars],
})
