import { Group, Row, SectionHead } from '../parts/SettingsGroup'
import './SobreSection.css'

const licences = [
  { name: 'Geist', what: 'fonte', licence: 'SIL Open Font License 1.1' },
  { name: 'SQLite e FTS5', what: 'guarda as mensagens e a busca por palavras', licence: 'Domínio público' },
  { name: 'better-sqlite3', what: 'acesso ao SQLite', licence: 'MIT' },
  { name: 'Google Gen AI SDK', what: 'conexão com a API do Gemini', licence: 'Apache 2.0' },
  { name: 'React', what: 'interface', licence: 'MIT' },
  { name: 'Electron', what: 'aplicativo de desktop', licence: 'MIT' },
]

/** #/ajustes/sobre */
export function SobreSection() {
  return (
    <>
      <SectionHead title="Sobre" />
      <Group>
        <Row label="Recall 0.1.0" hint="Versão de desenvolvimento" />
      </Group>
      <Group title="Licenças">
        <ul className="aj-lic">
          {licences.map((l) => (
            <li key={l.name}>
              <span>
                <strong>{l.name}</strong> {l.what}
              </span>
              <span className="aj-lic__l">{l.licence}</span>
            </li>
          ))}
        </ul>
      </Group>
    </>
  )
}
