import { useState } from 'react'
import { recall } from '../../../data/bridge'
import { errorText, useIpc } from '../../../data/useIpc'
import { useSaved } from '../kit/SavedNote'
import { Group, Row, SectionHead } from '../parts/SettingsGroup'
import { CloudDisclosure } from './CloudDisclosure'
import { UsageSection } from './UsageSection'
import { EvalCases } from './EvalCases'
import '../kit/Input.css'
import './CloudEngine.css'

/** #/ajustes/ia: the Gemini key (saved encrypted on this computer), a connection test and what the key has spent. */
export function IaSection() {
  const status = useIpc('engine:status', [])
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState(false)
  const [test, setTest] = useState<{ ok: boolean; message: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [note, flash] = useSaved()
  const s = status.data

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
      status.reload()
    }
  }

  return (
    <>
      <SectionHead title="Motor de IA" note={note} />
      <CloudDisclosure />
      <Group title="Gemini">
        <Row
          label="Situação"
          hint={
            s
              ? s.configured
                ? s.source === 'ambiente'
                  ? 'Usando a variável GEMINI_API_KEY deste computador'
                  : 'Chave guardada neste computador, criptografada pelo Windows'
                : 'Sem chave: a busca por palavras funciona, o resto espera'
              : undefined
          }
        >
          <span className="rk-num">{s ? (s.configured ? 'Configurado' : 'Não configurado') : status.error ? 'Erro ao ler' : 'Lendo…'}</span>
        </Row>
        {s && s.source !== 'ambiente' && (
          <Row label="Chave de API" hint={s.canStoreKey ? 'Crie em aistudio.google.com, em "Get API key"' : 'Este computador não oferece armazenamento seguro'}>
            <input
              className="rk-input aj-key"
              type="password"
              aria-label="Chave de API do Gemini"
              placeholder={s.configured ? 'Cole outra chave para trocar' : 'Cole a chave aqui'}
              autoComplete="off"
              value={key}
              disabled={!s.canStoreKey}
              onChange={(e) => setKey(e.target.value)}
            />
          </Row>
        )}
        {s && (
          <Row label="Modelos" hint={`Respostas: ${s.models.answer} · fatos: ${s.models.extract} · resumos: ${s.models.enrich} · busca: ${s.models.embed}`} />
        )}
      </Group>
      {error && <p className="aj-cloud__error" role="alert">{error}</p>}
      {test && (
        <p className={`aj-cloud__test ${test.ok ? 'is-ok' : 'is-bad'}`} role="status">
          {test.message}
        </p>
      )}
      <div className="aj-cloud__actions">
        {s && s.source !== 'ambiente' && (
          <button
            type="button"
            className="btn btn--primary"
            disabled={!key.trim() || busy || !s.canStoreKey}
            onClick={() =>
              run(async () => {
                await recall.invoke('engine:setKey', key)
                setKey('')
                setTest(await recall.invoke('engine:test'))
                flash('Chave guardada')
              })
            }
          >
            Guardar chave
          </button>
        )}
        <button type="button" className="btn" disabled={!s?.configured || busy} onClick={() => run(async () => setTest(await recall.invoke('engine:test')))}>
          {busy ? 'Testando…' : 'Testar conexão'}
        </button>
        {s?.source === 'ajustes' && (
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await recall.invoke('engine:clearKey')
                setTest(null)
                flash('Chave removida')
              })
            }
          >
            Remover chave
          </button>
        )}
      </div>
      <UsageSection stamp={test} />
      <EvalCases />
    </>
  )
}
