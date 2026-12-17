import type { UiDataUsage } from '../../../../../shared/api.ts'
import { recall } from '../../../data/bridge'
import { Block } from '../parts/SettingsGroup'
import { bytes } from '../ia/engineText'

const size = (n: number) => (n === 0 ? 'vazio' : n < 1e6 ? 'menos de 1 MB' : bytes(n))

/** The data folder part by part, and the local engine's folder apart, each with a way to open it. */
export function DataPlaces({ usage: u }: { usage: UiDataUsage }) {
  const parts = [
    { name: 'Conversas, pessoas e fatos', n: u.db },
    { name: 'Áudios, fotos e vídeos', n: u.media },
    { name: 'Fotos de perfil', n: u.photos },
    { name: 'Sessão do WhatsApp', n: u.whatsapp },
  ]
  return (
    <Block title="Onde ficam">
      <section className="aj-card aj-places" aria-label="Onde ficam os dados">
        <ul className="aj-places__list">
          {parts.map((p) => (
            <li key={p.name}>
              <span className="aj-places__name">{p.name}</span>
              <span className="aj-places__size rk-num">{size(p.n)}</span>
            </li>
          ))}
        </ul>
        <div className="aj-places__folder">
          <code title={u.folder}>{u.folder}</code>
          <button type="button" className="btn" onClick={() => void recall.invoke('data:openFolder', 'dados')}>
            Abrir pasta
          </button>
        </div>
        <div className="aj-places__apart">
          <span className="aj-places__name">Motor local e modelos</span>
          <span className="aj-places__size rk-num">{u.models.bytes ? bytes(u.models.bytes) : 'nada baixado'}</span>
        </div>
        <div className="aj-places__folder">
          <code title={u.models.folder}>{u.models.folder}</code>
          {u.models.bytes > 0 && (
            <button type="button" className="btn" onClick={() => void recall.invoke('data:openFolder', 'modelos')}>
              Abrir pasta
            </button>
          )}
        </div>
      </section>
    </Block>
  )
}
