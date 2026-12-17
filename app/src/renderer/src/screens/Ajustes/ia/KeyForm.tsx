import { useState } from 'react'
import type { EngineStatus } from '../../../../../shared/api.ts'
import { recall } from '../../../data/bridge'
import { errorText } from '../../../data/useIpc'
import '../kit/Input.css'
import './CloudEngine.css'

interface Props {
  status: EngineStatus
  /** reads the status again after a change */
  reload: () => void
  /** the quiet "applied" note */
  flash: (text: string) => void
  /** after a call that may have spent, so the spend reloads */
  onTested: (result: { ok: boolean; message: string } | null) => void
}

/** The Gemini key (saved encrypted on this computer), a connection test and removing the key. */
export function KeyForm({ status: s, reload, flash, onTested }: Props) {
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState(false)
  const [test, setTest] = useState<{ ok: boolean; message: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const tested = (r: { ok: boolean; message: string } | null) => (setTest(r), onTested(r))

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
      reload()
    }
  }

  const fromSettings = s.source !== 'ambiente'
  return (
    <div className="aj-key">
      <div className="aj-key__row">
        {fromSettings && (
          <input
            className="rk-input aj-key__input"
            type="password"
            aria-label="Chave de API do Gemini"
            placeholder={s.configured ? 'Cole outra chave para trocar' : 'Cole a chave aqui'}
            autoComplete="off"
            value={key}
            disabled={!s.canStoreKey}
            onChange={(e) => setKey(e.target.value)}
          />
        )}
        {fromSettings && (
          <button
            type="button"
            className="btn btn--primary"
            disabled={!key.trim() || busy || !s.canStoreKey}
            onClick={() =>
              run(async () => {
                await recall.invoke('engine:setKey', key)
                setKey('')
                tested(await recall.invoke('engine:test'))
                flash('Chave guardada')
              })
            }
          >
            Guardar chave
          </button>
        )}
        <button type="button" className="btn" disabled={!s.configured || busy} onClick={() => run(async () => tested(await recall.invoke('engine:test')))}>
          {busy ? 'Testando…' : 'Testar conexão'}
        </button>
        {s.source === 'ajustes' && (
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await recall.invoke('engine:clearKey')
                tested(null)
                flash('Chave removida')
              })
            }
          >
            Remover chave
          </button>
        )}
      </div>
      {fromSettings && (
        <p className="aj-key__hint">{s.canStoreKey ? 'Crie a chave em aistudio.google.com, em "Get API key". Fica criptografada pelo Windows neste computador.' : 'Este computador não oferece armazenamento seguro para a chave.'}</p>
      )}
      {error && (
        <p className="aj-cloud__error" role="alert">
          {error}
        </p>
      )}
      {test && (
        <p className={`aj-cloud__test ${test.ok ? 'is-ok' : 'is-bad'}`} role="status">
          {test.message}
        </p>
      )}
    </div>
  )
}
