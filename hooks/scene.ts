// Neon Horizon. What moves over the still city: fine rain, small lights flying between the towers, windows and
// screens that breathe, haze that drifts, a train on the monorail now and then, cars on the two roads, a faint light
// at the pointer and a yellow line behind it, a short glitch on one sign now and then, a yellow pulse the mod sets
// off, and scan lines.
// Everything here is light added over the Svg, or a thin veil that dims it: the city itself is the Svg, drawn by
// tools/generate.mjs, which also writes the two tables below.
// Passes: "turned" reads once which way up the Svg comes, "glow" keeps the pointer's light (a quarter-scale buffer
// that fades in under a second), "follow" keeps a point that chases the pointer, "trail" keeps the curve that point
// draws (fading in under two seconds),
// "flash" keeps the yellow pulse (one texel), "city" draws over every pixel, "traffic" lays the flying lights on top,
// "train" the train on the monorail, and "cars" the cars on the two roads.
import {
  abs, buffer, clamp, composer, cos, dot, dt, exp, first, floor, int, length, max, min, mix, mod, picture, pointers,
  scene, shader, shapes, sin, size, smoothstep, step, table, time, unsigned, values, vec2, vec3, vec4,
} from 'claude-code/shader'
import type { Buffer } from 'claude-code/shader'

// The picture is 1600 by 1000, laid over the window from its bottom edge and its middle, and cut at the sides or the
// top: the Svg's own preserveAspectRatio, said again here. `seen` is how many points one unit of the picture is.
const WIDE = 1600
const TALL = 1000
const seen = () => max(max(size.x / WIDE, size.y / TALL), 0.05)

// Inks, as the Svg has them.
const CYAN = vec3(0, 0.94, 1)
const PALE = vec3(0.78, 0.98, 1)
const YELLOW = vec3(0.99, 0.93, 0.04)
// The yellow where it burns hottest: the core of the pointer's trail.
const HOT = vec3(1, 0.97, 0.72)
const MAGENTA = vec3(0.94, 0.22, 0.62)
const VIOLET = vec3(0.6, 0.36, 0.96)
// The two colors a glitch alone has.
const GLITCH_RED = vec3(1, 0.165, 0.3)
const GLITCH_PINK = vec3(1, 0.17, 0.84)

// What the mod sets while the scene plays: 1 while a pulse is asked for, else 0.
const live = values({ pulse: [0, 1] })

// <tables> written by tools/generate.mjs
const TOWERS = table([
  [-30, 48, 456],
  [48, 122, 545],
  [69, 119, 652],
  [79, 103, 712],
  [136, 232, 542],
  [151, 195, 604],
  [232, 285, 282],
  [240, 274, 336],
  [256, 271, 363],
  [299, 361, 356],
  [361, 444, 279],
  [444, 491, 197],
  [491, 548, 191],
  [1017, 1110, 167],
  [1028, 1090, 205],
  [1110, 1188, 184],
  [1188, 1236, 194],
  [1236, 1328, 400],
  [1252, 1315, 484],
  [1276, 1306, 540],
  [1344, 1388, 496],
  [1349, 1380, 603],
  [1407, 1476, 478],
  [1414, 1459, 526],
  [1476, 1555, 590],
  [1555, 1631, 419],
])
const TOWER_COUNT = 26
const SIGNS = table([
  [302, 362, 35, 24],
  [499, 196, 31, 21],
  [1479, 597, 73, 27],
  [1416, 487, 36, 25],
  [1191, 203, 40, 27],
  [168, 411, 31, 66],
  [236, 165, 44, 63],
  [495, 125, 48, 34],
  [1497, 456, 47, 91],
  [1497, 338, 28, 60],
  [1348, 284, 36, 18],
  [1247, 236, 33, 65],
  [1254, 127, 33, 70],
  [1192, 151, 40, 27],
  [1114, 130, 70, 33],
])
const SIGN_COUNT = 15
const ROADS = table([
  [-10, 1, 556, 110],
  [1610, -1, 525, 110],
])
const RAIL = 252
const SHORE = 56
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
  return smoothstep(half - 70, half + 90, abs(x - middle))
}

