import type { EngineInterface, Register, ThemeSetArgs, Timer } from 'claude-code'

import { makeColors } from './make-colors.js'
import { STILL } from './still'

const PLUGIN = 'neon-horizon'
const SCENE = 'neon-horizon'
// Not `theme`: that is the engine's own command.
const COMMAND = 'neon'
// Holds 'off' where the person turned the theme off everywhere; absent, it is on. One key for every session and project.
const GLOBAL_KEY = 'enabled'
// A session's own choice, 'on' or 'off', under the session's id. Kept for the 200 sessions that chose last.
const SESSION_PREFIX = 'session:'
const SESSIONS_KEPT = 200
// Holds 'off' where the person turned off the pulse that goes off by itself; absent, it is on.
const AUTO_KEY = 'pulse:auto'
/** The word that sets a pulse off, whole and in any case: "merged", not "unmerged" or "emerged". */
const WORD = /\bmerged\b/i
// How long the shader is told that a pulse is on. It lets the light die away by itself afterwards, so a pulse is about three seconds in all.
const PULSE_MS = 1100

// Made for a dark window only. The glass is strong and blue-black, so the words stay calm over the city.
const BACKDROP: ThemeSetArgs = {
  backdrop: { scene: SCENE, glass: { blur: 16, tint: '#0B1220', opacity: 0.6 } },
  overrideColorScheme: 'dark',
}
// The app's own colors, to go with the picture: its grays turned blue-black, its accent cyan, its warning the
// picture's yellow. As restrained as the app's own dark look, only no longer neutral gray. For a dark window alone.
// They are the whole app's, so every panel and tab beside the conversation takes them. Read from the design system
// by make-colors.js, which is copied from the plugin-authoring skill and left as it is.
const COLORS = makeColors({
  label: 'Neon Horizon',
  only: 'dark',
  roles: { accent: '#19D3E6', danger: '#FF5370', success: '#3DDC97', warning: '#F2D024', pro: '#9A5CF5' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#0A0D14',
        'surface-1': '#0D111A',
        'surface-2': '#101521',
        'surface-3': '#131A28',
        'text-primary': '#E7F0F6',
        'text-secondary': '#B7C5D1',
        'text-muted': '#8E9DAD',
      },
    },
  },
})
// A palette the desktop app would refuse whole is not sent: the backdrop goes without it.
const ARE_COLORS_FIT = !COLORS.problems.some(line => line.startsWith("Desktop won't paint"))
// Holds 'off' where the person turned the app's colors off and kept the backdrop; absent, they are on.
const COLORS_KEY = 'colors'
const ALT = 'Neon Horizon: a distant neon skyline at night, rising at both sides, under a dark sky with fine rain'

// Whether this load set the theme. The module's own variables start over on a reload, and session.start sets it again.
let isShown = false
// 1 while a pulse is asked of the shader, else 0: the one value the scene is given.
let pulse = 0
let pulseEnding: Timer | undefined

function reasonOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** An id an engine may not offer: a fault counts as no answer. */
async function orNothing(ask: () => Promise<string | undefined>): Promise<string | undefined> {
  try {
    return await ask()
  } catch {
    return undefined
  }
}

/** The key a session's own choice is stored under: the desktop app's id for its row, else the session's own id. */
async function sessionKey($: EngineInterface): Promise<string | undefined> {
  const id =
    (await orNothing(() => $.env.get('CLAUDE_CODE_HOST_SESSION_ID'))) || (await orNothing(() => $.session.id()))

  return id === undefined || id === '' ? undefined : `${SESSION_PREFIX}${id}`
}

/** Whether the theme should show here: the session's own choice where it made one, else the choice for everywhere. */
async function isWanted($: EngineInterface): Promise<boolean> {
  const key = await sessionKey($)
  const own = key === undefined ? undefined : await $.store.get(key)

  if (own === 'on' || own === 'off') {
    return own === 'on'
  }

  return (await $.store.get(GLOBAL_KEY)) !== 'off'
}

