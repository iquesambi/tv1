'use client'
import { useEffect, useRef, useState } from 'react'
import './HomeHeadline.css'

/**
 * Headline da home — uma SEQUÊNCIA de animações Lottie em loop.
 *
 * `src` aceita um arquivo ou uma lista deles. Com mais de um, a headline toca
 * um de cada vez, do começo ao fim, e volta pro primeiro — cada .json já traz
 * a própria saída animada (os arquivos do After Effects marcam esse ponto com
 * o marker "saida"), então a troca acontece com a tela já vazia e não precisa
 * de crossfade nenhum aqui.
 *
 * O texto não é um rascunho: ele é ao mesmo tempo o estado de hoje e o
 * fallback definitivo. Três caminhos:
 *
 *  - sem `src` → só o texto;
 *  - com `src` → o lottie-web entra por import dinâmico, pra lib (~75 KB gzip)
 *    virar um chunk à parte e não pesar no bundle de quem nunca abre a home.
 *    A animação só aparece depois de montada (evento DOMLoaded), então nunca
 *    há um buraco vazio no lugar da headline enquanto o .json baixa;
 *  - falha de rede, .json inválido ou medida impossível → volta pro texto.
 *
 * NÃO respeita `prefers-reduced-motion`, e isso é decisão de cliente, não
 * descuido: a headline é a assinatura da marca e eles querem ela tocando em
 * qualquer aparelho. O ajuste do sistema existe pra quem passa mal com
 * movimento na tela, e ignorá-lo tem custo real — o que pesa a favor aqui é
 * que esta animação é tipográfica (letras entrando e saindo, sem paralaxe,
 * zoom ou giro, que é o que costuma disparar o enjoo). Se um dia entrar
 * movimento mais agressivo nesta caixa, a decisão merece ser revista.
 *
 * No mobile a headline anima igual: ali ela divide a primeira dobra com a
 * câmera e o menu (ver .home__hero no breakpoint do App.css), numa caixa bem
 * mais estreita — por isso a proporção da fila é medida em runtime e não
 * chumbada, e a caixa acompanha a largura que sobrar.
 *
 * O texto fica SEMPRE no fluxo (só invisível quando a animação sobe) — é ele
 * que define a altura do bloco. Assim a animação, que é posicionada por cima,
 * ocupa exatamente a mesma caixa e o layout não dá salto quando ela carrega.
 */
// Quantos frames são amostrados pra descobrir a área útil da animação. Medir
// um frame só cortaria o que entra depois; 9 amostras cobrem a linha do tempo
// inteira e custam nada (o SVG ainda está invisível enquanto isso).
const AMOSTRAS = 8

/**
 * Reenquadra o SVG na área que a animação realmente ocupa.
 *
 * O artboard que vem do After Effects quase nunca é justo: os arquivos que
 * recebemos são um canvas de 1920x3960 com a arte inteira num retângulo de
 * ~1030x280 no canto superior esquerdo. Com o viewBox cheio, o `meet` encolhe
 * tudo pela altura e a animação literalmente some dentro da caixa da headline.
 *
 * Então: se sobra muito artboard, trocamos o viewBox pela caixa que a animação
 * desenha ao longo do tempo. Quando o arquivo já vem justo (área ocupando a
 * maior parte do canvas nas duas direções), não mexe em nada — o
 * enquadramento é decisão de quem animou, e só corrigimos o acidente.
 */
