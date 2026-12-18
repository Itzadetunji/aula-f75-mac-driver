import { useTranslation } from 'react-i18next'
import { LAYOUT_VARIANTS, type LayoutVariant } from '@shared/layout'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useLayout } from '@/hooks/use-layout'

/** Picks which F75 variant is connected. Labels live under `layout.variant` in the locale files. */
export function LayoutVariantSelect() {
  const { t } = useTranslation()
  const { layoutVariant, setLayoutVariant } = useLayout()

  return (
    <div className="flex flex-col gap-2">
      <Label>{t('layout.variant.label')}</Label>
      <Select value={layoutVariant} onValueChange={(v) => setLayoutVariant(v as LayoutVariant)}>
        <SelectTrigger className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {LAYOUT_VARIANTS.map((variant) => (
            <SelectItem key={variant} value={variant}>
              {t(`layout.variant.${variant}`)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
