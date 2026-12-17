import { CapsuleGlyph, HomeCapsule } from './HomeCapsule'

/** The last question you asked; reopens its saved answer in Perguntar. */
export function SuggestedQuestions({ question }: { question: string }) {
  return <HomeCapsule label="Sua última pergunta" main={question} lead={<CapsuleGlyph icon="ask" />} to={`perguntar?p=${encodeURIComponent(question)}`} />
}
