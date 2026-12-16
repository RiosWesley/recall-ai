import { Group, Row, SectionHead } from '../parts/SettingsGroup'
import './SobreSection.css'

const licences = [
  { name: 'Geist', what: 'fonte', licence: 'SIL Open Font License 1.1' },
  { name: 'llama.cpp', what: 'roda os modelos de linguagem', licence: 'MIT' },
  { name: 'SQLite e FTS5', what: 'guarda as mensagens e a busca por palavras', licence: 'Domínio público' },
  { name: 'Qwen2.5 7B Instruct', what: 'modelo de linguagem', licence: 'Apache 2.0' },
  { name: 'multilingual-e5-small', what: 'modelo da busca por significado', licence: 'MIT' },
  { name: 'React', what: 'interface', licence: 'MIT' },
  { name: 'Electron', what: 'aplicativo de desktop', licence: 'MIT' },
]

/** #/ajustes/sobre */
export function SobreSection() {
  return (
    <>
      <SectionHead title="Sobre" />
      <Group>
        <Row label="Recall 2.0.0" hint="Atualizado em 9 dez. 2026">
          <button type="button" className="btn">
            Procurar atualização
          </button>
        </Row>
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
