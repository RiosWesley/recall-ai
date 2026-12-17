// What a first US$ 5 of credit pays for, from the measured rates (shared/estimate.ts), for the key step.
import type { EngineMode } from '../../../../shared/api.ts'
import { MEASURED, geminiFactor, geminiRiseAfter } from '../../../../shared/estimate.ts'

export const START_USD = 5

/** Rounded down, so the promise is never more than the measurement: 10 mil steps over 100 mil, 5 mil over 20 mil. */
function down(n: number) {
  const step = n >= 100_000 ? 10_000 : n >= 20_000 ? 5_000 : 1_000
  return Math.max(step, Math.floor(n / step) * step)
}

/** Messages US$ 5 processes in a mode, as a range; null for a mode that costs nothing. */
export function messagesFor(mode: EngineMode, day: string, usd = START_USD): { lo: number; hi: number } | null {
  const r = MEASURED[mode]
  const factor = mode === 'nuvem' || mode === 'misto' ? geminiFactor(day) : 1
  const perK = (v: number) => v * factor + r.embedUsd * factor
  if (r.readUsd.hi === 0) return null
  return { lo: down((usd / perK(r.readUsd.hi)) * 1000), hi: down((usd / perK(r.readUsd.lo)) * 1000) }
}

const k = (n: number) => new Intl.NumberFormat('pt-BR').format(n / 1000)

/** "US$ 5 de crédito dão para cerca de 100 a 200 mil mensagens", with Gemini's coming price rise when there is one. */
export function creditText(mode: EngineMode, day: string): string | null {
  const m = messagesFor(mode, day)
  if (!m) return null
  const range = m.lo === m.hi ? `${k(m.lo)} mil` : `${k(m.lo)} a ${k(m.hi)} mil`
  const base = `US$ ${START_USD} de crédito dão para cerca de ${range} mensagens processadas; cada pergunta custa uma fração de centavo.`
  const rise = mode === 'nuvem' || mode === 'misto' ? geminiRiseAfter(day) : null
  return rise ? `${base} A partir de ${rise.slice(8, 10)}/${rise.slice(5, 7)}/${rise.slice(0, 4)}, o Google cobra o dobro e a conta cai pela metade.` : base
}