function reenquadrar(anim, svg) {
  if (!svg || !anim?.animationData) return null
  const { w, h } = anim.animationData
  const total = anim.totalFrames
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity

  const frameAtual = anim.currentFrame
  for (let i = 0; i <= AMOSTRAS; i++) {
    anim.goToAndStop((total * i) / AMOSTRAS, true)
    const b = svg.getBBox()
    if (!b.width || !b.height) continue
    x0 = Math.min(x0, b.x)
    y0 = Math.min(y0, b.y)
    x1 = Math.max(x1, b.x + b.width)
    y1 = Math.max(y1, b.y + b.height)
  }
  anim.goToAndStop(frameAtual, true)
  // Medida impossível: devolve null em vez da razão do artboard. O artboard é
  // 1920x3960 (razão 0,48), então usá-lo como medida da caixa deixaria a
  // headline altíssima com a arte desenhada minúscula num canto — na tela
  // isso não parece um erro, parece que a animação não está tocando. Quem
  // chama trata o null (ver aoMontar).
  if (!Number.isFinite(x0)) return null

  // Sem folga: o viewBox é exatamente a caixa do desenho, então a primeira
  // letra da animação nasce na borda do bloco — que é a régua lateral da
  // página. Qualquer margem aqui empurraria a headline pra dentro e ela
  // sairia do alinhamento com o logo tv1 e com os logos das marcas.
  const largura = x1 - x0
  const altura  = y1 - y0
  if (largura > w * 0.75 && altura > h * 0.75) return w / h

  svg.setAttribute('viewBox', `${x0} ${y0} ${largura} ${altura}`)
  return largura / altura
}

const comoLista = (src) =>
  (Array.isArray(src) ? src : [src]).filter(Boolean)

