// The engine mode ids and the default, with no imports: the renderer reads these too (src/shared/engineModes.ts).
export const ENGINE_MODES = ['economico', 'nuvem', 'misto', 'local'] as const
export type EngineMode = (typeof ENGINE_MODES)[number]

/** What someone starting out gets: about 6x cheaper than the cloud with comparable reading (docs/motor-openrouter.md). */
export const DEFAULT_MODE: EngineMode = 'economico'
