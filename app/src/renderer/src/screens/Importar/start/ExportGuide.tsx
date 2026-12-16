import './ExportGuide.css'

const steps: { title: string; body?: string }[] = [
  { title: 'Abra a conversa no WhatsApp do celular' },
  { title: 'Toque em ⋮ › Mais › Exportar conversa', body: 'No iPhone: toque no nome da conversa' },
  { title: 'Escolha “Sem mídia” ou “Anexar mídia”', body: 'Com mídia vem um .zip; por enquanto só o texto é guardado' },
  { title: 'Mande o arquivo para este computador' },
]

/** Short, honest how-to for getting an export off the phone. */
export function ExportGuide() {
  return (
    <section className="imp-guide" aria-labelledby="imp-guide-title">
      <h2 id="imp-guide-title" className="t-label">
        Como exportar do celular
      </h2>
      <ol className="imp-guide__list">
        {steps.map((s, i) => (
          <li key={s.title}>
            <span className="imp-guide__n" aria-hidden>
              {i + 1}
            </span>
            <span>
              <strong>{s.title}</strong>
              {s.body && <span className="imp-guide__body">{s.body}</span>}
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}
