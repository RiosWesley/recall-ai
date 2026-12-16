import { navigate } from '../../../router/useHashRoute'
import { buildQueue, eta, KIND_ORDER, kinds, rebuildCost, type Kind } from '../../Processamento/queue'
import { useSaved } from '../kit/SavedNote'
import { Group, Row, SectionHead } from '../parts/SettingsGroup'
import './IndicesSection.css'

const versions: Record<Kind, string> = { significado: 'versão 2', resumos: 'versão 4', fatos: 'versão 3', eventos: 'versão 2' }

/** #/ajustes/indices: what each index is, its version and coverage; rebuilds go through Processamento. */
export function IndicesSection() {
  const queue = buildQueue('rodando')
  const [note, flash] = useSaved()
  const coverage = (k: Kind) => {
    const ws = queue.filter((w) => w.kind === k)
    return ws.reduce((s, w) => s + w.done, 0) / ws.reduce((s, w) => s + w.total, 0)
  }
  return (
    <>
      <SectionHead title="Índices" note={note} />
      <Group>
        <Row label="Busca por palavras" hint="SQLite FTS5, versão 3 · reconstruir leva segundos">
          <button type="button" className="btn" onClick={() => flash('Busca por palavras reconstruída')}>
            Reconstruir
          </button>
        </Row>
        {KIND_ORDER.map((k) => {
          const pct = Math.round(coverage(k) * 100)
          return (
            <Row
              key={k}
              label={
                <span className="aj-idx__label">
                  {kinds[k].label}
                  <span className={`aj-idx__cov rk-num ${pct < 100 ? 'is-partial' : ''}`}>{pct < 100 ? `${pct}% pronto` : 'Completo'}</span>
                </span>
              }
              hint={`${kinds[k].model}, ${versions[k]} · reconstruir leva ${eta(rebuildCost(k).minutes)}`}
            >
              <button type="button" className="btn" onClick={() => navigate(`/processamento?reconstruir=${k}`)}>
                Reconstruir…
              </button>
            </Row>
          )
        })}
      </Group>
      <p className="aj-idx__foot">Depois de trocar o motor de IA, reconstrua resumos, fatos e eventos para usar o modelo novo</p>
    </>
  )
}
