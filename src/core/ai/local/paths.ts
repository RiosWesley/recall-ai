// Where the local engine lives on disk: outside the app and its data folder, so reinstalling
// or wiping the app's data never re-downloads gigabytes. RECALL_LOCAL_DIR overrides it (tests, eval).
import { join } from 'node:path'
import { homedir } from 'node:os'

export function localRoot(): string {
  if (process.env.RECALL_LOCAL_DIR) return process.env.RECALL_LOCAL_DIR
  const base = process.env.LOCALAPPDATA ?? join(homedir(), 'AppData', 'Local')
  return join(base, 'Recall')
}

/** llama.cpp builds, one folder per release and backend */
export const engineDir = () => join(localRoot(), 'engine')
/** GGUF files, by file name */
export const modelsDir = () => join(localRoot(), 'models')
