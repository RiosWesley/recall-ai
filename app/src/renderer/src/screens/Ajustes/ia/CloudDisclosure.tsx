import './CloudDisclosure.css'

/** Exactly what leaves the computer with Gemini, and when. */
export function CloudDisclosure() {
  const sent = [
    {
      when: 'Quando uma conversa é processada',
      what: 'O texto das mensagens, em trechos de até 320 palavras com nome de quem enviou e data, para a busca por significado. Depois, o texto de cada mês da conversa, para resumos, fatos e eventos.',
    },
    {
      when: 'Quando você busca ou pergunta',
      what: 'O texto da busca. Em Perguntar, também as mensagens que a busca escolheu como fonte, com nome de quem enviou, conversa e data.',
    },
  ]
  const never = [
    'O banco de dados com suas conversas: fica neste computador',
    'Arquivos de mídia que vierem no .zip',
    'Contagens e filtros: são feitos aqui, sem IA',
  ]
  return (
    <section className="aj-disc" aria-labelledby="aj-disc-title">
      <h3 id="aj-disc-title" className="aj-disc__title">
        O que vai para o Google
      </h3>
      <div className="aj-disc__cols">
        <div>
          <p className="t-label">Sai deste computador</p>
          <ul className="aj-disc__sent">
            {sent.map((s) => (
              <li key={s.when}>
                <strong>{s.when}</strong>
                {s.what}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="t-label">Nunca sai</p>
          <ul className="aj-disc__never">
            {never.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </div>
      </div>
      <p className="aj-disc__foot">Vai direto daqui para a API do Gemini, sem servidor do Recall no meio. Os pedidos são feitos com armazenamento desligado.</p>
    </section>
  )
}
