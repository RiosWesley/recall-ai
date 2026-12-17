// What a model is told when it reads a media file from a WhatsApp conversation. The text it writes is
// stored as a transcription or description of the file (src/core/media), never as typed text.
// Changing a prompt means bumping INDEX_VERSION.media and measuring with eval/media.ts.

const PRIVATE = 'Nunca copie senhas, códigos de verificação, números de cartão ou de documento: escreva [omitido] no lugar.'

export const MEDIA_PROMPTS = {
  audio: `Transcreva este áudio de WhatsApp em português do Brasil, do jeito que foi falado, sem resumir e sem comentar. Valores, datas e horários podem ir em algarismos (R$ 180, dia 12, 15h). Se uma parte não der para entender, escreva [inaudível]. Se não houver fala, escreva só [sem fala]. ${PRIVATE} Escreva só a transcrição.`,
  image: `Esta é uma imagem enviada numa conversa de WhatsApp. Em português do Brasil:
1. Em uma ou duas frases, diga o que a imagem mostra (pessoas, lugar, objeto, documento, print de tela, cartaz), com os detalhes concretos que alguém lembraria depois.
2. Só se houver texto legível: escreva "Texto na imagem:" e copie o texto importante como aparece, sem inventar o que não dá para ler.
${PRIVATE} Não comece com "A imagem mostra"; vá direto ao conteúdo.`,
  video: `Este é um vídeo enviado numa conversa de WhatsApp. Em português do Brasil:
1. Em até três frases, diga o que acontece no vídeo e onde, com os detalhes concretos que alguém lembraria depois.
2. Só se alguém fala: escreva "Fala:" e transcreva o que é dito, sem resumir.
3. Só se houver texto legível na tela: escreva "Texto na tela:" e copie o texto importante.
${PRIVATE}`,
  /** a local model reads a video as a few frames plus the transcription of its sound */
  frames: (n: number) => `Estas ${n} imagens são quadros tirados em ordem de um vídeo enviado numa conversa de WhatsApp. Em português do Brasil, em até três frases, diga o que acontece no vídeo e onde, com os detalhes concretos que alguém lembraria depois. Só se houver texto legível: escreva "Texto na tela:" e copie o texto importante. ${PRIVATE} Não comente o pedido nem diga como buscar o vídeo.`,
} as const

/** The answer a model gives for a recording with nobody speaking. */
export const NO_SPEECH = '[sem fala]'
