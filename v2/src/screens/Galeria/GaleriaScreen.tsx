import { Orb } from '../../components/Orb/Orb'
import { SignatureFill, type FillKind } from '../../components/Orb/SignatureFill'
import { tone, type Family } from '../../components/Orb/families'
import { PersonOrb } from '../../components/PersonOrb/PersonOrb'
import { Bead } from '../../components/Bead/Bead'
import { data } from '../../fixtures/index.ts'
import './GaleriaScreen.css'

const families: [Family, string][] = [
  ['bordeaux', 'Velvet Bordeaux'],
  ['iris', 'Smoked Iris'],
  ['pine', 'Obsidian Pine'],
  ['clay', 'Venetian Clay'],
  ['fjord', 'Nordic Fjord'],
  ['champagne', 'Champagne Slate'],
  ['amber', 'Amber Dusk'],
  ['matcha', 'Kyoto Matcha'],
  ['noir', 'Silver Noir'],
]
const sizes: [number, Family, FillKind][] = [
  [320, 'champagne', 'person'],
  [200, 'clay', 'memory'],
  [132, 'fjord', 'person'],
  [96, 'bordeaux', 'person'],
  [64, 'pine', 'topic'],
  [44, 'iris', 'person'],
  [28, 'amber', 'person'],
]
// 60 live orbs: every fixture person (with their real family) plus variations, organic sizes
const people = data.people.map((p) => p.id)
const grid = Array.from({ length: 60 }, (_, i) => ({ id: people[i % people.length] + (i >= people.length ? `-${i}` : ''), base: people[i % people.length], size: 40 + ((i * 37) % 56) }))

/** Test bench for the glass material: sizes, families, and 60 live orbs for perf checks. */
export function GaleriaScreen() {
  return (
    <div className="galeria">
      <header className="galeria__head">
        <p className="t-label">Material de vidro</p>
        <h1 className="t-display">Galeria de orbes</h1>
        <p className="t-lead">Tamanhos de 28 a 320 px, o detalhe do vidro de perto, as nove famílias de tom e sessenta orbes ao vivo para medir desempenho.</p>
      </header>

      <section className="galeria__sizes" aria-label="Tamanhos">
        {sizes.map(([s, fam, kind]) => (
          <figure key={s}>
            <Orb size={s} glow={tone(fam, 2)} interactive>
              <SignatureFill seed={`size-${s}`} family={fam} kind={kind} />
            </Orb>
            <figcaption className="t-label">{s} px</figcaption>
          </figure>
        ))}
        <figure>
          <Bead icon="plus" label="Importar conversa" />
          <figcaption className="t-label">Bead</figcaption>
        </figure>
      </section>

      <section className="galeria__detail" aria-label="Detalhe do vidro">
        <figure>
          <Orb size={240} glow={tone('fjord', 2)}>
            <div className="galeria__grid-fill" />
          </Orb>
          <figcaption>
            <strong>Lente</strong> A grade cresce no centro e se comprime na borda.
          </figcaption>
        </figure>
        <figure>
          <PersonOrb personId="p-thiago" size={240} tracking />
          <figcaption>
            <strong>Profundidade</strong> Seda vista pela lente, aro escuro com borda clara, luz reunida do lado oposto ao brilho e cáustica na sombra.
          </figcaption>
        </figure>
        <figure className="galeria__small">
          <span>
            <PersonOrb personId="p-thiago" size={44} />
            <PersonOrb personId="p-thiago" size={28} />
          </span>
          <figcaption>
            <strong>Abaixo de 48 px</strong> Só a faixa principal da seda, sem a dobra, para continuar nítido.
          </figcaption>
        </figure>
      </section>

      <section className="galeria__families" aria-label="Famílias">
        {families.map(([f, name]) => (
          <figure key={f}>
            <Orb size={88} glow={tone(f, 2)} interactive>
              <SignatureFill seed={`fam-${f}`} family={f} />
            </Orb>
            <figcaption className="t-label">{name}</figcaption>
          </figure>
        ))}
      </section>

      <section className="galeria__grid" aria-label="Sessenta orbes">
        {grid.map(({ id, base, size }) => (
          <PersonOrb key={id} personId={base} size={size} interactive />
        ))}
      </section>
    </div>
  )
}
