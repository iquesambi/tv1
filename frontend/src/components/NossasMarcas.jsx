'use client'
import { useGoTo } from '../transition.jsx'
import { externalUrl, mediaUrl } from '../utils/strapi.js'
import { textoDaMarca } from '../utils/marcas.js'
import { markdownParaHtml, semViuvas } from '../utils/texto.js'
import './NossasMarcas.css'

/**
 * Bloco "Nossas Marcas" — usado na home e no Quem Somos.
 *
 * A lista sai sempre da coleção "Agência / Marca" (a mesma da navegação), na
 * ordem de `posicao`: logo, título e texto de cada marca são editados lá, num
 * lugar só. O que muda de página pra página é só o cabeçalho do bloco, que vem
 * por prop do componente do Strapi de cada página: o título grande e, se a
 * página tiver uma, a chamada ao lado dele.
 */

const TITULO_PADRAO  = 'Nossas marcas'

// Os logos entram com o mesmo cálculo proporcional do menu (ver Menu.jsx), só
// que num corpo maior — assim o "escala_logo" já ajustado no CMS continua
// valendo nos dois lugares, em vez de ter um segundo ajuste pra manter.
//
// Era 56 e os logos saíam com 104px de altura (o mais largo, 336px): grandes
// demais pro peso que o bloco tem na página. Com 40 o maior fica em 240px de
// largura, que é a medida da coluna deles no CSS — os dois números andam
// juntos, mexer num pede conferir o outro.
const ALTURA_BASE = 40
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

// Link da marca: o mesmo `url_externa` / `abrir_nova_aba` do CMS que os logos do
// menu usam (ver AgenciaLogos em Menu.jsx), então a marca leva pro mesmo lugar
// nos dois. Caminho interno ("/cases#tecnologia") navega com a transição do
// site; marca sem link no CMS fica sem clique. O link envolve só o logo no
// HTML, mas a área dele cobre a linha inteira (ver .marcas__link no CSS) — não
// dá pra envolver o texto, que é rich text e pode trazer links próprios.
function LinkDaMarca({ marca, children }) {
  const goTo = useGoTo()
  const url = marca.url_externa?.trim()
  if (!url) return children
  const interno = url.startsWith('/')
  const novaAba = !interno && marca.abrir_nova_aba !== false
  const aoClicar = (e) => {
    // Cmd/Ctrl/Shift + clique continuam abrindo em outra aba ou janela
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    goTo(url)
  }
  return (
    <a
      className="marcas__link"
      href={interno ? url : externalUrl(url)}
      target={novaAba ? '_blank' : undefined}
      rel={novaAba ? 'noreferrer' : undefined}
      onClick={interno ? aoClicar : undefined}
    >
      {children}
    </a>
  )
}

// `clicaveis`: cada marca leva pro link dela no CMS. Só a home liga.
//
// `mostrarLogos`: o Quem Somos tem uma chave no CMS pra tirar os logos do
// bloco. Sem eles cada marca vira título + texto, nas mesmas duas colunas do
// cabeçalho do bloco (ver .marcas--sem-logo no CSS), e uma marca sem logo
// cadastrado deixa de ser motivo pra ficar de fora.
export default function NossasMarcas({ titulo, texto, marcas, mostrarLogos = true, clicaveis = false, className = '' }) {
  const itens = (marcas ?? [])
    .filter(m => !mostrarLogos || m.logo)
    .map(m => {
      // Título e descrição saem do CMS — ver utils/marcas.js
      return { ...m, ...textoDaMarca(m) }
    })
    .filter(m => m.titulo || m.texto)

  const logoDe = (marca) => (
    <img
      className="marcas__logo"
      src={mediaUrl(marca.logo)}
      alt={marca.nome || ''}
      style={tamanhoLogo(marca)}
    />
  )

  // Sem marcas com conteúdo o bloco inteiro some, e quem chama não precisa
  // repetir essa checagem — só decide o `mostrar` do CMS
  if (itens.length === 0) return null

  return (
    <section className={`marcas${mostrarLogos ? '' : ' marcas--sem-logo'} ${className}`}>
      <div className="marcas__topo">
        <h2 className="marcas__titulo">{titulo || TITULO_PADRAO}</h2>
        {/* A chamada só existe se a página mandar uma: o bloco abre com o
            título sozinho, e as marcas logo abaixo falam por si. Antes havia
            um texto padrão chumbado aqui ("Eventos, conteúdo, retail…"), que
            aparecia nas duas páginas porque nenhuma das duas preenche o campo
            no CMS — era ele que estava na tela, não conteúdo editado. O campo
            continua de pé: se alguém escrever a chamada no Strapi, ela volta
            pro lugar de sempre, ao lado do título. */}
        {texto && <p className="marcas__intro">{semViuvas(texto)}</p>}
      </div>

      <div className="marcas__lista">
        {itens.map((marca, i) => (
          <article className="marcas__item" key={marca.id ?? i}>
            {mostrarLogos && (
              <div className="marcas__marca">
                {clicaveis ? <LinkDaMarca marca={marca}>{logoDe(marca)}</LinkDaMarca> : logoDe(marca)}
              </div>
            )}

            <div className="marcas__info">
              {marca.titulo && <h3 className="marcas__item-titulo">{marca.titulo}</h3>}
              {/* O texto é rich text no CMS (Markdown): é div, e não <p>, porque
                  a conversão já devolve os parágrafos dela — <p> dentro de <p>
                  é inválido e o navegador fecharia o de fora na marra. */}
              {marca.texto && (
                <div
                  className="marcas__item-texto"
                  dangerouslySetInnerHTML={{ __html: markdownParaHtml(marca.texto) }}
                />
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
