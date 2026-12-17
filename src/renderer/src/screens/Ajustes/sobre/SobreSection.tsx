import { SectionHero } from '../parts/SettingsGroup'
import { LocalData } from './LocalData'
import { ReopenOnboarding } from './ReopenOnboarding'
import './SobreSection.css'

const licences = [
  { name: 'Geist', what: 'fonte', licence: 'SIL Open Font License 1.1' },
  { name: 'SQLite e FTS5', what: 'guarda as mensagens e a busca por palavras', licence: 'Domínio público' },
  { name: 'better-sqlite3', what: 'acesso ao SQLite', licence: 'MIT' },
  { name: 'Google Gen AI SDK', what: 'conexão com a API do Gemini', licence: 'Apache 2.0' },
  { name: 'Baileys', what: 'conexão com o WhatsApp Web (não oficial)', licence: 'MIT' },
  { name: 'uqr', what: 'desenha o código para conectar', licence: 'MIT' },
  { name: 'React', what: 'interface', licence: 'MIT' },
  { name: 'Electron', what: 'aplicativo de desktop', licence: 'MIT' },
]

/** #/ajustes/sobre */
export function SobreSection() {
  return (
    <>
      <SectionHero id="sobre" title="Recall 0.1.0">
        <p className="aj-hero__body">Versão de desenvolvimento. Suas conversas do WhatsApp viram uma memória que dá para buscar, e ficam neste computador.</p>
        <ReopenOnboarding />
      </SectionHero>
      <div className="aj-cards aj-about">
        <LocalData />
        <section className="aj-card" aria-labelledby="aj-lic-title">
          <h3 id="aj-lic-title" className="aj-card__title">
            Licenças
          </h3>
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
        </section>
      </div>
    </>
  )
}
