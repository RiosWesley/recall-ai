interface Props {
  onBack: () => void
  /** leaves the flow for a screen of the app */
  onFinish: (path: string) => void
}

/** The end: import a first conversation (with how to export it) or connect WhatsApp. */
export function StartStep({ onBack, onFinish }: Props) {
  return (
    <div className="ob-step">
      <h2 className="ob-title">Agora, a primeira conversa</h2>
      <p className="ob-lead">Comece por uma conversa exportada. A conexão com o WhatsApp pode vir depois, e as duas se juntam sem repetir mensagens.</p>
      <div className="ob-starts">
        <section className="ob-card ob-start" aria-labelledby="ob-import">
          <h3 id="ob-import" className="ob-card__title">
            Importar uma conversa
          </h3>
          <p>No celular, abra a conversa e toque em ⋮ › Mais › Exportar conversa (no iPhone, toque no nome da conversa). Escolha com ou sem mídia e mande o arquivo para este computador.</p>
          <button type="button" className="btn btn--primary" onClick={() => onFinish('/importar')}>
            Importar uma conversa
          </button>
        </section>
        <section className="ob-card ob-start" aria-labelledby="ob-sync">
          <h3 id="ob-sync" className="ob-card__title">
            Conectar o WhatsApp
          </h3>
          <p>Mantém as conversas escolhidas em dia, só lendo. Usa uma conexão não oficial: a tela seguinte explica o risco antes de conectar.</p>
          <button type="button" className="btn" onClick={() => onFinish('/ajustes/whatsapp')}>
            Ver como conectar
          </button>
        </section>
      </div>
      <div className="ob-foot">
        <button type="button" className="btn" onClick={onBack}>
          Voltar
        </button>
        <button type="button" className="rk-link" onClick={() => onFinish('/inicio')}>
          Agora não, ir para o início
        </button>
      </div>
    </div>
  )
}
