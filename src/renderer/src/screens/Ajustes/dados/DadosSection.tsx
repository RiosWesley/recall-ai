import { useIpc } from '../../../data/useIpc'
import { useSaved } from '../kit/SavedNote'
import { SectionHero } from '../parts/SettingsGroup'
import { bytes } from '../ia/engineText'
import { DataPlaces } from './DataPlaces'
import { WipeDerived } from './WipeDerived'
import { WipeAll } from './WipeAll'
import './DadosSection.css'

/** #/ajustes/dados: where everything lives and how big it is, then the two ways of erasing, mildest first. */
export function DadosSection() {
  const usage = useIpc('data:usage', [], ['data:changed', 'jobs:changed'])
  const [note, flash] = useSaved()
  const u = usage.data
  const total = u ? u.db + u.media + u.photos + u.whatsapp : 0
  const title = u ? `${bytes(total)} neste computador` : usage.error ? 'Erro ao ler os dados' : 'Lendo…'
  return (
    <>
      <SectionHero id="dados" title={title} note={note}>
        <p className="aj-hero__body">Numa pasta deste computador; os modelos baixados ficam à parte.</p>
      </SectionHero>
      {u && <DataPlaces usage={u} />}
      {u && <WipeDerived counts={u.derived} onDone={(text) => (flash(text), usage.reload())} />}
      <WipeAll />
    </>
  )
}