/** Stores a session's own choice, or with none takes it away. The store's order is the order of the last writes. */
async function keepForSession($: EngineInterface, choice: 'on' | 'off' | undefined): Promise<void> {
  const key = await sessionKey($)

  if (key === undefined) {
    return
  }

  await $.store.delete(key)

  if (choice === undefined) {
    return
  }

  await $.store.set(key, choice)

  const keys = (await $.store.keys()).filter(name => name.startsWith(SESSION_PREFIX))

  for (const oldest of keys.slice(0, Math.max(0, keys.length - SESSIONS_KEPT))) {
    await $.store.delete(oldest)
  }
}

/**
 * Brings the window to what is wanted. A clear takes away whatever theme stands, another mod's too, so it is asked
 * only where this load set the theme itself or a person asked for it (`isAsked`).
 */
async function follow($: EngineInterface, isAsked = false): Promise<{ isWanted: boolean; isDrawn: boolean }> {
  const wanted = await isWanted($)

  if (wanted) {
    // A set names the whole theme: the colors go in the same set as the backdrop, or they are gone.
    const withColors = ARE_COLORS_FIT && (await $.store.get(COLORS_KEY)) !== 'off'
    const set = await $.theme.set(withColors ? { ...BACKDROP, colors: COLORS.theme } : BACKDROP)

    isShown = true

    return { isWanted: true, isDrawn: set.isDrawn }
  }

  if (isShown || isAsked) {
    await $.theme.clear()
    isShown = false
  }

  return { isWanted: false, isDrawn: false }
}

/** Runs a step that must never cost a person their start or their prompt: its fault is one dim line of the transcript. */
async function quietly($: EngineInterface, step: () => Promise<unknown>): Promise<void> {
  try {
    await step()
  } catch (error) {
    try {
      await $.ui.log(`the theme could not be followed, and the window stays as it is (${reasonOf(error)})`)
    } catch {
      // Nothing more to tell.
    }
  }
}

/**
 * A yellow pulse over the skyline. Only the shader's value changes, so the scene plays on: no other backdrop is set.
 * A pulse asked for while one runs only lengthens it. Where no shader plays (reduced motion, no GPU) nothing shows.
 */
function firePulse($: EngineInterface): void {
  pulse = 1
  $.ui.invalidate('ui.render')
  pulseEnding?.cancel()
  pulseEnding = $.clock.after(PULSE_MS, () => {
    pulseEnding = undefined
    pulse = 0
    $.ui.invalidate('ui.render')
  })
}

/** Whether a pulse may go off by itself on the word: yes, unless the person turned that off. */
async function pulsesByItself($: EngineInterface): Promise<boolean> {
  try {
    return (await $.store.get(AUTO_KEY)) !== 'off'
  } catch {
    return false
  }
}

const HELP =
  `/${COMMAND} schaltet Neon Horizon überall ein, /${COMMAND} off überall aus. ` +
  `Mit "session" dahinter gilt es nur für diese Session: /${COMMAND} off session, /${COMMAND} on session. ` +
  `/${COMMAND} pulse löst den Gelb-Puls aus, /${COMMAND} pulse off schaltet den automatischen Puls bei "merged" ab. ` +
  `/${COMMAND} colors off lässt der App ihre eigenen Farben und behält das Bild, /${COMMAND} colors on färbt sie wieder passend. ` +
  `/${COMMAND} status sagt, was gilt.`

