import { useState } from 'react'
import { data } from '../../../fixtures/index.ts'
import { Glyph } from '../kit/Glyph'
import { SelectField } from '../kit/SelectField'
import { Group, Row } from '../parts/SettingsGroup'
import './LocalEngine.css'

export const localModels = [
  { value: 'qwen7', label: 'Qwen2.5 7B Instruct (Q4_K_M)', size: '4,7 GB', note: 'Recomendado para esta máquina, já baixado' },
  { value: 'qwen14', label: 'Qwen2.5 14B Instruct (Q4_K_M)', size: '9,0 GB', note: 'Melhor em perguntas longas, cerca de 2 vezes mais lento' },
  { value: 'llama3', label: 'Llama 3.2 3B Instruct (Q4_K_M)', size: '2,0 GB', note: 'O mais rápido, resumos mais simples' },
]

/** Local engine: what this machine is, what it can run, which model. */
export function LocalEngine({ onSaved }: { onSaved: (text: string) => void }) {
  const hw = data.settings.hardware
  const [model, setModel] = useState('qwen7')
  const chosen = localModels.find((m) => m.value === model)!
  const can = [
    { ok: true, text: `Modelos de até 14B na placa de vídeo (${hw.vramGb} GB), com folga` },
    { ok: true, text: 'Busca por significado em todas as conversas sem esperar' },
    { ok: false, text: 'Modelos de 32B ou mais: cabem só na memória do sistema e ficam lentos' },
  ]
  return (
    <>
      <Group title="Este computador">
        <dl className="aj-hw">
          <div>
            <dt>Processador</dt>
            <dd>{hw.cpu}</dd>
          </div>
          <div>
            <dt>Memória</dt>
            <dd className="rk-num">{hw.ramGb} GB</dd>
          </div>
          <div>
            <dt>Placa de vídeo</dt>
            <dd className="rk-num">
              {hw.gpu}, {hw.vramGb} GB
            </dd>
          </div>
          <div>
            <dt>Disco livre</dt>
            <dd className="rk-num">{hw.diskFreeGb} GB</dd>
          </div>
        </dl>
        <ul className="aj-can">
          {can.map((c) => (
            <li key={c.text} className={c.ok ? '' : 'is-no'}>
              <Glyph name={c.ok ? 'check' : 'close'} size={14} />
              {c.text}
            </li>
          ))}
        </ul>
      </Group>
      <Group title="Modelo de linguagem">
        <Row label="Modelo" hint={chosen.note}>
          <SelectField
            label="Modelo de linguagem"
            hideLabel
            className="aj-model"
            value={model}
            options={localModels.map((m) => ({ value: m.value, label: `${m.label} · ${m.size}` }))}
            onChange={(v) => {
              setModel(v)
              const m = localModels.find((x) => x.value === v)!
              onSaved(v === 'qwen7' ? `Usando ${m.label}` : `Usando ${m.label}; o download de ${m.size} começou`)
            }}
          />
        </Row>
      </Group>
    </>
  )
}
