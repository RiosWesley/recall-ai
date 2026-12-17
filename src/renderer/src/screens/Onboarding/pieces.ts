import type { EngineMode, UiLocalPiece, UiLocalStatus } from '../../../../shared/api.ts'
import { ENGINE_MODES } from '../../../../shared/engineModes.ts'

const all = (s: UiLocalStatus): UiLocalPiece[] => [s.runtime, ...s.models]

/** What a mode cannot run without; the media reader and ffmpeg are optional. */
export const requiredPieces = (s: UiLocalStatus, mode: EngineMode) => all(s).filter((p) => !p.optional && p.neededBy.includes(mode))
export const optionalPieces = (s: UiLocalStatus, mode: EngineMode) => all(s).filter((p) => p.optional && p.neededBy.includes(mode))

export const bytesLeft = (pieces: UiLocalPiece[]) => pieces.filter((p) => !p.installed).reduce((n, p) => n + p.size, 0)

/** Bytes each mode still has to download before it runs. */
export const needByMode = (s: UiLocalStatus) => Object.fromEntries(ENGINE_MODES.map((m) => [m, bytesLeft(requiredPieces(s, m))])) as Record<EngineMode, number>
