import { useState } from 'react'
import type { EngineStatus } from '../../../../../shared/api.ts'
import { KEY_PROVIDERS, type KeyProvider } from '../../../../../shared/engineModes.ts'
import { recall } from '../../../data/bridge'
import { errorText } from '../../../data/useIpc'
import '../kit/Input.css'
import './CloudEngine.css'

interface Props {
  status: EngineStatus
  /** whose key this form holds */
  provider: KeyProvider
  /** reads the status again after a change */
  reload: () => void
  /** the quiet "applied" note */
  flash: (text: string) => void
  /** after a call that may have spent, so the spend reloads */
  onTested: (result: { ok: boolean; message: string } | null) => void
}

/**
 * One provider's key (saved encrypted on this computer), a connection test and removing the key.
 * The mode's own key tests every place the mode uses; an optional key tests only itself.
 */
export function KeyForm({ status: s, provider, reload, flash, onTested }: Props) {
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

  const k = s.keys[provider]
  const info = KEY_PROVIDERS[provider]
  const own = s.keyFor === provider
  const runTest = () => recall.invoke('engine:test', own ? undefined : provider)
  const fromSettings = k.source !== 'ambiente'
  return (
    <div className="aj-key">
      <div className="aj-key__row">
        {fromSettings && (
          <input
            className="rk-input aj-key__input"
            type="password"
            aria-label={`Chave de API do ${info.name}`}
            title="Guardada neste computador, criptografada pelo Windows"
            placeholder={k.has ? 'Cole outra chave para trocar' : 'Cole a chave aqui'}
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
                await recall.invoke('engine:setKey', provider, key)
                setKey('')
                tested(await runTest())
                flash('Chave guardada')
              })
            }
          >
            Guardar chave
          </button>
        )}
        <button type="button" className="btn" disabled={(own ? !s.configured : !k.has) || busy} onClick={() => run(async () => tested(await runTest()))}>
          {busy ? 'Testando…' : 'Testar conexão'}
        </button>
        {k.source === 'ajustes' && (
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await recall.invoke('engine:clearKey', provider)
                tested(null)
                flash('Chave removida')
              })
            }
          >
            Remover chave
          </button>
        )}
      </div>
      {!fromSettings && <p className="aj-key__hint">Chave da variável {info.env}.</p>}
      {fromSettings && (
        <p className="aj-key__hint">
          {s.canStoreKey ? (
            <a className="rk-link rk-link--inline" href={info.url} target="_blank" rel="noreferrer">
              Crie a chave em {info.site}
            </a>
          ) : (
            'Este computador não guarda chaves com segurança.'
          )}
        </p>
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
