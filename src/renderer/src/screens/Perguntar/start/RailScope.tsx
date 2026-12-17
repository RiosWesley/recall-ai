import { chats, useDirectory } from '../../../data/directory'
import { useIpc } from '../../../data/useIpc'
import { navigate } from '../../../router/useHashRoute'
import { plural } from '../../../lib/format'
import { formatSpan } from '../../Conversas/model/format'
import { keyName } from '../../Ajustes/ia/engineText'
import './RailScope.css'

const nf = new Intl.NumberFormat('pt-BR')

/** Before the first question: what answers are drawn from, and who writes them. */
export function RailScope() {
  useDirectory()
  const o = useIpc('app:overview', [], ['data:changed']).data
  if (!o || !o.chats) return null
  const firsts = chats.flatMap((c) => c.firstAt ?? []).sort()
  const lasts = chats.flatMap((c) => c.lastAt ?? []).sort()
  const span = firsts.length && lasts.length ? formatSpan(firsts[0], lasts.at(-1)!) : null
  return (
    <section className="rscope" aria-label="De onde vêm as respostas">
      <p className="rscope__lead">As perguntas que você fizer ficam aqui, com as respostas.</p>
      <dl className="rscope__facts">
        <div>
          <dt>Respostas vêm de</dt>
          <dd className="rk-num">
            {nf.format(o.messages)} mensagens em {plural(o.chats, 'conversa', 'conversas')}
          </dd>
        </div>
        {span && (
          <div>
            <dt>Período</dt>
            <dd>{span}</dd>
          </div>
        )}
        <div>
          <dt>Quem escreve a resposta</dt>
          <dd>
            {o.engine.configured ? (
              <>{o.engine.mode === 'local' ? 'O modelo local, neste computador' : o.engine.mode === 'economico' ? 'DeepSeek V4.1 Flash, pelo OpenRouter' : 'Gemini'}, citando as mensagens de cada frase</>
            ) : (
              <>
                {o.engine.missing === 'chave' ? `Sem a chave do ${keyName(o.engine)}` : 'Sem o motor local'}, a resposta mostra as mensagens mais próximas da pergunta.{' '}
                <a
                  className="rscope__link"
                  href="#/ajustes/ia"
                  onClick={(e) => {
                    e.preventDefault()
                    navigate('/ajustes/ia')
                  }}
                >
                  {o.engine.missing === 'chave' ? 'Configurar a chave' : 'Baixar o motor local'}
                </a>
              </>
            )}
          </dd>
        </div>
      </dl>
    </section>
  )
}
