import { useState } from 'react'
import { navigate } from '../../../router/useHashRoute'
import { plural } from '../../../lib/format'
import { UnreadLines } from './UnreadLines'
import { readable, type Item } from './model'
import './DoneStep.css'

const nf = new Intl.NumberFormat('pt-BR')

/** The import report: what is new, what was already here, and every line that could not be read. */
export function DoneStep({ items, onAgain }: { items: Item[]; onAgain: () => void }) {
  const files = readable(items)
  const [open, setOpen] = useState<string | null>(null)
  const firstChat = files.find((f) => f.report)?.report?.chatId
  return (
    <div className="imp-done is-skipped">
      <div className="imp-done__text">
        <h2 className="imp-done__title">{files.length === 1 && files[0].report ? `${files[0].report.chatName} já está aqui` : 'Importação concluída'}</h2>
        {files.map((f) => {
          const r = f.report
          if (!r)
            return (
              <p key={f.path} className="imp-done__merge">
                {f.name}: {f.saveError}
              </p>
            )
          return (
            <section key={f.path} className="imp-done__file">
              <h3>{r.chatName}</h3>
              <dl className="imp-done__stats">
                <div>
                  <dt>Novas</dt>
                  <dd className="rk-num">{nf.format(r.added)}</dd>
                </div>
                <div>
                  <dt>Já estavam aqui</dt>
                  <dd className="rk-num">{nf.format(r.alreadyPresent)}</dd>
                </div>
                <div>
                  <dt>Não entendidas</dt>
                  <dd className="rk-num">{plural(r.unparsed.length, 'linha', 'linhas')}</dd>
                </div>
              </dl>
              {r.unparsed.length > 0 && (
                <>
                  <button type="button" className="rk-link" aria-expanded={open === f.path} onClick={() => setOpen(open === f.path ? null : f.path)}>
                    Ver as linhas não entendidas
                  </button>
                  <UnreadLines open={open === f.path} lines={r.unparsed.map((l) => ({ n: l.line, text: l.text }))} />
                </>
              )}
            </section>
          )
        })}
        <div className="imp-done__actions">
          {firstChat && (
            <button type="button" className="btn btn--primary" onClick={() => navigate(`/conversas/${firstChat}`)}>
              Abrir a conversa
            </button>
          )}
          <button type="button" className="btn" onClick={() => navigate('/buscar')}>
            Buscar
          </button>
          <button type="button" className="btn" onClick={onAgain}>
            Importar mais
          </button>
        </div>
        <p className="imp-done__queue">
          A busca por significado, os resumos e os fatos entram na fila de processamento{' · '}
          <a
            className="rk-link rk-link--inline"
            href="#/processamento"
            onClick={(e) => {
              e.preventDefault()
              navigate('/processamento')
            }}
          >
            Acompanhar
          </a>
        </p>
      </div>
    </div>
  )
}
