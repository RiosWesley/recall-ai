import { useState } from 'react'
import { Segmented } from '../kit/Segmented'
import { useSaved } from '../kit/SavedNote'
import { Group, Row, SectionHead } from '../parts/SettingsGroup'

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
      <SectionHead title="Aparência" note={note} />
      <Group>
        <Row label="Movimento" hint={`No Windows: ${systemReduced() ? 'reduzido' : 'completo'}`}>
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
        </Row>
        <Row label="Densidade">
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
        </Row>
        <Row label="Dentro dos orbes">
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
        </Row>
      </Group>
    </>
  )
}
