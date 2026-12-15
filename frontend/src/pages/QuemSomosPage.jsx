import { useEffect, useRef, useState } from 'react'
import axios from 'axios'
import Menu, { fetchMenuData } from '../components/Menu.jsx'
import { useGoTo } from '../transition.jsx'
import PageHeader from '../components/PageHeader.jsx'
import NossasMarcas from '../components/NossasMarcas.jsx'
import { semViuvas } from '../utils/texto.js'
import './QuemSomosPage.css'

const STRAPI = 'https://tv1-53ev.onrender.com'
const api = (path) => axios.get(`${STRAPI}/api/${path}`).then(r => r.data.data).catch(() => null)
const mediaUrl = (obj) => !obj?.url ? null : obj.url.startsWith("http") ? obj.url : `${STRAPI}${obj.url}`

// A foto pede `populate=*` (todas as mídias do componente) em vez de nomear
// cada campo: assim a busca vale antes e depois do backend ganhar o campo
// "imagens" — um campo nomeado que o Strapi ainda não conhece devolve 400 e
// derruba a página inteira.
const QS_BLOCOS =
  'quem-somos?populate[abertura]=true&populate[foto][populate]=*' +
  '&populate[da_era]=true&populate[content_driven]=true'

// O cabeçalho do bloco das marcas (título + chamada) só existe no Strapi
// depois que o backend subir com o componente novo. Até lá a API devolve 400
// ("Invalid key marcas") e derrubaria a página inteira, então a busca tenta
// com o bloco e, se falhar, repete sem ele — a página segue inteira, com os
// textos padrão.

// A lista de marcas, os textos padrão e o layout do bloco vivem no
// NossasMarcas — o mesmo componente que a home usa. Aqui ficam só o título e
// a chamada deste bloco, que são editados no Strapi de cada página.

/* ── FOTO SORTEADA ───────────────────────────────────────────────────────────
   O bloco da foto aceita várias imagens no CMS: a "Imagem" de sempre e a
   lista "Imagens". A cada visita uma delas é sorteada — e nunca a mesma da
   visita anterior, senão quem volta à página teria boa chance de achar que
   nada mudou. A última mostrada fica no localStorage, pelo id da mídia. */
const CHAVE_FOTO_ANTERIOR = 'tv1:qs-foto-anterior'

function fotosDoBloco(foto) {
  const lista = [foto?.imagem, ...(Array.isArray(foto?.imagens) ? foto.imagens : [])]
  const vistas = new Set()
  return lista.filter(f => {
    if (!f?.url || vistas.has(f.url)) return false
    vistas.add(f.url)
    return true
  })
}

function sortearFoto(fotos) {
  if (fotos.length <= 1) return fotos[0] ?? null
  let anterior = null
  try { anterior = localStorage.getItem(CHAVE_FOTO_ANTERIOR) } catch { /* modo privado */ }
  const candidatas = fotos.filter(f => String(f.id ?? f.url) !== anterior)
  const escolhida = candidatas[Math.floor(Math.random() * candidatas.length)]
  try { localStorage.setItem(CHAVE_FOTO_ANTERIOR, String(escolhida.id ?? escolhida.url)) } catch { /* modo privado */ }
  return escolhida
}

const cleanStr = (s) => (s || '').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, '').replace(/[­​‌‍﻿ ]/g, ' ').replace(/ +/g, ' ').trim()

/* Nenhuma linha pode terminar em palavra curta ("...começou a" / "...de
   tecnologia e") nem deixar a última palavra sozinha. O semViuvas resolve as
   duas coisas com espaço inquebrável, e é o mesmo que o bloco de marcas e a
   timeline já usam — esta página era a única que não passava por ele, e por
   isso a coluna de texto saía cheia de palavra pendurada no fim da linha.

   Roda LINHA A LINHA, e antes da conversão: ele junta as palavras com espaço
   comum, então no texto inteiro apagaria as quebras que a cliente escreveu no
   CMS; e depois da conversão veria as tags como palavras. */
const semViuvasPorLinha = (texto) =>
  String(texto)
    .split('\n')
    .map(linha => (linha.trim() ? semViuvas(linha) : linha))
    .join('\n')

