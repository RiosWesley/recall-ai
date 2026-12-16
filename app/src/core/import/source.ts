// Reads an export file (.txt, or the chat .txt inside a .zip) and guesses the chat name.
import { readFileSync } from 'node:fs'
import { basename, extname } from 'node:path'
import { withZip, readZipEntry } from './zip.ts'

export interface ExportSource {
  fileName: string
  text: string
  /** chat name taken from the file name, e.g. "Conversa do WhatsApp com Família Duarte" -> "Família Duarte" */
  chatName: string
  /** media files that came in the zip; stored later, counted now */
  mediaCount: number
}

const NAME_PREFIX = /^(conversa do whatsapp com|whatsapp chat with|whatsapp chat -|chat do whatsapp com)\s*/i

export function chatNameFromFile(fileName: string): string {
  const stem = basename(fileName, extname(fileName)).replace(/\s*\(\d+\)$/, '').trim()
  return stem.replace(NAME_PREFIX, '').trim() || stem
}

export function readExport(path: string): ExportSource {
  const fileName = basename(path)
  if (extname(path).toLowerCase() !== '.zip') {
    return { fileName, text: readFileSync(path, 'utf8'), chatName: chatNameFromFile(fileName), mediaCount: 0 }
  }
  return withZip(path, (fd, entries) => {
    const txts = entries.filter((e) => e.name.toLowerCase().endsWith('.txt') && !e.name.includes('/'))
    // iPhone zips hold "_chat.txt"; Android zips hold "Conversa do WhatsApp com X.txt"
    const chat = txts.find((e) => /_chat\.txt$|whatsapp/i.test(e.name)) ?? txts[0]
    if (!chat) throw new Error('O arquivo .zip não tem a conversa (.txt) do WhatsApp dentro.')
    const inner = basename(chat.name)
    return {
      fileName,
      text: readZipEntry(fd, chat).toString('utf8'),
      chatName: chatNameFromFile(/^_chat\.txt$/i.test(inner) ? fileName : inner),
      mediaCount: entries.length - 1,
    }
  })
}
