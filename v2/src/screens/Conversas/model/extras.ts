// Parts of a WhatsApp export that the shared fixture does not model as
// messages. Each one is grounded in fixture data (a message text or an import
// warning) and points at a real message id.

/** Every WhatsApp export starts with this line. */
export const EXPORT_HEADER = 'As mensagens e as ligações são protegidas com a criptografia de ponta a ponta.'

export interface Attachment {
  kind: 'documento'
  name: string
  /** what happened to it on import */
  note: string
}

/** jor-02 says "Contrato segue em anexo"; imp-5 warns the PDF was not read. */
export const attachments: Record<string, Attachment> = {
  'jor-02': { kind: 'documento', name: 'Contrato de locação.pdf', note: 'Não lido na importação' },
}

/** Quoted replies (WhatsApp "Responder"): only where the text plainly answers that earlier message. reply id -> quoted id. */
export const replies: Record<string, string> = {
  'fam-05': 'fam-03',
  'fam-18': 'fam-15',
  'pag-12': 'pag-10',
  'pag-24': 'pag-23',
  'tur-28': 'tur-27',
  'cas-17': 'cas-16',
}

/** System lines shown just before a message. Grounded in what the message itself says. */
export const systemBefore: Record<string, string> = {
  'cas-01': 'Bruna Castilho criou o grupo “Casamento Bruna & Leo”',
  'cas-09': 'Bruna Castilho adicionou Fê Andrade',
  'cor-03': 'Patrícia Gomes adicionou você e Thiago Ramos',
}
