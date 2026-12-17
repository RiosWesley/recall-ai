import type { UiImportRun } from '../../../../shared/api.ts'
import { formatRelative } from '../../lib/format'
import { CapsuleGlyph, HomeCapsule } from './HomeCapsule'
import { capital } from './model'

/** The last chat that came in; opens it. Indexing progress lives in the title bar. */
export function RecentImport({ run }: { run: UiImportRun }) {
  // imported_at is stored as UTC without a zone
  const when = capital(formatRelative(`${run.importedAt}Z`))
  return <HomeCapsule label="Última importação" note={when} main={run.chatName} lead={<CapsuleGlyph icon="chats" />} to={`conversas/${run.chatId}`} />
}
