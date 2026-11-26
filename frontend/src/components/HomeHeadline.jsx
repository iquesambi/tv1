import { useEffect, useRef, useState } from 'react'
import './HomeHeadline.css'

/**
 * Headline da home — "MARKETING PARA A ERA DA experiência."
 *
 * O desenho final dela é uma animação Lottie que ainda não existe, então o
 * texto não é um rascunho: ele é ao mesmo tempo o estado de hoje e o fallback
 * definitivo. Três caminhos:
 *
 *  - sem `src` (o .json ainda não foi subido no Strapi) → só o texto;
 *  - com `src` → o lottie-web entra por import dinâmico, pra lib (~75 KB gzip)
 *    virar um chunk à parte e não pesar no bundle de quem nunca abre a home.
 *    A animação só aparece depois de montada (evento DOMLoaded), então nunca
 *    há um buraco vazio no lugar da headline enquanto o .json baixa;
 *  - `prefers-reduced-motion` ou tela de celular → fica no texto e nem chega a
 *    baixar a lib. É o fallback mais honesto aqui: o texto é exatamente o que
 *    a animação escreve, então ninguém perde conteúdo. No mobile a decisão é
 *    de layout: ali a headline divide a tela com a câmera e o menu, e a
 *    animação (desenhada pra caixa larga do desktop) não tem onde respirar —
 *    a primeira dobra volta a ser a de antes dela. O resto da home mobile
 *    segue igual, com marcas e rodapé rolando abaixo.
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
 * O artboard que vem do After Effects quase nunca é justo: o primeiro arquivo
 * que recebemos é um canvas de 1920x3960 com a arte inteira num retângulo de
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
  if (!Number.isFinite(x0)) return w / h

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

const SEM_MOVIMENTO = '(prefers-reduced-motion: reduce)'
const CELULAR       = '(max-width: 768px)'

const naoAnimar = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' &&
  (window.matchMedia(SEM_MOVIMENTO).matches || window.matchMedia(CELULAR).matches)

// Observa as duas condições em vez de ler uma vez só: a largura muda no meio
// da sessão (girar o aparelho, redimensionar a janela) e a headline tem que
// acompanhar, senão fica animação presa num layout que não é dela.
function useSemAnimacao() {
  const [sem, setSem] = useState(naoAnimar)
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const consultas = [window.matchMedia(SEM_MOVIMENTO), window.matchMedia(CELULAR)]
    const aoMudar = () => setSem(naoAnimar())
    consultas.forEach(c => c.addEventListener('change', aoMudar))
    return () => consultas.forEach(c => c.removeEventListener('change', aoMudar))
  }, [])
  return sem
}

export default function HomeHeadline({ src, titulo = '', destaque = '' }) {
  const boxRef = useRef(null)
  const [animPronta, setAnimPronta] = useState(false)
  // Proporção real da animação depois do reenquadramento — é ela que passa a
  // dar a altura do bloco quando a animação sobe, no lugar do texto
  const [proporcao, setProporcao] = useState(null)

  const semAnimacao = useSemAnimacao()

  useEffect(() => {
    if (!src || semAnimacao) return

    let anim = null
    let cancelado = false
    const aborto = new AbortController()

    // Buscamos o .json aqui em vez de passar `path` pro lottie: o carregador
    // interno dele não cancela o XHR no destroy, e quem sai da home antes do
    // arquivo chegar levava um erro não tratado no console (ele tenta ler
    // responseText de uma requisição que já morreu). Com fetch + AbortController
    // a saída é limpa, e uma falha de rede ou um .json inválido só caem no
    // catch — a headline continua em texto, que é o fallback correto.
    const carregar = async () => {
      const [{ default: lottie }, dados] = await Promise.all([
        import('lottie-web'),
        fetch(src, { signal: aborto.signal }).then(r => {
          if (!r.ok) throw new Error(`${src} → HTTP ${r.status}`)
          return r.json()
        }),
      ])
      if (cancelado || !boxRef.current) return

      anim = lottie.loadAnimation({
        container: boxRef.current,
        renderer: 'svg',
        loop: true,
        autoplay: true,
        animationData: dados,
        rendererSettings: { preserveAspectRatio: 'xMidYMid meet' },
      })
      anim.addEventListener('DOMLoaded', () => {
        if (cancelado) return
        setProporcao(reenquadrar(anim, boxRef.current?.querySelector('svg')))
        anim.goToAndPlay(0, true)
        setAnimPronta(true)
      })
    }

    carregar().catch(() => { if (!cancelado) setAnimPronta(false) })

    return () => {
      cancelado = true
      aborto.abort()
      anim?.destroy()
    }
  }, [src, semAnimacao])

  const label = [titulo, destaque].filter(Boolean).join(' ')
  if (!label && !src) return null

  // Quem já tinha a animação montada e estreitou a janela volta pro texto na
  // hora: o efeito acima destrói a animação, e aqui o estado dela deixa de
  // valer — sem precisar de um segundo setState só pra desfazer.
  const animVisivel = animPronta && !semAnimacao

  return (
    <div className={`home-headline${animVisivel ? ' home-headline--animada' : ''}`}>
      <div
        ref={boxRef}
        className="home-headline__lottie"
        style={animVisivel && proporcao ? { aspectRatio: proporcao } : undefined}
        role="img"
        aria-label={animVisivel ? (label || undefined) : undefined}
        aria-hidden={animVisivel ? undefined : true}
      />
      <h1 className="home-headline__texto">
        {/* `|` marca a quebra de linha, mesma convenção dos labels do menu —
            assim o recorte das linhas é decisão de quem edita no CMS e não
            uma largura chumbada aqui */}
        {titulo.split('|').filter(Boolean).map((linha, i) => (
          <span key={i} className="home-headline__titulo">{linha.trim()}</span>
        ))}
        {destaque && <span className="home-headline__destaque">{destaque}</span>}
      </h1>
    </div>
  )
}
