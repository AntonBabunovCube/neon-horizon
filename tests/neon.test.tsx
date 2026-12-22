import { expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'

/** The engine beneath the mod, as far as these tests need it: it counts the sets and clears of the theme. */
function engine(on: On, stored: Record<string, unknown> = {}) {
  const seen = { sets: 0, clears: 0, redraws: 0 }

  mock.store(on, stored)
  mock.env(on, { CLAUDE_CODE_HOST_SESSION_ID: 'row-1' })
  on('command.register', () => ({ value: { command: 'neon' } }))
  on('theme.set', () => {
    seen.sets += 1

    return { value: { isDrawn: true, requestId: 'neon-horizon' } }
  })
  on('theme.clear', () => {
    seen.clears += 1

    return { value: { isDrawn: false, reason: 'cleared', hadTheme: true } }
  })
  on('ui.invalidate', () => {
    seen.redraws += 1

    return { value: undefined }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  return seen
}

const START = { cwd: '/', surface: 'desktop', isInteractive: true } as const
/** A command as a person types it at the prompt. */
const typed = (args: string) =>
  ({ command: 'neon', args, origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } }) as const

test('the theme is set at a session start, with nothing stored', async ($, on) => {
  const seen = engine(on)

  await $.session.start(START)

  expect(seen.sets).toBe(1)
  expect(seen.clears).toBe(0)
})

test('turned off everywhere, a session start sets nothing and clears nothing', async ($, on) => {
  const seen = engine(on, { enabled: 'off' })

  await $.session.start(START)

  expect(seen.sets).toBe(0)
  expect(seen.clears).toBe(0)
})

test('a session of its own choice stays on while everywhere is off', async ($, on) => {
  const seen = engine(on, { enabled: 'off', 'session:row-1': 'on' })

  await $.session.start(START)

  expect(seen.sets).toBe(1)
})

test('/neon off clears the theme and /neon sets it again', async ($, on) => {
  const seen = engine(on)

  await $.session.start(START)

  const off = await $.command.run(typed('off'))

  expect(off.text).toMatch(/aus, in allen Sessions/)
  expect(seen.clears).toBe(1)
  // The test has no store of its own to read: the mod says what it kept.
  expect((await $.command.run(typed('status'))).text).toMatch(/Überall: aus/)

  const again = await $.command.run(typed(''))

  expect(again.text).toMatch(/ist an/)
  expect(seen.sets).toBe(2)
  expect((await $.command.run(typed('status'))).text).toMatch(/Überall: an/)
})

test('/neon off session keeps the choice for everywhere', async ($, on) => {
  const seen = engine(on)

  await $.session.start(START)
  await $.command.run(typed('off session'))

  expect(seen.clears).toBe(1)
  expect((await $.command.run(typed('status'))).text).toMatch(/Überall: an\. Diese Session: aus/)
})

test('/neon colors soft, off and strong each set the theme again and keep the choice', async ($, on) => {
  const seen = engine(on)

  await $.session.start(START)
  expect((await $.command.run(typed('status'))).text).toMatch(/App-Farben: passend, kräftig/)

  await $.command.run(typed('colors soft'))
  expect(seen.sets).toBe(2)
  expect((await $.command.run(typed('status'))).text).toMatch(/App-Farben: passend, zurückhaltend/)

  await $.command.run(typed('colors off'))
  expect(seen.sets).toBe(3)
  expect(seen.clears).toBe(0)
  expect((await $.command.run(typed('status'))).text).toMatch(/App-Farben: die eigenen der App/)

  await $.command.run(typed('colors strong'))
  expect(seen.sets).toBe(4)
  expect((await $.command.run(typed('status'))).text).toMatch(/App-Farben: passend, kräftig/)
})

test('/neon pulse asks the backdrop to be drawn again, and once more when the pulse ends', async ($, on) => {
  const seen = engine(on)
  const clock = mock.clock(on)

  await $.session.start(START)
  await $.command.run(typed('pulse'))

  expect(seen.redraws).toBe(1)

  await clock.advance(1200)

  expect(seen.redraws).toBe(2)
})

test('the desktop draws the backdrop: the shader over the still picture', async ($, on) => {
  engine(on)
  await $.session.start(START)

  // What the app refuses, a picture that is too long for one, it leaves out without a word: the window stays empty.
  const backdrop = await $.ui.mount({
    plugin: 'neon-horizon',
    surface: 'desktop',
    component: 'Backdrop',
    props: { scene: 'neon-horizon', plugin: 'neon-horizon', glass: false },
  })

  expect(await backdrop.drawn()).toMatchObject({ type: 'Shader' })
  expect(await backdrop.find({ type: 'Svg' })).toBeDefined()
})
