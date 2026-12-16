import { useState } from 'react'
import { plural } from '../../lib/format'
import { recall } from '../../data/bridge'
import { errorText } from '../../data/useIpc'
import { ScreenFrame } from '../Ajustes/kit/ScreenFrame'
import { ExportGuide } from './start/ExportGuide'
import { StartStep } from './start/StartStep'
import { StepTrail } from './flow/StepTrail'
import { DetectedStep } from './flow/DetectedStep'
import { WhoStep } from './flow/WhoStep'
import { SavingStep } from './flow/SavingStep'
import { DoneStep } from './flow/DoneStep'
import { readable, type Item, type Step } from './flow/model'

/** Importar: choose files, check what they are, say who you are, store, read the report. */
export function ImportarScreen() {
  const [step, setStep] = useState<Step>('inicio')
  const [items, setItems] = useState<Item[]>([])
  const patch = (path: string, p: Partial<Item>) => setItems((list) => list.map((i) => (i.path === path ? { ...i, ...p } : i)))

  const read = (files: { path: string; name: string }[]) => {
    if (!files.length) return
    setItems(files.map((f) => ({ ...f, target: 'new', ...(/\.(txt|zip)$/i.test(f.name) ? {} : { error: 'Não é um export do WhatsApp: escolha o .txt ou o .zip que o WhatsApp gerou.' }) })))
    setStep('detectado')
    for (const f of files) {
      if (!/\.(txt|zip)$/i.test(f.name)) continue
      recall.invoke('import:preview', f.path).then(
        // a strong overlap or the same name means it is probably the same chat; the user can change it
        (preview) => {
          const best = preview.matches.find((m) => m.share >= 0.5 || m.sameName)
          patch(f.path, { preview, target: best ? best.chatId : 'new', self: preview.selfSuggestion ?? undefined })
        },
        (err) => patch(f.path, { error: errorText(err) }),
      )
    }
  }

  const save = async () => {
    setStep('guardando')
    for (const f of readable(items)) {
      try {
        const p = f.preview!
        const report = await recall.invoke('import:commit', f.path, {
          chatId: f.target === 'new' ? undefined : f.target,
          chatName: p.chatName,
          selfName: f.self ?? null,
        })
        patch(f.path, { report })
      } catch (err) {
        patch(f.path, { saveError: errorText(err) })
      }
    }
  }

  const restart = () => {
    setItems([])
    setStep('inicio')
  }

  const start = step === 'inicio'
  const label = start ? undefined : `${step === 'concluido' ? 'Importados' : 'Importando'} ${plural(items.length, 'arquivo', 'arquivos')}`
  return (
    <ScreenFrame
      label={label}
      title="Importar"
      aside={start ? <ExportGuide /> : <StepTrail step={step} items={items} onStep={setStep} onCancel={restart} />}
      stageKey={step}
      stageLabel="Importação"
    >
      {step === 'inicio' && <StartStep onFiles={read} onPick={() => void recall.invoke('import:pick').then((paths) => read(paths.map((path) => ({ path, name: path.split(/[\\/]/).pop()! }))))} />}
      {step === 'detectado' && <DetectedStep items={items} onTarget={(path, target) => patch(path, { target })} onNext={() => setStep('quem-e-voce')} onBack={restart} />}
      {step === 'quem-e-voce' && <WhoStep items={items} onSelf={(path, self) => patch(path, { self })} onNext={() => void save()} onBack={() => setStep('detectado')} />}
      {step === 'guardando' && <SavingStep items={items} onDone={() => setStep('concluido')} />}
      {step === 'concluido' && <DoneStep items={items} onAgain={restart} />}
    </ScreenFrame>
  )
}
