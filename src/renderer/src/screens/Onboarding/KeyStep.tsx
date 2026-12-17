import { useState } from 'react'
import type { EngineMode, EngineStatus } from '../../../../shared/api.ts'
import { KEY_PROVIDERS, type KeyProvider } from '../../../../shared/engineModes.ts'
import { recall } from '../../data/bridge'
import { errorText } from '../../data/useIpc'
import { creditText } from './credit'
import { StepFoot } from './StepFoot'
import '../Ajustes/kit/Input.css'

/** Where each key is made, in one line. */
const HOW: Record<KeyProvider, { url: string; line: string }> = {
  openrouter: { url: 'https://openrouter.ai/settings/keys', line: 'Ponha crédito na conta, crie uma chave e cole aqui.' },
  gemini: { url: 'https://aistudio.google.com/apikey', line: 'Crie uma chave no Google AI Studio e cole aqui.' },
}

const refused = (message: string) => /recusad|401|403|invalid|not valid/i.test(message)

/** A test result in words a person can act on. */
export function keyProblem(message: string, provider: KeyProvider): string {
  const name = KEY_PROVIDERS[provider].name
  if (refused(message)) return `O ${name} não aceitou a chave. Confira se copiou ela inteira, sem espaços, e se ela não foi apagada no site.`
  if (/cr[eé]dito|402|insufficient/i.test(message)) return `A chave vale, mas a conta do ${name} está sem crédito. Ponha crédito no site e teste de novo.`
  if (/conex|fetch failed|network|ENOTFOUND|ECONN|ETIMEDOUT|EAI_AGAIN|timeout/i.test(message)) return `Sem conexão com o ${name}. Confira a internet e teste de novo.`
  if (/limite|429/i.test(message)) return `O ${name} recusou por limite de uso agora. Espere um minuto e teste de novo.`
  return message
}

interface Props {
  provider: KeyProvider
  mode: EngineMode
  engine: EngineStatus
  today: string
  onBack: () => void
  onNext: () => void
}

/** How to get the key, a field to paste it, a live test with clear errors, and what it costs to start. */
export function KeyStep({ provider, mode, engine, today, onBack, onNext }: Props) {
  const p = KEY_PROVIDERS[provider]
  const how = HOW[provider]
  const saved = engine.keys?.[provider]
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null)
  const credit = creditText(mode, today)

  const test = async (save: boolean) => {
    setBusy(true)
    setResult(null)
    try {
      if (save) await recall.invoke('engine:setKey', provider, key)
      const r = await recall.invoke('engine:test', provider)
      setResult({ ok: r.ok, text: r.ok ? 'Chave funcionando.' : keyProblem(r.message, provider) })
      // a key the provider refuses is not kept: the next start would only wait on it
      if (save && !r.ok && refused(r.message)) await recall.invoke('engine:clearKey', provider)
      else if (save) setKey('')
    } catch (err) {
      setResult({ ok: false, text: keyProblem(errorText(err), provider) })
    } finally {
      setBusy(false)
    }
  }

  // a refused key is removed right after its test, so a saved one is worth continuing with
  const ready = !!saved?.has
  return (
    <div className="ob-step">
      <h2 className="ob-title">Chave do {p.name}</h2>
      <p className="ob-lead">
        {how.line}{' '}
        <a className="rk-link rk-link--inline" href={how.url} target="_blank" rel="noreferrer">
          Abrir {how.url.replace('https://', '').split('/')[0]}
        </a>
      </p>
      <section className="ob-card" aria-label={`Chave do ${p.name}`}>
        {saved?.source === 'ambiente' ? (
          <p className="ob-key__saved">A chave vem da variável {p.env} deste computador.</p>
        ) : (
          <form
            className="ob-key"
            onSubmit={(e) => {
              e.preventDefault()
              if (key.trim()) void test(true)
            }}
          >
            <input
              className="rk-input"
              type="password"
              aria-label={`Chave do ${p.name}`}
              placeholder={ready ? 'Chave guardada; cole outra para trocar' : 'Cole a chave'}
              autoComplete="off"
              spellCheck={false}
              value={key}
              disabled={busy || !engine.canStoreKey}
              onChange={(e) => setKey(e.target.value)}
            />
            <button type="submit" className={`btn ${ready ? '' : 'btn--primary'}`} disabled={!key.trim() || busy}>
              {busy ? 'Testando…' : 'Guardar e testar'}
            </button>
            {ready && (
              <button type="button" className="btn" disabled={busy} onClick={() => void test(false)}>
                Testar a guardada
              </button>
            )}
          </form>
        )}
        {!engine.canStoreKey && <p className="ob-error">Sem armazenamento seguro aqui; use a variável {p.env}.</p>}
        {result && (
          <p className={`ob-test ${result.ok ? 'is-ok' : 'is-bad'}`} role="status">
            {result.text}
          </p>
        )}
        {credit && <p className="ob-card__hint">{credit}</p>}
      </section>
      <StepFoot
        onBack={onBack}
        onNext={onNext}
        primary={ready}
        nextLabel={ready ? 'Continuar' : 'Continuar sem chave'}
        note={ready ? undefined : 'Sem chave, só a busca por palavras funciona.'}
      />
    </div>
  )
}
