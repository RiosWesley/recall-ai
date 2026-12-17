import { useState } from 'react'
import { Segmented } from '../kit/Segmented'
import { useSaved } from '../kit/SavedNote'
import { SectionHero } from '../parts/SettingsGroup'
import { SettingCard } from './SettingCard'
import { OrbPreview } from './OrbPreview'

type Motion = 'sistema' | 'completo' | 'reduzido'
type Density = 'confortavel' | 'compacta'
type Fill = 'assinatura' | 'fotos'

const systemReduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** #/ajustes/aparencia */
export function AparenciaSection() {
  const [motion, setMotion] = useState<Motion>('sistema')
  const [density, setDensity] = useState<Density>('confortavel')
  const [fill, setFill] = useState<Fill>('assinatura')
  const [note, flash] = useSaved()
  return (
    <>
      <SectionHero id="aparencia" title="Como o Recall se mostra" note={note}>
        <p className="aj-hero__body">Movimento, espaço e o que aparece dentro dos orbes das pessoas.</p>
      </SectionHero>
      <div className="aj-cards aj-cards--two">
        <SettingCard title="Movimento" hint={`No Windows está ${systemReduced() ? 'reduzido' : 'completo'}`}>
          <Segmented
            legend="Movimento"
            hideLegend
            value={motion}
            options={[
              { value: 'sistema', label: 'Igual ao Windows' },
              { value: 'completo', label: 'Completo' },
              { value: 'reduzido', label: 'Reduzido' },
            ]}
            onChange={(v) => {
              setMotion(v)
              flash(v === 'sistema' ? 'Movimento segue o Windows' : `Movimento ${v}`)
            }}
          />
        </SettingCard>
        <SettingCard title="Densidade" hint="Espaço entre linhas e cartões">
          <Segmented
            legend="Densidade"
            hideLegend
            value={density}
            options={[
              { value: 'confortavel', label: 'Confortável' },
              { value: 'compacta', label: 'Compacta' },
            ]}
            onChange={(v) => {
              setDensity(v)
              flash(v === 'compacta' ? 'Densidade compacta' : 'Densidade confortável')
            }}
          />
        </SettingCard>
        <SettingCard wide title="Dentro dos orbes" hint="Cada pessoa tem um tom só dela" preview={<OrbPreview />}>
          <Segmented
            legend="Dentro dos orbes"
            hideLegend
            value={fill}
            options={[
              { value: 'assinatura', label: 'Tons gerados' },
              { value: 'fotos', label: 'Fotos, quando houver' },
            ]}
            onChange={(v) => {
              setFill(v)
              flash(v === 'fotos' ? 'Orbes mostram fotos quando houver' : 'Orbes mostram tons gerados')
            }}
          />
        </SettingCard>
      </div>
    </>
  )
}
