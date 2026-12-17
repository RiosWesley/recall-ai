import type { Appearance } from '../../../../../shared/api.ts'
import { people, chats, useDirectory } from '../../../data/directory'
import { setAppearance, useAppearance, reducedMotion } from '../../../lib/appearance'
import { Segmented } from '../kit/Segmented'
import { Switch } from '../kit/Switch'
import { useSaved } from '../kit/SavedNote'
import { SectionHero } from '../parts/SettingsGroup'
import { AppearanceRow } from './AppearanceRow'
import './AparenciaSection.css'

const THEMES: { value: Appearance['tema']; label: string }[] = [
  { value: 'sistema', label: 'Seguir o Windows' },
  { value: 'claro', label: 'Claro' },
  { value: 'escuro', label: 'Escuro' },
]

const MOTION: { value: Appearance['movimento']; label: string }[] = [
  { value: 'sistema', label: 'Seguir o Windows' },
  { value: 'reduzir', label: 'Reduzir' },
]

const isDark = () => document.documentElement.dataset.theme === 'dark'

function themeHint(a: Appearance) {
  if (a.tema !== 'sistema') return 'Vale para todas as telas, também com o Windows no outro tema.'
  return `O Windows está no tema ${isDark() ? 'escuro' : 'claro'} agora; o Recall troca junto quando ele trocar.`
}

function motionHint(a: Appearance) {
  if (a.movimento === 'reduzir') return 'Nada desliza, balança ou segue o ponteiro; as telas trocam com um esmaecer curto.'
  return reducedMotion()
    ? 'O Windows pede menos animação, então o Recall já está com o movimento reduzido.'
    : 'Os orbes se movem em repouso e as telas deslizam ao trocar. Reduzir desliga isso só no Recall.'
}

/** #/ajustes/aparencia: each choice applies at once and is saved in the data folder. */
export function AparenciaSection() {
  useDirectory()
  const a = useAppearance()
  const [note, flash] = useSaved()
  // offered only when some photo was saved (WhatsApp connection): otherwise the switch would do nothing
  const hasPhotos = people.some((p) => p.photo) || chats.some((c) => c.photo)

  const change = (patch: Partial<Appearance>, text: string) => {
    void setAppearance(patch).then(() => flash(text))
  }

  return (
    <>
      <SectionHero id="aparencia" title={isDark() ? 'Tema escuro' : 'Tema claro'} note={note}>
        <p className="aj-hero__body">Muda só a aparência do Recall neste computador; as conversas e o que vem delas ficam iguais.</p>
      </SectionHero>
      <section className="aj-card aj-look" aria-label="Aparência">
        <AppearanceRow title="Tema" hint={themeHint(a)}>
          <Segmented legend="Tema" hideLegend value={a.tema} options={THEMES} onChange={(tema) => change({ tema }, 'Tema aplicado')} />
        </AppearanceRow>
        <AppearanceRow title="Movimento" hint={motionHint(a)}>
          <Segmented
            legend="Movimento"
            hideLegend
            value={a.movimento}
            options={MOTION}
            onChange={(movimento) => change({ movimento }, movimento === 'reduzir' ? 'Movimento reduzido' : 'Movimento como no Windows')}
          />
        </AppearanceRow>
        {hasPhotos && (
          <AppearanceRow
            title="Fotos de perfil"
            hint={a.fotos ? 'As fotos salvas pela conexão com o WhatsApp aparecem dentro dos orbes.' : 'Os orbes mostram só a cor de cada pessoa; as fotos continuam salvas.'}
          >
            <Switch label="Mostrar fotos nos orbes" hideText checked={a.fotos} onChange={(fotos) => change({ fotos }, fotos ? 'Fotos à mostra' : 'Fotos escondidas')} />
          </AppearanceRow>
        )}
      </section>
    </>
  )
}