/* ── BYPASS TEMPORÁRIO DO CMS ──────────────────────────────────────────────
   Na arte da primeira dobra, o trecho em serifada itálica é "Da era da
   comunicação" (e não "experiência.", como está salvo hoje) e a assinatura
   abre com "Content driven," em itálico. Quem decide isso é o conteúdo: o
   itálico sai dos `_` que se escrevem no Strapi, e o painel ainda não foi
   ajustado — não há token de escrita aqui pra fazer isso pela API.

   Então a marcação da arte entra por aqui, provisoriamente. A chave é o texto
   EXATO que está salvo hoje: no instante em que alguém mexer nesses campos no
   CMS — nem que seja pra pôr os `_` na mão — a chave deixa de bater e o valor
   do painel passa direto. O bypass se desfaz sozinho, não há nada pra lembrar
   de remover depois; e enquanto ele existe, o CMS continua sendo a origem de
   qualquer OUTRO texto que entre nesses campos.

   Além dos `_`, este bypass carrega duas coisas de caixa e pontuação que são
   da arte e não do campo: a vírgula de "Content Driven," (o lockup da marca
   usa vírgula, o campo guarda ponto) e as maiúsculas iniciais dos trechos em
   itálico. A caixa só importa no itálico — o resto do par é caixa alta por
   CSS, então o que está escrito no campo tanto faz ali. */
const MARCACAO_DA_ARTE = new Map([
  ['Da era da comunicação à era da _experiência._', '_Da Era da Comunicação_ à era da experiência.'],
  ['Content driven.\nTech inspired.',               '_Content Driven,_\nTech inspired.'],
])