// `tag`: h1 na home; no rodapé é p, porque a página já tem o h1 dela.
export default function HomeHeadline({ src, titulo = '', destaque = '', tag: Tag = 'h1' }) {
  const boxRef = useRef(null)
  const [animPronta, setAnimPronta] = useState(false)
  // Proporção real da animação depois do reenquadramento — é ela que passa a
  // dar a altura do bloco quando a animação sobe, no lugar do texto
  const [proporcao, setProporcao] = useState(null)

  // A lista é comparada pelo conteúdo, não pela identidade: o `src` pode vir de
  // um array novo a cada render do Menu (ele monta a lista a partir do Strapi) e
  // isso remontaria a animação inteira sem necessidade.
  const fontes = comoLista(src)
  const chaveFontes = fontes.join('|')

  useEffect(() => {
    const arquivos = chaveFontes ? chaveFontes.split('|') : []
    const caixa = boxRef.current
    if (!arquivos.length || !caixa) return

    const anims = []
    let cancelado = false
    const aborto = new AbortController()

    // Buscamos os .json aqui em vez de passar `path` pro lottie: o carregador
    // interno dele não cancela o XHR no destroy, e quem sai da home antes do
    // arquivo chegar levava um erro não tratado no console (ele tenta ler
    // responseText de uma requisição que já morreu). Com fetch + AbortController
    // a saída é limpa, e uma falha de rede ou um .json inválido só caem no
    // catch — a headline continua em texto, que é o fallback correto.
    const carregar = async () => {
      const [{ default: lottie }, ...dados] = await Promise.all([
        import('lottie-web'),
        ...arquivos.map(arquivo => fetch(arquivo, { signal: aborto.signal }).then(r => {
          if (!r.ok) throw new Error(`${arquivo} → HTTP ${r.status}`)
          return r.json()
        })),
      ])
      if (cancelado) return

      // Um quadro por animação, empilhados: todos ficam montados no DOM (é o
      // que permite medir cada um) e só o da vez fica visível e tocando.
      const quadros = arquivos.map(() => {
        const div = document.createElement('div')
        div.className = 'home-headline__quadro'
        caixa.appendChild(div)
        return div
      })

      const ativar = (i) => {
        quadros.forEach((q, j) => q.classList.toggle('home-headline__quadro--ativo', i === j))
        anims.forEach((a, j) => { if (i !== j) a.pause() })
        anims[i].goToAndPlay(0, true)
      }

      const proporcoes = []
      let montadas = 0
      const aoMontar = (i) => {
        if (cancelado) return
        proporcoes[i] = reenquadrar(anims[i], quadros[i].querySelector('svg'))
        // Só mede a caixa e começa a tocar quando TODAS estão montadas: a
        // altura do bloco depende da mais alta da fila, e descobrir isso no
        // meio do loop seria um salto de layout na cara de quem está lendo.
        if (++montadas < arquivos.length) return
        concluir(0)
      }

      // O getBBox() depende de o SVG já ter passado por layout, e nem todo
      // navegador garante isso no mesmo instante em que o lottie avisa
      // DOMLoaded. Quando a medida vem vazia, tenta de novo nos quadros
      // seguintes antes de desistir — é barato e resolve uma corrida que só
      // aparece em alguns aparelhos.
      const concluir = (tentativa) => {
        if (cancelado) return

        if (proporcoes.some(p => p == null) && tentativa < 3) {
          requestAnimationFrame(() => {
            if (cancelado) return
            proporcoes.forEach((p, i) => {
              if (p == null) proporcoes[i] = reenquadrar(anims[i], quadros[i].querySelector('svg'))
            })
            concluir(tentativa + 1)
          })
          return
        }

        const validas = proporcoes.filter(Number.isFinite)
        // Sem a medida de TODAS não dá pra enquadrar a fila. Mostrar assim
        // mesmo deixaria uma caixa alta e vazia no lugar da headline; o texto
        // diz exatamente o que a animação escreve, então ele é o fallback
        // honesto. As animações ficam pausadas pra não gastar quadro à toa.
        if (validas.length < arquivos.length) {
          anims.forEach(a => a?.pause())
          setAnimPronta(false)
          return
        }

        // A caixa fica com a proporção da animação MAIS ALTA (a menor razão
        // largura/altura): assim nenhuma delas é cortada e, principalmente, o
        // bloco não muda de altura no meio do loop — o que empurraria o menu
        // ao lado a cada troca. As mais baixas sobram espaço em cima e embaixo
        // (centralizadas pelo `YMid`), mas todas começam na mesma borda
        // esquerda, que é a régua lateral da página.
        setProporcao(Math.min(...validas))
        ativar(0)
        setAnimPronta(true)
      }

      dados.forEach((animationData, i) => {
        const anim = lottie.loadAnimation({
          container: quadros[i],
          renderer: 'svg',
          loop: false,          // o encadeamento é nosso: ver o 'complete' abaixo
          autoplay: false,
          animationData,
          rendererSettings: { preserveAspectRatio: 'xMinYMid meet' },
        })
        anims[i] = anim
        anim.addEventListener('DOMLoaded', () => aoMontar(i))
        // Com um arquivo só isto é exatamente um loop; com vários, é a
        // passagem pro próximo da fila.
        anim.addEventListener('complete', () => {
          if (!cancelado) ativar((i + 1) % anims.length)
        })
      })
    }

    carregar().catch(() => { if (!cancelado) setAnimPronta(false) })

    return () => {
      cancelado = true
      aborto.abort()
      anims.forEach(a => a?.destroy())
      caixa.textContent = ''
      setAnimPronta(false)
      setProporcao(null)
    }
  }, [chaveFontes])

  // O `|` é marcação de quebra de linha, não conteúdo: sem isto o leitor de
  // tela anunciaria o caractere no meio da frase.
  const label = [titulo.replaceAll('|', ' '), destaque]
    .map(t => t.trim()).filter(Boolean).join(' ')
  if (!label && !fontes.length) return null

  const animVisivel = animPronta

  return (
    <div className={`home-headline${animVisivel ? ' home-headline--animada' : ''}`}>
      <div
        ref={boxRef}
        className="home-headline__lottie"
        style={animVisivel && proporcao
          ? { aspectRatio: proporcao, '--home-headline-razao': `${100 / proporcao}%` }
          : undefined}
        role="img"
        aria-label={animVisivel ? (label || undefined) : undefined}
        aria-hidden={animVisivel ? undefined : true}
      />
      <Tag className="home-headline__texto">
        {/* `|` marca a quebra de linha, mesma convenção dos labels do menu —
            assim o recorte das linhas é decisão de quem edita no CMS e não
            uma largura chumbada aqui */}
        {titulo.split('|').filter(Boolean).map((linha, i) => (
          <span key={i} className="home-headline__titulo">{linha.trim()}</span>
        ))}
        {destaque && <span className="home-headline__destaque">{destaque}</span>}
      </Tag>
    </div>
  )
}
