import './CloudDisclosure.css'

/** Exactly what leaves the computer with a cloud engine, and when. Updates with the switch. */
export function CloudDisclosure({ provider, enrich }: { provider: string; enrich: boolean }) {
  const sent = [
    {
      when: 'Quando você pergunta algo em Perguntar',
      what: 'A pergunta e as mensagens que a busca local escolheu como fonte, até 12, com nome de quem enviou, conversa e data.',
    },
    ...(enrich
      ? [
          {
            when: 'Quando uma conversa nova é processada',
            what: 'O texto da conversa em trechos de até 10 mensagens, para resumos, fatos e eventos. Uma vez por trecho.',
          },
        ]
      : []),
  ]
  const never = [
    'A busca: o índice por palavras e por significado é feito e consultado aqui',
    'Os arquivos de exportação, inteiros',
    'Números de telefone',
    enrich ? 'Conversas que você não importou' : 'Conversas que não aparecem na resposta',
  ]
  return (
    <section className="aj-disc" aria-labelledby="aj-disc-title">
      <h3 id="aj-disc-title" className="aj-disc__title">
        O que vai para a {provider}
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
      <p className="aj-disc__foot">Vai direto daqui para a {provider}, sem servidor do Recall no meio</p>
    </section>
  )
}
