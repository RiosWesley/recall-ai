import type { UiMedia } from '../../../../../shared/api.ts'
import { readingLabel } from '../../../lib/mediaText'
import './MediaBlock.css'

interface Props {
  media: UiMedia
}

const NAME = { audio: 'Áudio', image: 'Foto', video: 'Vídeo' } as const
const megabytes = (n: number) => `${Math.max(1, Math.round(n / 1024 / 1024))} MB`

/** What is in place of the reading while there is none. */
function status(media: UiMedia): string {
  if (media.status === 'grande') return `${NAME[media.type]} de ${megabytes(media.size)}, grande demais para guardar`
  if (media.status === 'falhou') return media.type === 'audio' ? 'Não deu para transcrever este áudio' : `Não deu para descrever ${media.type === 'video' ? 'este vídeo' : 'esta foto'}`
  return media.type === 'audio' ? 'Transcrição na fila' : 'Descrição na fila'
}

/** A media message in the reader: the file itself (thumbnail or player) and what was read from it. */
export function MediaBlock({ media }: Props) {
  return (
    <div className="media">
      {media.url && media.type === 'image' && <img className="media__thumb" src={media.url} alt={media.reading ? media.reading.text.split('\n')[0] : 'Foto enviada na conversa'} loading="lazy" decoding="async" />}
      {media.url && media.type === 'audio' && <audio className="media__audio" src={media.url} controls preload="none" />}
      {media.url && media.type === 'video' && <video className="media__video" src={media.url} controls preload="metadata" />}
      {media.reading ? (
        <figure className="media__reading">
          <figcaption className="media__label">{readingLabel(media)}</figcaption>
          <p className="media__text">{media.reading.text}</p>
        </figure>
      ) : (
        <p className="media__status">{status(media)}</p>
      )}
      {media.caption && <p className="media__caption">{media.caption}</p>}
    </div>
  )
}
