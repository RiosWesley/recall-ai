import { contextBridge, ipcRenderer, webUtils } from 'electron'
import { PUSH_EVENTS, type Bridge } from '../shared/ipc.ts'

const bridge: Bridge = {
  invoke: (channel, ...args) => ipcRenderer.invoke(channel, ...args),
  on(event, cb) {
    if (!PUSH_EVENTS.includes(event)) throw new Error(`unknown event ${event}`)
    const listener = (_: unknown, payload: Parameters<typeof cb>[0]) => cb(payload)
    ipcRenderer.on(event, listener)
    return () => void ipcRenderer.removeListener(event, listener)
  },
  pathForFile: (file) => webUtils.getPathForFile(file),
}

contextBridge.exposeInMainWorld('recall', bridge)