// Which way up the picture of the Svg is handed to a shader is written nowhere, so it is read off the picture once:
// the city is lit low at both sides and the sky above it is dark. 1 where the picture comes upside down. In a window
// so wide and low that both rows are lit, it is taken as upright.
const WEIGH = vec3(0.3, 0.55, 0.15)
const turned = buffer({ size: [1, 1], filter: 'nearest', once: true }, (): vec4 => {
  let low = 0
  let high = 0
  for (const across of [0.05, 0.12, 0.2, 0.8, 0.88, 0.95]) {
    low += dot(scene.sample(vec2(across, 0.22)).rgb, WEIGH)
    high += dot(scene.sample(vec2(across, 0.78)).rgb, WEIGH)
  }
  return vec4(step(low * 1.5 + 0.05, high), 0, 0, 1)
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

const city = picture(p => {
  const q = p.point
  const unit = seen()
  // Where this pixel is in the picture: across from its left edge, and up from its bottom edge.
  const x = WIDE * 0.5 + (q.x - size.x * 0.5) / unit
  const y = q.y / unit
  const margin = marginOf(q.x)
  const hush = 0.35 + 0.65 * margin
  const sharp = 1 / p.px

  // Where this pixel is in the picture of the Svg.
  const flip = turned.at(vec2(0, 0)).r
  const under = vec2(p.uv.x, mix(p.uv.y, 1 - p.uv.y, flip))
  const still = scene.sample(under).rgb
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

  // Haze drifts: slow banks of faint light between the towers, cyan to one side and violet to the other.
  const bank =
    0.5 + 0.5 * sin(x * 0.0061 + time * 0.07) * sin(y * 0.0083 - time * 0.05 + x * 0.0021) +
    0.25 * sin((x + y) * 0.013 - time * 0.04)
  const fog = mix(vec3(0, 0.62, 0.68), vec3(0.4, 0.24, 0.66), 0.5 + 0.5 * sin(x * 0.0043 + 1 + time * 0.02))
  light = vec3(light + fog * 0.045 * clamp(bank, 0, 1.25) * low * hush)

  // Rain: a near layer and a far one.
  const wet = rain(q, 9, 760, 34, 3, sharp) * 0.17 + rain(q, 6, 520, 16, 11, sharp) * 0.08
  light = vec3(light + PALE * wet * hush)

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
  const band = min(sign.w, 46)
  const foot = sign.y + (sign.w - band) * share(hs, 20)
  const inside =
    step(sign.x - 4, x) * step(x, sign.x + sign.z + 4) * step(foot - 2, y) * step(y, foot + band + 2) * struck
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
  veil = inside

  // The pulse: the city's lights turn yellow and brighter, and a yellow glow rises from the horizon.
  const pulse = flash.at(vec2(0, 0)).r * (0.5 + 0.5 * margin)
  light = vec3(light + YELLOW * (bright * 1.35 * lamp + 0.1 * low) * pulse)
  veil = veil + (1 - veil) * 0.55 * lamp * pulse

  // Scan lines: a fine dimming every three points, and one faint bar that rolls up the window.
  const lines = 0.5 + 0.5 * cos(q.y * 2.0944)
  veil = veil + (1 - veil) * 0.07 * lines * (0.5 + 0.5 * margin)
  const roll = mod(q.y - time * 30, size.y + 240) - 120
  light = vec3(light + PALE * 0.014 * exp(-(roll * roll) / 3600) * hush)

  return vec4(light, veil)
})

// Flying lights. Each keeps a lane: how high it flies (units from the bottom), how fast (units a second, to the
// right or with a minus to the left), where on its lap it starts, and its color. A lap is 2000 units, so one crosses
// the picture in 35 to 70 seconds.
const LANES = table([
  [612, 46, 0.05, 0],
  [548, -38, 0.4, 1],
  [486, 54, 0.62, 2],
  [436, -31, 0.18, 0],
  [398, 42, 0.86, 3],
  [352, -50, 0.71, 1],
  [318, 34, 0.33, 4],
  [276, -44, 0.52, 0],
  [246, 57, 0.95, 2],
  [668, -29, 0.27, 3],
])
const LANE_COUNT = 10
const LAP = 2000
const CORNERS = table([[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]])

const traffic = shapes(
  { count: 6, instances: LANE_COUNT, cover: 0.02 },
  (vertex, instance) => {
    const lane = LANES.at(instance)
    const unit = seen()
    const way = lane.y > 0 ? 1 : -1
    const x = mod(lane.z * LAP + time * lane.y, LAP) - 200
    const y = lane.x + 7 * sin(time * 0.31 + instance * 1.7)
    // A light dims as it passes behind a near tower that stands higher than it flies.
    let hidden = 0
    for (let i = 0; i < TOWER_COUNT; i++) {
      const tower = TOWERS.at(i)
      hidden = max(hidden, smoothstep(tower.x - 7, tower.x + 3, x) * smoothstep(tower.y + 7, tower.y - 3, x) * step(y, tower.z))
    }
    const corner = CORNERS.at(vertex)
    // The quad reaches 44 units back along the lane for the tail, and 6 ahead.
    const along = -19 + corner.x * 25
    const local = vec2(along, corner.y * 6)
    const at = vec2(((x + way * local.x - WIDE * 0.5) * unit + size.x * 0.5) / size.x, ((y + local.y) * unit) / size.y)
    return { at: vec2(at * 2 - 1), a: vec4(local, 1 - hidden, lane.w) }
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
    // Behind the words a light is only a faint mark.
    const lit = (head + tail + halo) * spot.a.z * (0.3 + 0.7 * marginOf(spot.point.x))
    return vec4(ink * lit, 0)
  },
)

// The train. Every 40 to 90 seconds one runs along the monorail's beam, from one side of the picture to the other, in
// about thirteen seconds: four cars with lit windows, a lamp at the nose and a small one at the tail. It runs before
// everything else in the picture, as the beam does, so nothing hides it.
const WARM = vec3(1, 0.93, 0.72)
const CAR_LONG = 40
const TRAIN_LONG = 160
const TRAIN_FAST = 150
const train = shapes(
  { count: 6, cover: 0.04 },
  vertex => {
    const unit = seen()
    // One run to a slot of 65 seconds, begun up to 25 seconds into it, one way or the other.
    const slot = floor(time / 65)
    const h = mixed(slot, 9, 131)
    const since = time - (slot * 65 + 25 * share(h, 0))
    const way = share(h, 10) > 0.5 ? 1 : -1
    const gone = since * TRAIN_FAST
    const nose = way > 0 ? gone - 80 : WIDE + 80 - gone
    const runs = step(0, since) * step(gone, WIDE + TRAIN_LONG + 240)
    const corner = CORNERS.at(vertex)
    // The quad reaches from the tail to 60 units ahead of the nose, for the lamp's light.
    const local = vec2(-55 + corner.x * 115, 6.5 + corner.y * 10.5)
    const at = vec2(((nose + way * local.x - WIDE * 0.5) * unit + size.x * 0.5) / size.x, ((RAIL + local.y) * unit) / size.y)
    // Between runs the quad is put away below the window.
    return { at: vec2(mix(vec2(-3, -3), at * 2 - 1, runs)), a: vec4(local, slot, 0) }
  },
  spot => {
    const u = spot.a.x
    const v = spot.a.y
    // How far behind the nose this point is.
    const back = -u
    const within = step(0, back) * step(back, TRAIN_LONG)
    const along = mod(back, CAR_LONG)
    // The roof comes down toward the nose and the tail.
    const roof = 11 * (0.5 + 0.5 * smoothstep(0, 9, back)) * (0.5 + 0.5 * smoothstep(0, 9, TRAIN_LONG - back))
    const body = within * step(1, along) * step(along, CAR_LONG - 1) * step(0.4, v) * step(v, roof)
    // Windows in a band, some of them dark.
    const pane = floor((back - 4) / 4.4)
    const hw = mixed(pane, spot.a.z, 57)
    const lit = step(0.2, share(hw, 0))
    const band =
      body * step(4.8, v) * step(v, 8.4) * step(4, along) * step(along, CAR_LONG - 4) *
      step(mod(back - 4, 4.4), 3) * step(8, back) * step(back, TRAIN_LONG - 8)
    const stripe = body * step(1.6, v) * step(v, 2.5)
    // The lamp at the nose throws a short cone ahead; the tail has a small pink lamp.
    const lamp = exp(-((u + 1.5) * (u + 1.5) + (v - 4.5) * (v - 4.5)) / 5)
    const cone = step(0, u) * exp(-u / 20) * exp(-((v - 4.5) * (v - 4.5)) / (5 + u * 0.5)) * 0.32
    const tail = exp(-((back - TRAIN_LONG + 1.5) * (back - TRAIN_LONG + 1.5) + (v - 4.5) * (v - 4.5)) / 3)
    // Behind the words the train is a dim shape.
    const quiet = 0.3 + 0.7 * marginOf(spot.point.x)
    const light = vec3(WARM * band * lit * 0.85 + YELLOW * stripe * 0.55 + PALE * (lamp + cone) + MAGENTA * tail * 0.7) * quiet
    return vec4(light + vec3(0.016, 0.022, 0.035) * body, body * 0.94)
  },
)

// Cars on the two roads: each a pair of small lamps, a pale one before and a pink one behind. A car drives the deck
// from the picture's edge inward and down the ramp, or up the ramp and out; it fades in and out at both ends. Each
// row: which road, which way (1 inward, -1 outward), how fast in units a second, and where on its lap it starts.
const DRIVES = table([
  [0, 1, 27, 0.08],
  [0, 1, 33, 0.55],
  [0, -1, 30, 0.3],
  [0, -1, 24, 0.78],
  [1, 1, 31, 0.42],
  [1, 1, 25, 0.9],
  [1, -1, 28, 0.15],
  [1, -1, 34, 0.63],
])
const DRIVE_COUNT = 8
const RAMP = 70
const cars = shapes(
  { count: 6, instances: DRIVE_COUNT, cover: 0.01 },
  (vertex, instance) => {
    const drive = DRIVES.at(instance)
    const road = ROADS.at(drive.x)
    const unit = seen()
    // A lap is the deck, the ramp, and a pause out of sight.
    const lap = road.z + RAMP + 90
    const turn = mod(drive.w * lap + time * drive.z, lap)
    const gone = drive.y > 0 ? turn : lap - turn
    const down = clamp((gone - road.z) / RAMP, 0, 1)
    const x = road.x + road.y * gone
    // The inward lane lies a little nearer than the outward one.
    const y = road.w + 2.4 - down * (road.w - SHORE) + (drive.y > 0 ? 0 : 1.6)
    const shown = smoothstep(4, 30, gone) * (1 - smoothstep(road.z + 40, road.z + RAMP - 4, gone))
    const corner = CORNERS.at(vertex)
    const local = vec2(corner.x * 12, corner.y * 4)
    // Which way the car faces in the picture.
    const way = road.y * drive.y
    const at = vec2(((x + way * local.x - WIDE * 0.5) * unit + size.x * 0.5) / size.x, ((y + local.y) * unit) / size.y)
    return { at: vec2(at * 2 - 1), a: vec4(local, shown, 0) }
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

export default shader({ fps: 30, passes: [turned, glow, follow, trail, flash, city, traffic, train, cars] })
