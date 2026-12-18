/** Knob remapping. The helper seizes the knob's HID interface and performs these instead of volume/mute. */

export const KNOB_SLOTS = ['left', 'right', 'press'] as const
export type KnobSlot = (typeof KNOB_SLOTS)[number]

/** Labels live under `knob.actions` in the locale files. */
export const KNOB_ACTIONS = [
  'volumeDown',
  'volumeUp',
  'mute',
  'scrollDown',
  'scrollUp',
  'prevTab',
  'nextTab',
  'zoomOut',
  'zoomIn',
  'brightnessDown',
  'brightnessUp',
  'prevTrack',
  'nextTrack',
  'playPause',
  'missionControl',
  'none',
  'shortcut',
] as const
export type KnobAction = (typeof KNOB_ACTIONS)[number]

export interface KnobBinding {
  action: KnobAction
  /** Electron accelerator, used when `action` is `shortcut`. */
  accelerator: string
}

export type KnobSettings = Record<KnobSlot, KnobBinding>

export const DEFAULT_KNOB: KnobSettings = {
  left: { action: 'volumeDown', accelerator: '' },
  right: { action: 'volumeUp', accelerator: '' },
  press: { action: 'mute', accelerator: '' },
}

export const isDefaultKnob = (knob: KnobSettings) =>
  KNOB_SLOTS.every((slot) => knob[slot].action === DEFAULT_KNOB[slot].action)

export function normalizeKnob(value: unknown): KnobSettings {
  const knob = (value ?? {}) as Partial<Record<KnobSlot, Partial<KnobBinding>>>
  return Object.fromEntries(
    KNOB_SLOTS.map((slot) => {
      const b = knob[slot]
      const action = KNOB_ACTIONS.includes(b?.action as KnobAction) ? (b!.action as KnobAction) : DEFAULT_KNOB[slot].action
      return [slot, { action, accelerator: typeof b?.accelerator === 'string' ? b.accelerator : '' }]
    }),
  ) as KnobSettings
}

/** What the helper performs. `media` keys are NX_KEYTYPE_* values. */
export type KnobOutput =
  | { type: 'media'; key: number }
  | { type: 'keys'; keyCode: number; flags: Modifier[] }
  | { type: 'scroll'; lines: number }
  | { type: 'missionControl' }
  | { type: 'none' }

type Modifier = 'command' | 'control' | 'alt' | 'shift'

const MEDIA: Partial<Record<KnobAction, number>> = {
  volumeUp: 0,
  volumeDown: 1,
  brightnessUp: 2,
  brightnessDown: 3,
  mute: 7,
  playPause: 16,
  nextTrack: 17,
  prevTrack: 18,
}

const SHORTCUTS: Partial<Record<KnobAction, string>> = {
  prevTab: 'Control+Shift+Tab',
  nextTab: 'Control+Tab',
  zoomOut: 'Command+-',
  zoomIn: 'Command+=',
}

/** macOS virtual key codes (ANSI) for the keys an accelerator can name. */
const KEY_CODES: Record<string, number> = {
  A: 0, S: 1, D: 2, F: 3, H: 4, G: 5, Z: 6, X: 7, C: 8, V: 9, B: 11, Q: 12, W: 13, E: 14, R: 15, Y: 16, T: 17,
  '1': 18, '2': 19, '3': 20, '4': 21, '6': 22, '5': 23, '=': 24, '9': 25, '7': 26, '-': 27, '8': 28, '0': 29,
  ']': 30, O: 31, U: 32, '[': 33, I: 34, P: 35, Return: 36, L: 37, J: 38, "'": 39, K: 40, ';': 41, '\\': 42,
  ',': 43, '/': 44, N: 45, M: 46, '.': 47, Tab: 48, Space: 49, '`': 50, Backspace: 51, Escape: 53,
  F1: 122, F2: 120, F3: 99, F4: 118, F5: 96, F6: 97, F7: 98, F8: 100, F9: 101, F10: 109, F11: 103, F12: 111,
  F13: 105, F14: 107, F15: 113, F16: 106, F17: 64, F18: 79, F19: 80, F20: 90,
  Home: 115, PageUp: 116, Delete: 117, End: 119, PageDown: 121, Left: 123, Right: 124, Down: 125, Up: 126,
}

const MODIFIERS: Record<string, Modifier> = { Command: 'command', Control: 'control', Alt: 'alt', Shift: 'shift' }

export function acceleratorOutput(accelerator: string): KnobOutput | null {
  const parts = accelerator.split('+')
  // "Command+=" splits fine, but "Command++" would not; the recorder never produces "+".
  const keyCode = KEY_CODES[parts.at(-1) ?? '']
  if (keyCode === undefined) return null
  const flags = parts.slice(0, -1).map((p) => MODIFIERS[p])
  if (flags.some((f) => !f)) return null
  return { type: 'keys', keyCode, flags }
}

export function knobOutput({ action, accelerator }: KnobBinding): KnobOutput {
  if (action in MEDIA) return { type: 'media', key: MEDIA[action]! }
  if (action in SHORTCUTS) return acceleratorOutput(SHORTCUTS[action]!)!
  switch (action) {
    case 'scrollDown':
      return { type: 'scroll', lines: -3 }
    case 'scrollUp':
      return { type: 'scroll', lines: 3 }
    case 'missionControl':
      return { type: 'missionControl' }
    case 'shortcut':
      return acceleratorOutput(accelerator) ?? { type: 'none' }
    default:
      return { type: 'none' }
  }
}
