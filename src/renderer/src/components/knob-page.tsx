import { useEffect, useState } from 'react'
import { Info, ShieldAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  acceleratorOutput,
  DEFAULT_KNOB,
  isDefaultKnob,
  KNOB_ACTIONS,
  KNOB_SLOTS,
  type KnobAction,
  type KnobBinding,
  type KnobSlot,
} from '@shared/knob'
import { toAccelerator, type ShortcutParts } from '@shared/macros'
import type { DeviceStatus } from '@shared/types'
import { ShortcutRecorder } from '@/components/macros-page'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { usePreferences } from '@/hooks/use-layout'

/** Any key the helper can post is fine; the knob doesn't need a modifier like a macro trigger does. */
const validateKnobShortcut = (parts: ShortcutParts) =>
  acceleratorOutput(toAccelerator(parts)) ? null : 'knob.unsupported'

function ModeHint() {
  const { t } = useTranslation()
  return (
    <span className="group relative inline-flex" tabIndex={0}>
      <Info className="text-muted-foreground size-4" />
      <span
        role="tooltip"
        className="bg-popover text-popover-foreground pointer-events-none absolute top-full left-1/2 z-10 mt-2 w-64 -translate-x-1/2 rounded-md border px-3 py-2 text-xs font-normal opacity-0 shadow-md transition-opacity group-hover:opacity-100 group-focus:opacity-100"
      >
        {t('knob.modeHint')}
      </span>
    </span>
  )
}

function SlotRow({ slot, binding, onChange }: { slot: KnobSlot; binding: KnobBinding; onChange: (b: KnobBinding) => void }) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col gap-2">
      <Label>{t(`knob.slots.${slot}`)}</Label>
      <div className="grid grid-cols-2 gap-2">
        <Select value={binding.action} onValueChange={(v) => onChange({ ...binding, action: v as KnobAction })}>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {KNOB_ACTIONS.map((action) => (
              <SelectItem key={action} value={action}>
                {t(`knob.actions.${action}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {binding.action === 'shortcut' && (
          <ShortcutRecorder
            value={binding.accelerator}
            onChange={(accelerator) => onChange({ ...binding, accelerator })}
            validate={validateKnobShortcut}
          />
        )}
      </div>
    </div>
  )
}

export function KnobPage({ status }: { status: DeviceStatus | null }) {
  const { t } = useTranslation()
  const { preferences, updatePreferences } = usePreferences()
  const knob = preferences.knob
  const custom = !isDefaultKnob(knob)

  const [trusted, setTrusted] = useState(true)
  useEffect(() => {
    const check = () => void window.f75.hasAccessibility().then(setTrusted)
    check()
    const timer = window.setInterval(check, 2000)
    return () => window.clearInterval(timer)
  }, [])

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
      {custom && !trusted && (
        <Card className="border-amber-500/40 py-4">
          <CardContent className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <ShieldAlert className="size-5 shrink-0 text-amber-400" />
              <div className="text-sm font-medium">{t('macros.accessibility.title')}</div>
            </div>
            <Button variant="secondary" size="sm" onClick={() => void window.f75.requestAccessibility()}>
              {t('macros.accessibility.allow')}
            </Button>
          </CardContent>
        </Card>
      )}

      {status?.knobBlocked && (
        <Card className="border-amber-500/40 py-4">
          <CardContent className="flex items-center gap-3 text-sm">
            <ShieldAlert className="size-5 shrink-0 text-amber-400" />
            {t('knob.blocked')}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {t('knob.title')}
            <ModeHint />
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          {KNOB_SLOTS.map((slot) => (
            <SlotRow
              key={slot}
              slot={slot}
              binding={knob[slot]}
              onChange={(binding) => updatePreferences({ knob: { ...knob, [slot]: binding } })}
            />
          ))}
          <div className="flex items-center justify-between">
            <p className="text-muted-foreground text-xs">{t('knob.fKeys')}</p>
            <Button variant="ghost" size="sm" disabled={!custom} onClick={() => updatePreferences({ knob: DEFAULT_KNOB })}>
              {t('knob.reset')}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