// Compara sem depender de espaço solto no fim da linha, que o editor gera à
// toa — mas COM os marcadores, que são justamente o que o bypass observa.
const chaveDoCms = (valor) =>
  String(valor ?? '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map(linha => linha.trim().replace(/ +/g, ' '))
    .join('\n')
    .trim()

const comMarcacaoDaArte = (valor) =>
  MARCACAO_DA_ARTE.get(chaveDoCms(valor)) ?? valor

// Suporta Markdown (Strapi richtext), HTML string, e blocks JSON (Strapi v5)
function renderRichText(value) {
  if (!value) return ''

  // blocks JSON array (Strapi v5 blocks type)
  if (Array.isArray(value)) {
    return value.map(block => {
      if (block.type === 'paragraph') {
        const inner = (block.children || []).map(child => {
          if (child.type === 'linebreak') return '<br>'
          const text = semViuvasPorLinha(cleanStr(child.text || '')).replace(/\n/g, '<br>')
          if (child.bold && child.italic) return `<strong><em>${text}</em></strong>`
          if (child.bold)   return `<strong>${text}</strong>`
          if (child.italic) return `<em>${text}</em>`
          return text
        }).join('')
        return `<p>${inner}</p>`
      }
      if (block.type === 'heading') {
        const lvl = block.level || 2
        const inner = (block.children || []).map(c => c.text || '').join('')
        return `<h${lvl}>${inner}</h${lvl}>`
      }
      return ''
    }).join('')
  }

  // string: pode ser Markdown ou HTML
  if (typeof value === 'string') {
    // Se já tem tags HTML, usa directamente
    if (/<[a-z][\s\S]*>/i.test(value)) return value
    // Caso contrário, converte Markdown básico
    return cleanStr(value)
      // A linha em branco que separa parágrafos quase nunca vem limpa do
      // editor: o campo da abertura, por exemplo, está salvo com "\n \n" —
      // uma linha com um espaço no meio. Com /\n\n+/ esse caso não casava, os
      // dois primeiros parágrafos viravam UM só com dois <br> no meio, e o
      // vão entre eles saía menor que o vão pro terceiro.
      .split(/\n[ \t]*\n+/)
      .map(para => {
        const html = semViuvasPorLinha(para)
          .replace(/\n/g, '<br>')
          // O editor do Strapi usa _ pra itálico, não só *
          .replace(/(\*{3}|_{3})(.+?)\1/g, '<strong><em>$2</em></strong>')
          .replace(/(\*{2}|_{2})(.+?)\1/g, '<strong>$2</strong>')
          .replace(/(\*|_)(.+?)\1/g, '<em>$2</em>')
        return `<p>${html}</p>`
      })
      .join('')
  }

  return ''
}

// Títulos de fonte mista: em vez de um campo por fonte, o CMS tem um rich
// text só e quem escreve marca o trecho que deve sair na serifada itálica.
// Negrito e itálico caem no mesmo tratamento de propósito — o título só
// tem duas fontes, então qualquer marcação leva à mesma, e não tem como
// errar o botão no editor.
function renderTitulo(valor, classeItalico) {
  if (!valor) return ''
  // Os espaços das bordas ficam FORA do <em>: o editor do Strapi costuma
  // incluí-los na seleção, e dentro eles sairiam no corpo da serifada
  // (que é maior), deixando o vão entre as duas partes errado.
  const italico = (trecho) => {
    const [, antes, miolo, depois] = trecho.match(/^(\s*)([\s\S]*?)(\s*)$/)
    return miolo ? `${antes}<em class="${classeItalico}">${miolo}</em>${depois}` : trecho
  }
  return cleanStr(String(valor))
    // O editor do Strapi usa _ pra itálico e ** pra negrito. A
    // retrorreferência garante que o marcador de fechamento é igual ao de
    // abertura, em vez de casar "*texto**".
    .replace(/(\*{1,3}|_{1,3})([\s\S]+?)\1/g, (_, __, trecho) => italico(trecho))
    // Se vier HTML pronto em vez de markdown
    .replace(/<(strong|em|b|i)>([\s\S]*?)<\/\1>/gi, (_, __, trecho) => italico(trecho))
    // Enter no CMS é quebra de linha de verdade. Sem isto o \n vira espaço na
    // renderização e a assinatura ("Content driven. / Tech inspired.") sai
    // numa linha só, que não é como ela foi desenhada.
    .replace(/\s*\n\s*/g, '<br>')
}

// Bloco das marcas desligado por enquanto. É aqui, e não na chave "mostrar" do
// CMS, porque o CMS é o mesmo do site no ar. Pra voltar, troque pra true.
const BLOCO_MARCAS_LIGADO = false

export default function QuemSomosPage() {
  const [data, setData]   = useState(undefined)
  const [logo, setLogo]   = useState(undefined)
  const [marcas, setMarcas] = useState([])
  // Sorteada uma vez, quando os dados chegam — não a cada render.
  const [imagem, setImagem] = useState(null)
  const goTo = useGoTo()
  const introRef          = useRef(null)

  useEffect(() => {
    document.body.classList.remove('scroll-locked')
    api('logo-site?populate=logo').then(r => setLogo(r ?? null))
    api(QS_BLOCOS + '&populate[marcas]=true')
      .then(r => r ?? api(QS_BLOCOS))
      .then(r => {
        setImagem(sortearFoto(fotosDoBloco(r?.foto)))
        setData(r ?? null)
      })
    // Mesma chamada que o Menu já faz (e cacheia), então o bloco das marcas
    // não custa nenhuma requisição a mais.
    fetchMenuData().then(d => setMarcas(d?.agencias ?? []))
  }, [])

  const pronto = data !== undefined && logo !== undefined

  // A dobra tem altura fixa (100vh) e a coluna da direita cresce conforme o
  // conteúdo do CMS: com os dois títulos preenchidos ela passa da dobra e
  // vaza por baixo, em telas mais baixas. Aqui mede de verdade e encolhe as
  // fontes só o necessário — um valor fixo não daria conta, já que depende
  // do tamanho do texto e da altura da janela.
  useEffect(() => {
    if (!pronto) return
    const secao = introRef.current
    const dobra = secao?.parentElement
    if (!secao || !dobra) return
    const cabecalho = dobra.querySelector('.page-header')
    const empilhado = window.matchMedia('(max-width: 1099px)')

    // A composição tem a altura do conteúdo e mede, na arte, ~73% do espaço
    // abaixo do cabeçalho — o resto é respiro em cima e embaixo. Se numa
    // janela baixa ela passar de 80% desse espaço, encolhe a grade INTEIRA
    // (o --qs-escala multiplica a unidade --qs-t, então título, texto,
    // colunas e margem encolhem juntos, na mesma proporção). A escala fica na
    // dobra, e não na seção, porque o cabeçalho usa a mesma margem pro logo.
    const ajustar = () => {
      dobra.style.setProperty('--qs-escala', '1')
      // Empilhado a página rola: não há dobra pra caber.
      if (empilhado.matches) return

      const disponivel = dobra.clientHeight - (cabecalho?.offsetHeight ?? 0)
      const alvo = disponivel * 0.8
      const precisa = () => secao.offsetHeight
      if (alvo <= 0 || precisa() <= alvo) return

      // Busca binária pela maior escala que ainda cabe. Uma conta direta
      // (alvo / necessário) erra pra baixo: encolher a fonte reflui o texto
      // em menos linhas, e a altura cai mais que proporcional.
      let cabe = 0.4
      let naoCabe = 1
      for (let i = 0; i < 7; i++) {
        const meio = (cabe + naoCabe) / 2
        dobra.style.setProperty('--qs-escala', String(meio))
        if (precisa() <= alvo) cabe = meio
        else naoCabe = meio
      }
      dobra.style.setProperty('--qs-escala', String(cabe))
    }

    ajustar()
    // Observa a DOBRA (altura fixa), não a seção: a seção muda de altura com
    // a escala, e observá-la entraria em laço.
    const ro = new ResizeObserver(ajustar)
    ro.observe(dobra)
    empilhado.addEventListener('change', ajustar)
    return () => {
      ro.disconnect()
      empilhado.removeEventListener('change', ajustar)
    }
  }, [pronto, data])

  if (!pronto) return (
    <div className="qs-page" style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div className="qs-spinner" />
    </div>
  )

  // Um componente por bloco da página (ver o schema do quem-somos).
  const abertura      = data?.abertura       ?? {}
  const foto          = data?.foto           ?? {}
  const daEra         = data?.da_era         ?? {}
  const contentDriven = data?.content_driven ?? {}
  const blocoMarcas   = data?.marcas         ?? {}

  const tituloAcima  = abertura.titulo_acima
  const textoIntro   = abertura.texto
  const tituloAbaixo = abertura.titulo_abaixo
  const tituloEra    = daEra.titulo
  const textoEra     = daEra.texto
  const tagline      = contentDriven.tagline

  // Liga/desliga de cada bloco. Vazio conta como ligado.
  const mostrarIntro         = abertura.mostrar      !== false
  const mostrarImagem        = foto.mostrar          !== false && !!imagem
  const mostrarEra           = daEra.mostrar         !== false
  const mostrarContentDriven = contentDriven.mostrar !== false
  // O NossasMarcas já some sozinho quando não há marca com conteúdo
  const mostrarMarcas        = BLOCO_MARCAS_LIGADO && blocoMarcas.mostrar !== false
  const mostrarLogosMarcas   = blocoMarcas.mostrar_logos !== false

  return (
    <div className="qs-page">

      {/* ── Bloco 1: intro (o header fica sempre, é a navegação) ── */}
      <div className={`qs-dobra${mostrarIntro ? '' : ' qs-dobra--so-header'}`}>
        <PageHeader
          logoUrl={mediaUrl(logo?.logo)}
          onLogoClick={() => goTo('/')}
          mobileMenuLogo={logo?.logo}
        />

        {mostrarIntro && (
          <section className="qs-intro" ref={introRef}>
            {/* As três peças são filhas diretas da grade (ver .qs-intro no
                CSS): o título no alto da coluna esquerda, a assinatura no pé
                dela, e o texto atravessando a coluna direita de ponta a ponta.
                É a grade que amarra as alturas — o texto começa na caixa alta
                do título e termina na primeira linha da assinatura. */}

            {/* O título grande vem do campo "titulo_acima": ele já guarda o
                texto que ocupa essa posição na arte. O campo "titulo" deixou
                de ser usado nesta página. */}
            <h1
              className="qs-intro__titulo"
              dangerouslySetInnerHTML={{
                __html: renderTitulo(comMarcacaoDaArte(tituloAcima), 'qs-intro__titulo-italico'),
              }}
            />

            <div className="qs-intro__coluna">
              <div
                className="qs-intro__texto"
                dangerouslySetInnerHTML={{ __html: renderRichText(textoIntro) }}
              />
            </div>

            {tituloAbaixo && (
              <div
                className="qs-intro__assinatura"
                dangerouslySetInnerHTML={{
                  __html: renderTitulo(comMarcacaoDaArte(tituloAbaixo), 'qs-intro__assinatura-italico'),
                }}
              />
            )}
          </section>
        )}
      </div>

      {/* ── Bloco 2: foto de largura total ── */}
      {mostrarImagem && (
        <div className="qs-imagem">
          <img src={mediaUrl(imagem)} alt="" />
        </div>
      )}

      {/* ── Blocos 3 e 4: "da era" (70%) + faixa preta (30%). Sozinho,
             qualquer um dos dois ocupa a dobra inteira (ver CSS). ── */}
      {(mostrarEra || mostrarContentDriven) && (
        <div className="qs-terceira-dobra">

          {mostrarEra && (
            <section className="qs-era">
              <div
                className="qs-era__titulo"
                dangerouslySetInnerHTML={{
                  __html: renderTitulo(tituloEra, 'qs-era__titulo-italico'),
                }}
              />
              <div
                className="qs-era__texto"
                dangerouslySetInnerHTML={{ __html: renderRichText(textoEra) }}
              />
            </section>
          )}

          {mostrarContentDriven && (
            <section className="qs-footer-dark">
              {logo?.logo && (
                <img
                  src={mediaUrl(logo.logo)}
                  alt="TV1"
                  className="qs-footer-dark__logo"
                />
              )}
              <p className="qs-footer-dark__tagline">
                {tagline}
              </p>
            </section>
          )}

        </div>
      )}

      {/* ── Bloco 5: nossas marcas ── */}
      {mostrarMarcas && (
        <NossasMarcas
          titulo={blocoMarcas.titulo}
          texto={blocoMarcas.texto}
          marcas={marcas}
          mostrarLogos={mostrarLogosMarcas}
        />
      )}

      <Menu isHome footerHome />

    </div>
  )
}
