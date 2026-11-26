import { mediaUrl } from '../utils/strapi.js'
import { textoDaMarca } from '../utils/marcas.js'
import { semViuvas } from '../utils/texto.js'
import './NossasMarcas.css'

/**
 * Bloco "Nossas Marcas" — usado na home e no Quem Somos.
 *
 * A lista sai sempre da coleção "Agência / Marca" (a mesma da navegação), na
 * ordem de `posicao`: logo, título e texto de cada marca são editados lá, num
 * lugar só. O que muda de página pra página é só o cabeçalho do bloco (título
 * grande + chamada), que vem por prop do componente do Strapi de cada página.
 */

const TITULO_PADRAO  = 'Nossas marcas'
const CHAMADA_PADRAO =
  'Eventos, conteúdo, retail, incentivo, trade, tecnologia. Acompanhamos o consumidor em toda a sua jornada.'

// Os logos entram com o mesmo cálculo proporcional do menu (ver Menu.jsx), só
// que num corpo maior — assim o "escala_logo" já ajustado no CMS continua
// valendo nos dois lugares, em vez de ter um segundo ajuste pra manter.
const ALTURA_BASE = 56
const tamanhoLogo = (agencia) => {
  const escala = Math.max(0.3, Math.min(3, agencia.escala_logo || 1))
  const fator  = (ALTURA_BASE / 20) * escala
  const altura  = (agencia.logo?.height || 17)
  const largura = (agencia.logo?.width  || 60)
  // Largura + proporção em vez de largura + altura: assim, quando a coluna é
  // mais estreita que o logo (mobile), o "max-width" encolhe os dois juntos
  // em vez de achatar a imagem.
  return {
    width: Math.round(largura * fator),
    aspectRatio: `${largura} / ${altura}`,
  }
}

export default function NossasMarcas({ titulo, texto, marcas, className = '' }) {
  const itens = (marcas ?? [])
    .filter(m => m.logo)
    .map(m => {
      // Título e descrição saem do CMS, com os textos da arte como padrão
      // enquanto os campos estão vazios — ver utils/marcas.js
      return { ...m, ...textoDaMarca(m) }
    })
    .filter(m => m.titulo || m.texto)

  // Sem marcas com conteúdo o bloco inteiro some, e quem chama não precisa
  // repetir essa checagem — só decide o `mostrar` do CMS
  if (itens.length === 0) return null

  return (
    <section className={`marcas ${className}`}>
      <div className="marcas__topo">
        <h2 className="marcas__titulo">{titulo || TITULO_PADRAO}</h2>
        <p className="marcas__intro">{semViuvas(texto || CHAMADA_PADRAO)}</p>
      </div>

      <div className="marcas__lista">
        {itens.map((marca, i) => (
          <article className="marcas__item" key={marca.id ?? i}>
            <div className="marcas__marca">
              <img
                className="marcas__logo"
                src={mediaUrl(marca.logo)}
                alt={marca.nome || ''}
                style={tamanhoLogo(marca)}
              />
            </div>

            <div className="marcas__info">
              {marca.titulo && <h3 className="marcas__item-titulo">{marca.titulo}</h3>}
              {marca.texto && <p className="marcas__item-texto">{semViuvas(marca.texto)}</p>}
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
