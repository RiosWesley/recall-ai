import { useState } from 'react'
import { Block } from '../parts/SettingsGroup'

const points = [
  {
    title: 'É um método não oficial',
    text: 'O Recall entra como um WhatsApp Web, por uma biblioteca aberta (Baileys) que não é do WhatsApp nem aprovada por ele.',
  },
  {
    title: 'O WhatsApp pode restringir ou banir o número',
    text: 'Os termos do WhatsApp não permitem clientes assim. Uma restrição ou um banimento do número podem acontecer, e não há como garantir que não aconteçam.',
  },
  {
    title: 'O Recall só lê',
    text: 'Nunca envia mensagens, não marca nada como lido e não aparece como online. Só guarda as conversas que você escolher.',
  },
  {
    title: 'Tudo fica neste computador',
    text: 'A sessão fica guardada aqui e é apagada quando você desconecta. Aparece no celular em Dispositivos conectados, onde também dá para desconectar.',
  },
]

/** The warning the person reads before pairing, and their explicit yes. Shown every time the account is not connected. */
export function RiskNotice({ busy, onConnect }: { busy: boolean; onConnect: () => void }) {
  const [agreed, setAgreed] = useState(false)
  return (
    <Block title="Antes de conectar">
      <section className="aj-card wa-risk" aria-labelledby="wa-risk-title">
        <h4 id="wa-risk-title" className="visually-hidden">
          Riscos de conectar o WhatsApp
        </h4>
        <ul className="wa-risk__list">
          {points.map((p, i) => (
            <li key={p.title} className={i === 1 ? 'is-risk' : undefined}>
              <strong>{p.title}</strong>
              {p.text}
            </li>
          ))}
        </ul>
        <div className="wa-risk__consent">
          <label className="wa-check">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
            <span>Entendi os riscos e quero conectar este número mesmo assim</span>
          </label>
          <button type="button" className="btn btn--primary" disabled={!agreed || busy} onClick={onConnect}>
            {busy ? 'Abrindo…' : 'Conectar ao WhatsApp'}
          </button>
        </div>
      </section>
      <p className="wa-foot">Conversas antigas continuam entrando por Importar, com o arquivo exportado. A conexão mantém em dia, daqui para a frente, as conversas que você escolher.</p>
    </Block>
  )
}
