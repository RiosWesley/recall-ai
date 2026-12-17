import { useState } from 'react'
import type { EngineMode, EngineStatus } from '../../../../shared/api.ts'
import { KEY_PROVIDERS, type KeyProvider } from '../../../../shared/engineModes.ts'
import { recall } from '../../data/bridge'
import { errorText } from '../../data/useIpc'
import { creditText } from './credit'
import { StepFoot } from './StepFoot'
import '../Ajustes/kit/Input.css'

/** Where each key is made, in three short steps. */
const HOW: Record<KeyProvider, { url: string; steps: string[] }> = {
  openrouter: {
    url: 'https://openrouter.ai/settings/keys',
    steps: ['Entre no OpenRouter com uma conta Google ou um e-mail.', 'Em Credits, ponha alguns dólares de crédito (cartão).', 'Em Keys, crie uma chave e copie.'],
  },
  gemini: {
    url: 'https://aistudio.google.com/apikey',
    steps: ['Entre no Google AI Studio com sua conta Google.', 'Clique em "Create API key" e copie a chave.', 'Para conversas grandes, ative o faturamento do projeto; o uso grátis tem limites baixos.'],
  },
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
      setResult({ ok: r.ok, text: r.ok ? `Chave do ${p.name} funcionando. ${r.message}` : keyProblem(r.message, provider) })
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
      <h2 className="ob-title">A chave do {p.name}</h2>
      <p className="ob-lead">É como o Recall se identifica no {p.name}. Fica guardada só neste computador, criptografada pelo Windows.</p>
      <section className="ob-card" aria-label={`Como criar a chave do ${p.name}`}>
        <ol className="ob-how">
          {how.steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        <a className="btn ob-how__open" href={how.url} target="_blank" rel="noreferrer">
          Abrir {how.url.replace('https://', '')}
        </a>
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
              placeholder={ready ? 'Chave guardada; cole outra para trocar' : 'Cole a chave aqui'}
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
        {!engine.canStoreKey && <p className="ob-error">Este computador não oferece armazenamento seguro para a chave; use a variável {p.env}.</p>}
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
        note={ready ? undefined : 'Sem a chave, a busca por palavras funciona e o resto espera.'}
      />
    </div>
  )
}
