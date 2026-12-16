import { useState } from 'react'
import { plural } from '../../../lib/format'
import { failedFiles } from '../scenario'
import { goStep } from '../steps'
import { ErrorFile } from './ErrorFile'
import { StepHead } from './StepHead'
import { UnreadLines } from './UnreadLines'
import './ErrorStep.css'

/** Errors: one file readable in part, one empty export, one that is not an export at all. */
export function ErrorStep() {
  const [showLines, setShowLines] = useState(true)
  const [removed, setRemoved] = useState<string[]>([])
  const { partial, empty, unknown } = failedFiles
  const bad = partial.lines.length
  const gone = (f: string) => removed.includes(f)
  const remove = (f: string) => setRemoved((r) => [...r, f])

  return (
    <div>
      <StepHead title="Dois arquivos não puderam ser lidos" />
      <div className="imp-errors">
        <ErrorFile
          partial
          fileName={partial.fileName}
          meta={`${partial.understood} mensagens entendidas`}
          title={`${plural(bad, 'linha não foi entendida', 'linhas não foram entendidas')}`}
          actions={
            <>
              <button type="button" className="btn btn--primary" onClick={() => goStep('pessoas')}>
                Importar as {partial.understood} mensagens
              </button>
              <button type="button" className="btn" aria-expanded={showLines} onClick={() => setShowLines((s) => !s)}>
                {showLines ? 'Esconder as linhas' : `Ver as ${bad} linhas`}
              </button>
            </>
          }
          extra={<UnreadLines lines={partial.lines} open={showLines} />}
        >
          <p>
            Têm a data em mês/dia e hora com AM/PM porque o celular estava em inglês, e ficam de fora. Para trazê-las, exporte de novo com o celular em português e
            importe; só o que faltar entra.
          </p>
        </ErrorFile>

        {!gone(empty.fileName) && (
          <ErrorFile
            fileName={empty.fileName}
            meta={`${empty.sizeKb} KB, ${empty.lines} linhas`}
            title="A exportação está vazia"
            actions={
              <>
                <button type="button" className="btn" onClick={() => goStep('inicio')}>
                  Escolher outro arquivo
                </button>
                <button type="button" className="btn" onClick={() => remove(empty.fileName)}>
                  Tirar da lista
                </button>
              </>
            }
          >
            <p>
              Só tem o aviso de criptografia, nenhuma mensagem. Costuma ser uma exportação interrompida no celular: exporte de novo e confira se o
              arquivo passa de 1 KB.
            </p>
          </ErrorFile>
        )}

        {!gone(unknown.fileName) && (
          <ErrorFile
            fileName={unknown.fileName}
            meta={`${unknown.sizeKb} KB`}
            title="Não é uma exportação do WhatsApp"
            actions={
              <button type="button" className="btn" onClick={() => remove(unknown.fileName)}>
                Tirar da lista
              </button>
            }
          >
            <p>O Recall só lê os .txt ou .zip criados em Exportar conversa</p>
          </ErrorFile>
        )}
      </div>
    </div>
  )
}