async function command($: EngineInterface, args: string): Promise<string> {
  const words = args.trim().toLowerCase().split(/\s+/).filter(word => word !== '').join(' ')

  try {
    switch (words) {
      case '':
      case 'on': {
        await $.store.delete(GLOBAL_KEY)
        await keepForSession($, undefined)

        const now = await follow($, true)

        return now.isDrawn
          ? 'Neon Horizon ist an, in allen Sessions.'
          : 'Neon Horizon ist an, in allen Sessions. Falls nichts zu sehen ist: Dieses Fenster zeichnet noch keine Themes.'
      }
      case 'on session': {
        await keepForSession($, 'on')
        await follow($, true)

        return 'Neon Horizon ist in dieser Session an.'
      }
      case 'off': {
        await $.store.set(GLOBAL_KEY, 'off')
        await keepForSession($, undefined)
        await follow($, true)

        return `Neon Horizon ist aus, in allen Sessions. Andere offene Sessions folgen bei ihrer nächsten Nachricht. /${COMMAND} schaltet es wieder ein.`
      }
      case 'off session': {
        await keepForSession($, 'off')
        await follow($, true)

        return `Neon Horizon ist nur in dieser Session aus. /${COMMAND} on session schaltet es hier wieder ein.`
      }
      case 'pulse': {
        if (!isShown) {
          return `Neon Horizon ist hier aus. /${COMMAND} schaltet es ein.`
        }

        firePulse($)

        return 'Gelb-Puls. Falls nichts aufleuchtet: Die Szene steht gerade still (reduzierte Bewegung oder kein Shader).'
      }
      case 'pulse off': {
        await $.store.set(AUTO_KEY, 'off')

        return `Kein automatischer Gelb-Puls mehr bei "merged". /${COMMAND} pulse löst ihn weiter von Hand aus.`
      }
      case 'pulse on': {
        await $.store.delete(AUTO_KEY)

        return 'Der Gelb-Puls kommt wieder, wenn Claude "merged" sagt.'
      }
      case 'colors off': {
        await $.store.set(COLORS_KEY, 'off')
        await follow($)

        return `Die App hat wieder ihre eigenen Farben, das Bild bleibt. /${COMMAND} colors on färbt sie wieder passend.`
      }
      case 'colors on': {
        await $.store.delete(COLORS_KEY)
        await follow($)

        return ARE_COLORS_FIT
          ? 'Die Farben der App passen wieder zum Bild: Flächen blauschwarz, Akzente cyan.'
          : 'Die Palette würde von dieser App nicht gezeichnet, deshalb bleibt es bei ihren eigenen Farben.'
      }
      case 'status': {
        const key = await sessionKey($)
        const own = key === undefined ? undefined : await $.store.get(key)
        const everywhere = (await $.store.get(GLOBAL_KEY)) !== 'off'

        return (
          `Überall: ${everywhere ? 'an' : 'aus'}. ` +
          `Diese Session: ${own === 'on' ? 'an (eigene Wahl)' : own === 'off' ? 'aus (eigene Wahl)' : 'folgt der Einstellung für überall'}. ` +
          `Gelb-Puls bei "merged": ${(await pulsesByItself($)) ? 'an' : 'aus'}. ` +
          `App-Farben: ${(await $.store.get(COLORS_KEY)) !== 'off' ? 'passend zum Bild' : 'die eigenen der App'}.`
        )
      }
      default:
        return HELP
    }
  } catch (error) {
    return `Das hat nicht geklappt: ${reasonOf(error)}`
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    // A refused name must not cost the session its backdrop: go on without the command.
    try {
      await $.command.register({
        name: COMMAND,
        description: 'Neon Horizon ein- oder ausschalten: leer = an, "off" = aus, "off session" = nur hier aus, "pulse" = Gelb-Puls.',
      })
    } catch (error) {
      void $.ui.toast(`${PLUGIN}: /${COMMAND} ist nicht verfügbar (${reasonOf(error)})`)
    }

    await quietly($, () => follow($))

    return next(e)
  })

  // A turn's start: an open session takes a change another session made. It always passes on.
  on('prompt.submit', async ($, e, next) => {
    await quietly($, async () => {
      if ((await isWanted($)) !== isShown) {
        await follow($)
      }
    })

    return next(e)
  }).catch(($, e, next) => next(e))

  on('command.run', { command: COMMAND }, async ($, e) => ({ text: await command($, e.args) }))

  // Every block of the model's reply comes through here once, as text, before it is stored. Nothing of it is kept.
  on('session.append', { door: 'response' }, async ($, e, next) => {
    const said = e.message.content.some(
      block => block.type === 'text' && typeof block.text === 'string' && WORD.test(block.text),
    )

    if (said && isShown && (await pulsesByItself($))) {
      firePulse($)
    }

    return next(e)
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    // Only a window has room behind the chat.
    if (e.props.plugin !== PLUGIN || e.surface !== 'desktop' || e.props.scene !== SCENE) {
      return next(e)
    }

    const { Svg, Shader } = $.ui.resolve(e)
    const still = <Svg isInteractive alt={ALT} source={STILL} />

    // A Claude Code from before shaders gives no Shader: the Svg is the whole scene, and it is a finished picture.
    if (Shader === undefined) {
      return still
    }

    // The path is a string written here, in an element named Shader: Claude Code finds the file by reading this line.
    return (
      <Shader module="./scene.ts" values={{ pulse }}>
        {still}
      </Shader>
    )
  })
}
