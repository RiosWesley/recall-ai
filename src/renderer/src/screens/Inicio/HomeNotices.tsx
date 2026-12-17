import type { ReactNode } from 'react'
import type { EngineStatus, UiJob, UiPerson } from '../../../../shared/api.ts'
import { PersonOrb } from '../../components/PersonOrb/PersonOrb'
import { plural } from '../../lib/format'
import { SuggestionText } from '../Pessoas/names'
import { jobLabel } from '../Processamento/queue'
import './HomeNotices.css'

interface Props {
  jobs: UiJob[]
  engine?: EngineStatus
  /** chats are in but nothing was extracted from them yet */
  bare: boolean
  /** two names that may be one person, and how many more pairs wait */
  merge?: { a: UiPerson; b: UiPerson; more: number }
}

interface Notice {
  key: string
  mark: ReactNode
  title: ReactNode
  detail?: string
  href: string
  action: string
}

const dot = (kind: 'busy' | 'stuck') => <span className={`hnotice__dot hnotice__dot--${kind}`} />

/** What waits on the user or on the queue, each with the place where it is settled. Says nothing when all is well. */
function noticesOf({ jobs, engine, bare, merge }: Props): Notice[] {
  const out: Notice[] = []
  const running = jobs.find((j) => j.status === 'running')
  const queued = jobs.filter((j) => j.status === 'queued').length
  const blocked = jobs.filter((j) => j.status === 'blocked').length
  const failed = jobs.filter((j) => j.status === 'failed').length
  const noKey = engine !== undefined && !engine.configured
  if (running)
    out.push({
      key: 'running',
      mark: dot('busy'),
      title: `Processando: ${jobLabel(running)}`,
      detail: `${Math.round(running.progress * 100)}% desta etapa${queued ? `, e mais ${plural(queued, 'tarefa na fila', 'tarefas na fila')}` : ''}`,
      href: '#/processamento',
      action: 'Acompanhar',
    })
  if (blocked || (bare && noKey))
    out.push({
      key: 'key',
      mark: dot('stuck'),
      title: bare ? 'Fatos, momentos e resumos ainda não foram extraídos' : engine?.missing && engine.missing !== 'chave' ? 'Há conversas esperando o motor local' : 'Há conversas esperando a chave do Gemini',
      detail:
        engine?.missing && engine.missing !== 'chave'
          ? 'Até o motor local ser baixado, o Recall guarda e busca as mensagens, mas não lê o que elas contam. O download fica em Ajustes.'
          : 'Sem a chave, o Recall guarda e busca as mensagens, mas não lê o que elas contam. Ela é informada em Ajustes.',
      href: '#/ajustes',
      action: 'Abrir Ajustes',
    })
  else if (bare && !running)
    out.push({
      key: 'bare',
      mark: dot('stuck'),
      title: 'Nenhum fato ou momento guardado ainda',
      detail: queued ? `${plural(queued, 'tarefa espera', 'tarefas esperam')} na fila.` : 'O processamento terminou sem extrair nada destas conversas.',
      href: '#/processamento',
      action: 'Ver processamento',
    })
  if (failed)
    out.push({
      key: 'failed',
      mark: dot('stuck'),
      title: plural(failed, 'tarefa falhou', 'tarefas falharam'),
      detail: 'Dá para tentar de novo em Processamento.',
      href: '#/processamento',
      action: 'Ver falhas',
    })
  if (merge)
    out.push({
      key: 'merge',
      mark: (
        <span className="hnotice__pair">
          <PersonOrb personId={merge.a.id} size={28} />
          <PersonOrb personId={merge.b.id} size={28} />
        </span>
      ),
      title: 'Podem ser a mesma pessoa',
      // the sentence itself is rendered below, it has markup
      href: `#/pessoas/${merge.a.id}`,
      action: 'Revisar',
    })
  return out
}

/** Small housekeeping: the queue when it is running or stuck, and a pending join. */
export function HomeNotices(props: Props) {
  const notices = noticesOf(props)
  if (!notices.length) return null
  return (
    <section className="hnotices" aria-label="Para resolver">
      <ul>
        {notices.map((n) => (
          <li key={n.key}>
            <a className="hnotice" href={n.href}>
              <span className="hnotice__mark">{n.mark}</span>
              <span className="hnotice__body">
                <span className="hnotice__title">{n.title}</span>
                <span className="hnotice__detail">{n.key === 'merge' && props.merge ? <SuggestionText {...props.merge} /> : n.detail}</span>
              </span>
              <span className="hnotice__action">{n.action}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
