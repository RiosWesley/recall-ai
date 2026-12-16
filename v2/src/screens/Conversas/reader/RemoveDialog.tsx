import { useLayoutEffect, useMemo, useRef } from 'react'
import { personById } from '../../../fixtures/index.ts'
import { plural } from '../../../lib/format'
import { removalOf, type ChatInfo } from '../model/chats'
import './RemoveDialog.css'

interface Props {
  info: ChatInfo
  onCancel: () => void
  onConfirm: () => void
}

const list = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} e ${names.at(-1)}` : names[0])

/** Native modal dialog: focus trap and inert background for free. States exactly what goes and what stays. */
export function RemoveDialog({ info, onCancel, onConfirm }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const cancel = useRef<HTMLButtonElement>(null)
  const r = useMemo(() => removalOf(info), [info])
  const { chat, record } = info

  useLayoutEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    dialog.current?.showModal()
    cancel.current?.focus() // the safe choice holds focus
    return () => previous?.focus?.({ preventScroll: true })
  }, [])

  const factPeople = new Set(r.factsGone.map((f) => f.personId)).size
  return (
    <dialog
      ref={dialog}
      className="rdialog"
      aria-labelledby="rdialog-title"
      aria-describedby="rdialog-lead"
      onCancel={(e) => {
        e.preventDefault()
        onCancel()
      }}
      onClick={(e) => e.target === dialog.current && onCancel()}
    >
      <div className="rdialog__body">
        <h2 id="rdialog-title">Remover {chat.name} do Recall?</h2>
        <p id="rdialog-lead" className="rdialog__lead">
          Não dá para desfazer
        </p>
        <h3>Sai do Recall</h3>
        <ul className="rdialog__list rdialog__list--gone">
          <li>
            <strong>{plural(r.messages, 'mensagem', 'mensagens')}</strong>
            , com a busca e os resumos delas
          </li>
          {r.factsGone.length > 0 && (
            <li>
              <strong>{plural(r.factsGone.length, 'fato', 'fatos')}</strong> sobre {plural(factPeople, 'pessoa', 'pessoas')} que só esta conversa sustenta
            </li>
          )}
          {r.eventsGone.length > 0 && (
            <li>
              <strong>{plural(r.eventsGone.length, 'momento', 'momentos')}</strong> da linha do tempo: {list(r.eventsGone.map((e) => e.title))}
            </li>
          )}
          {r.peopleGone.length > 0 && (
            <li>
              <strong>{list(r.peopleGone.map((id) => personById.get(id)!.name))}</strong>, que só aparecem aqui, saem de Pessoas
            </li>
          )}
        </ul>
        {(r.factsWeakened.length > 0 || r.eventsWeakened.length > 0 || r.questions.length > 0) && (
          <>
            <h3>Continua, com menos fontes</h3>
            <ul className="rdialog__list">
              {r.factsWeakened.length > 0 && <li>{plural(r.factsWeakened.length, 'fato confirmado', 'fatos confirmados')} também por outras conversas</li>}
              {r.eventsWeakened.length > 0 && <li>{plural(r.eventsWeakened.length, 'momento', 'momentos')} da linha do tempo com fontes em outras conversas</li>}
              {r.questions.length > 0 && (
                <li>
                  {plural(r.questions.length, 'resposta salva perde', 'respostas salvas perdem')} as citações daqui: {list(r.questions.map((q) => `“${q.question}”`))}
                </li>
              )}
            </ul>
          </>
        )}
        {record && (
          <p className="rdialog__keep">
            O arquivo <span>{record.fileName}</span> continua no seu computador, se quiser importar de novo
          </p>
        )}
      </div>
      <footer className="rdialog__actions">
        <button type="button" className="btn conv-hit" ref={cancel} onClick={onCancel}>
          Cancelar
        </button>
        <button type="button" className="btn btn--danger-solid conv-hit" onClick={onConfirm}>
          Remover {chat.name}
        </button>
      </footer>
    </dialog>
  )
}
