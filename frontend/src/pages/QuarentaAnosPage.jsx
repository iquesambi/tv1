import { useEffect, useRef, useState } from 'react'
import { motion, useScroll, useTransform } from 'framer-motion'
import axios from 'axios'
import { marked } from 'marked'
import Menu from '../components/Menu.jsx'
import CasesTimeline from '../components/CasesTimeline.jsx'
import './QuarentaAnosPage.css'

const STRAPI = 'https://tv1-53ev.onrender.com'
const QA_PATH = 'quarenta-anos?populate[imagem]=true&populate[video_capa]=true&populate[fotos]=true'
const api = (path) => axios.get(`${STRAPI}/api/${path}`).then(r => r.data.data).catch(() => null)
const mediaUrl = (obj) => !obj?.url ? null : obj.url.startsWith("http") ? obj.url : `${STRAPI}${obj.url}`

const PALAVRAS_CURTAS = [
  'o','a','os','as','um','uma','uns','umas',
  'e','é','ou','mas','nem',
  'de','da','do','das','dos','d\'',
  'em','na','no','nas','nos',
  'ao','à','aos','às',
  'por','pro','pra','pros','pras',
  'que','se','já','só',
  'com','sem','sob','até',
]

function semViuvas(html) {
  if (!html) return html
  const regex = new RegExp(
    `\\b(${PALAVRAS_CURTAS.join('|')})\\s+`,
    'gi'
  )
  return html.replace(regex, (_, palavra) => `${palavra}&nbsp;`)
}

// Campo "descricao" agora é rich text (Markdown) no CMS — breaks:true faz
// quebra de linha simples virar <br> dentro do parágrafo (igual o texto já
// salvo, que usa \n solto pra isso), e linha em branco separa parágrafos.
marked.setOptions({ breaks: true })

// O editor de rich text do Strapi, ao marcar negrito/itálico de uma seleção
// que inclui o espaço da borda, gera markdown tipo "** texto **" — e o
// Markdown exige o marcador colado na palavra, senão mostra os asteriscos
// literalmente. As duas regras abaixo colam o marcador na palavra.
//
// Elas são específicas de propósito. A versão óbvia ("todo espaço depois de um
// marcador vai pra antes dele, e vice-versa") estraga markdown bem escrito: em
// "com **negrito**", o espaço antes do ** de abertura seria movido pra depois
// e o negrito virava asterisco na tela. Por isso cada regra exige saber de que
// lado o marcador está: abertura é a que vem depois de espaço (ou do começo) e
// tem texto à frente; fechamento é a que vem antes de espaço, fim de linha ou
// pontuação. (Mesma regra de utils/texto.js — se mudar uma, mude a outra.)
function corrigirEspacoEmphasis(texto) {
  return texto
    // "… ** texto" → "… **texto"
    .replace(/(^|\s)(\*{1,2}|_{1,2})\s+(?=\S)/g, '$1$2')
    // "texto ** …" → "texto** …"
    .replace(/\s+(\*{1,2}|_{1,2})(?=\s|$|[.,;:!?)])/g, '$1')
}

function textoParaHtml(texto) {
  if (!texto) return ''
  return marked.parse(corrigirEspacoEmphasis(texto))
}

// As quebras de linha soltas do CMS foram feitas pra largura do desktop —
// no mobile elas deixam as linhas curtas, sem acompanhar a margem das fotos.
// Aqui elas viram espaço (o texto quebra sozinho na largura do bloco), mas
// linha em branco continua separando parágrafos.
function semQuebrasManuais(texto) {
  if (!texto) return texto
  return texto
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map(paragrafo => paragrafo.replace(/\s*\n\s*/g, ' ').trim())
    .join('\n\n')
}

// O campo video_url do CMS recebe tanto link do YouTube quanto arquivo de
// vídeo direto. O <video> do HTML só toca arquivo, então um link do YouTube
// precisa virar embed — sem isso o hero fica vazio ao dar play.
function idDoYoutube(url) {
  if (!url) return null
  const m = String(url).match(
    /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/
  )
  return m ? m[1] : null
}

// Carrega a API do YouTube uma única vez por página. É ela que permite
// ligar o som depois, sem recarregar o vídeo (trocar a URL do iframe
// reiniciaria a reprodução do zero).
function carregarApiYoutube() {
  if (window.YT?.Player) return Promise.resolve()
  if (!window.__promiseApiYoutube) {
    window.__promiseApiYoutube = new Promise(resolve => {
      const anterior = window.onYouTubeIframeAPIReady
      window.onYouTubeIframeAPIReady = () => { anterior?.(); resolve() }
      const script = document.createElement('script')
      script.src = 'https://www.youtube.com/iframe_api'
      document.head.appendChild(script)
    })
  }
  return window.__promiseApiYoutube
}

// Pré-busca usada pela transição da câmera para que os dados já estejam prontos
// antes do overlay sair
let qaPrefetch = null
export function prefetchQuarentaAnos() {
  if (!qaPrefetch) qaPrefetch = api(QA_PATH)
  return qaPrefetch
}

export default function QuarentaAnosPage() {

  const [data, setData]       = useState(null)
  // Começa tocando; o clique no hero pausa e volta pra capa.
  const [playing, setPlaying] = useState(true)

  const videoRef      = useRef(null)
  const heroRef       = useRef(null)
  const composicaoRef = useRef(null)
  const containerPlayerRef = useRef(null)

  const { scrollYProgress: heroProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  })
  const heroBgY = useTransform(heroProgress, [0, 1], ['0%', '30%'])

  useEffect(() => {
    (qaPrefetch || api(QA_PATH)).then(setData)
    document.body.classList.remove('scroll-locked')
  }, [])

  const youtubeId = idDoYoutube(data?.video_url)
  // Sem capa no CMS o hero ficava totalmente vazio antes do play. Para link
  // do YouTube dá pra usar a miniatura do próprio vídeo como capa.
  const capaHero = data?.video_capa
    ? mediaUrl(data.video_capa)
    : youtubeId ? `https://img.youtube.com/vi/${youtubeId}/maxresdefault.jpg` : null

  // Sinaliza pronto quando dados chegam E a imagem do hero termina de carregar
  useEffect(() => {
    if (!data) return
    const fire = () => window.dispatchEvent(new Event('qa-page-ready'))
    if (!capaHero) { fire(); return }
    const img = new Image()
    img.onload = fire
    img.onerror = fire
    img.src = capaHero
  }, [data, capaHero])

  // O autoplay só é permitido mudo — navegador bloqueia vídeo que começa
  // sozinho com som. Então ele entra mudo e o som sobe na primeira ação do
  // visitante, qualquer que seja: clique, rolagem, tecla, toque ou mouse.
  useEffect(() => {
    if (!playing || !youtubeId || !containerPlayerRef.current) return

    let player = null
    let vivo = true
    const acoes = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'mousemove', 'scroll']

    const ligarSom = () => {
      pararDeOuvir()
      try { player?.unMute?.(); player?.setVolume?.(100) } catch { /* player ainda não pronto */ }
    }
    const pararDeOuvir = () => acoes.forEach(a => window.removeEventListener(a, ligarSom))

    carregarApiYoutube().then(() => {
      if (!vivo || !containerPlayerRef.current) return
      player = new window.YT.Player(containerPlayerRef.current, {
        videoId: youtubeId,
        playerVars: {
          autoplay: 1,
          mute: 1,
          playsinline: 1,
          rel: 0,
          // O overlay do hero fica por cima e captura os cliques, então os
          // controles do player seriam inalcançáveis de qualquer forma.
          controls: 0,
          modestbranding: 1,
        },
        events: {
          onReady: (e) => {
            if (!vivo) return
            // O autoplay do playerVars nem sempre pega quando o player é
            // criado pela API; mandar tocar explicitamente (e garantir o
            // mudo, que é a condição pro navegador permitir) é o caminho
            // confiável.
            try { e.target.mute(); e.target.playVideo() } catch { /* ignora */ }
            acoes.forEach(a => window.addEventListener(a, ligarSom, { passive: true }))
          },
        },
      })
    })

    return () => {
      vivo = false
      pararDeOuvir()
      try { player?.destroy?.() } catch { /* já removido com o nó pai */ }
    }
  }, [playing, youtubeId])

  const fotos = (data?.fotos ?? []).map(f => mediaUrl(f)).filter(Boolean)

  return (
    <div className="qa-page">

      {/* HERO — escondida quando "mostrar_video" está desligado no CMS */}
      {data?.mostrar_video !== false && (
        <section ref={heroRef} className="qa-hero" onClick={() => data?.video_url && setPlaying(p => !p)}>
          <motion.div className="qa-hero__bg-wrap" style={{ y: heroBgY }}>
            {playing && youtubeId
              // A API do YouTube substitui a div de dentro por um iframe; a de
              // fora fica com o React, que assim continua dono do nó que ele
              // mesmo remove ao despausar.
              ? <div className="qa-hero__bg qa-hero__bg--embed">
                  <div ref={containerPlayerRef} />
                </div>
              : playing && data?.video_url
              ? <video ref={videoRef} className="qa-hero__bg" src={data.video_url} autoPlay playsInline />
              : capaHero
              ? <img className="qa-hero__bg" src={capaHero} alt="" />
              : null
            }
          </motion.div>
          <div className="qa-hero__overlay" />
          <div className="qa-hero__ui">
            {!playing && data?.video_url && (
              <button className="qa-hero__play" aria-label="Assistir vídeo">
                <svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
                  <circle cx="32" cy="32" r="30" fill="none" stroke="#fff" strokeWidth="1.5" />
                  <polygon points="26,20 26,44 46,32" fill="#fff" />
                </svg>
              </button>
            )}
          </div>
        </section>
      )}

      {/* COMPOSIÇÃO */}
      <section ref={composicaoRef} className="qa-composicao">
        <div>
          <svg
            className="qa-svg"
            viewBox="-43 -220 1453 2120"
            xmlns="http://www.w3.org/2000/svg"
          >

            {/* Máquina/typewriter — alinhada à esquerda de "experiências" */}
            {fotos[3] && (
              <image href={fotos[3]} x="734" y="-120" width="120" height="75" preserveAspectRatio="xMidYMid meet" />
            )}

            {/* Texto descricao (CMS) — largura de "experiências" */}
            <foreignObject x="744" y="0" width="510" height="400" className="qa-fo-lorem">
              <div
                xmlns="http://www.w3.org/1999/xhtml"
                className="qa-lorem-fo"
                dangerouslySetInnerHTML={{ __html: semViuvas(textoParaHtml(data?.descricao)) }}
              />
            </foreignObject>

            {/* ── FOTOS empilhadas à esquerda ── */}
            {fotos[0] && (
              <image href={fotos[0]} x="30" y="900" width="400" height="225" preserveAspectRatio="xMidYMid slice" />
            )}
            {fotos[1] && (
              <image href={fotos[1]} x="30" y="1135" width="400" height="225" preserveAspectRatio="xMidYMid slice" />
            )}
            {fotos[2] && (
              <image href={fotos[2]} x="30" y="1370" width="400" height="225" preserveAspectRatio="xMidYMid slice" />
            )}

            {/* "4" */}
            <path
              d="M570.973 752.706V874.707C570.973 886.506 561.418 896.068 549.628 896.068H385.116C373.326 896.068 363.771 886.506 363.771 874.707V774.068C363.771 762.268 354.217 752.706 342.427 752.706H-21.6556C-33.4454 752.706 -43 743.144 -43 731.345V593.709C-43 573.657 -38.2748 553.896 -29.2182 536.011L236.307 11.7063C239.944 4.52027 247.309 0 255.347 0H427.48C443.404 0 453.723 16.8177 446.52 31.0276L192.692 532.221C185.488 546.431 195.807 563.249 211.731 563.249H549.605C561.395 563.249 570.95 572.811 570.95 584.61V752.695L570.973 752.706Z"
              fill="white"
            />

            {/* "0" donut */}
            <g transform="translate(487, 691)">
              <path
                fillRule="evenodd"
                d="M788.635 789.897C699.032 878.655 589.988 923.034 461.517 923.034C333.045 923.034 223.979 878.655 134.399 789.897C44.7957 701.14 0 591.689 0 461.511C0 331.333 44.7957 221.882 134.399 133.125C223.979 44.3671 333.022 0 461.517 0C590.012 0 699.032 44.3787 788.635 133.125C878.215 221.882 923.034 331.356 923.034 461.511C923.034 591.666 878.226 701.151 788.635 789.897ZM277.045 651.704C326.492 700.734 387.99 725.243 461.528 725.243C535.067 725.243 596.554 700.734 646.001 651.704C695.448 602.697 720.177 539.296 720.177 461.523C720.177 383.75 695.459 320.371 646.001 271.341C596.554 222.334 535.055 197.802 461.528 197.802C388.002 197.802 326.492 222.334 277.045 271.341C227.598 320.371 202.868 383.773 202.868 461.523C202.868 539.272 227.586 602.697 277.045 651.704Z"
                fill="white"
              />
            </g>

            {/* ANOS DE */}
            <text fontFamily="Gilroy, sans-serif" fontWeight="900" fontStyle="normal" fontSize="108" fill="white">
              <tspan x="260" y="510">ANOS DE</tspan>
            </text>

            {/* evolu ção */}
            <text fontFamily="PP Hatton, serif" fontStyle="italic" fontWeight="500" fontSize="180" fill="white" className="qa-texto-sv-experiencias">
              <tspan x="730" y="520">evolu</tspan>
              <tspan x="730" y="669">ção</tspan>
            </text>

          </svg>
        </div>
      </section>

      {/* TEXTO MOBILE — ordem: "40" (com a máquina de escrever dentro do
          "0"), texto, "experiências", fotos empilhadas. Reaproveita os
          mesmos paths do "4"/"0" do SVG de desktop (mesmas coordenadas —
          só corta o viewBox pra mostrar só essa parte), pra não duplicar
          a arte em dois desenhos diferentes. */}
      <section className="qa-texto-mobile">
        <div className="qa-mobile-40">
          <svg viewBox="-43 -20 1453 1654" xmlns="http://www.w3.org/2000/svg" className="qa-mobile-40__svg">
            {/* "4" */}
            <path
              d="M570.973 752.706V874.707C570.973 886.506 561.418 896.068 549.628 896.068H385.116C373.326 896.068 363.771 886.506 363.771 874.707V774.068C363.771 762.268 354.217 752.706 342.427 752.706H-21.6556C-33.4454 752.706 -43 743.144 -43 731.345V593.709C-43 573.657 -38.2748 553.896 -29.2182 536.011L236.307 11.7063C239.944 4.52027 247.309 0 255.347 0H427.48C443.404 0 453.723 16.8177 446.52 31.0276L192.692 532.221C185.488 546.431 195.807 563.249 211.731 563.249H549.605C561.395 563.249 570.95 572.811 570.95 584.61V752.695L570.973 752.706Z"
              fill="white"
            />
            {/* Foto do prédio dentro do miolo do "0" — recortada no círculo
                do furo (raio um pouco maior que o furo pra não sobrar fresta
                na borda). Fica atrás do anel e da máquina de escrever. */}
            {fotos[0] && (
              <>
                <clipPath id="qa-mobile-40-miolo">
                  <circle cx="948.5" cy="1152.5" r="262" />
                </clipPath>
                <image
                  href={fotos[0]}
                  x="686.5"
                  y="890.5"
                  width="524"
                  height="524"
                  preserveAspectRatio="xMidYMid slice"
                  clipPath="url(#qa-mobile-40-miolo)"
                />
              </>
            )}
            {/* "0" donut */}
            <g transform="translate(487, 691)">
              <path
                fillRule="evenodd"
                d="M788.635 789.897C699.032 878.655 589.988 923.034 461.517 923.034C333.045 923.034 223.979 878.655 134.399 789.897C44.7957 701.14 0 591.689 0 461.511C0 331.333 44.7957 221.882 134.399 133.125C223.979 44.3671 333.022 0 461.517 0C590.012 0 699.032 44.3787 788.635 133.125C878.215 221.882 923.034 331.356 923.034 461.511C923.034 591.666 878.226 701.151 788.635 789.897ZM277.045 651.704C326.492 700.734 387.99 725.243 461.528 725.243C535.067 725.243 596.554 700.734 646.001 651.704C695.448 602.697 720.177 539.296 720.177 461.523C720.177 383.75 695.459 320.371 646.001 271.341C596.554 222.334 535.055 197.802 461.528 197.802C388.002 197.802 326.492 222.334 277.045 271.341C227.598 320.371 202.868 383.773 202.868 461.523C202.868 539.272 227.586 602.697 277.045 651.704Z"
                fill="white"
              />
            </g>
            {/* Máquina de escrever POR CIMA do "40" (desenhada depois = fica
                na frente), estourando pra fora do miolo do "0". A caixa usa
                a proporção nativa do PNG (524x376) com "meet": o recorte do
                arquivo aparece inteiro, sem virar um retângulo cortado. */}
            {fotos[3] && (
              <image
                href={fotos[3]}
                x="668.5"
                y="1198"
                width="560"
                height="402"
                preserveAspectRatio="xMidYMid meet"
              />
            )}
            {/* ANOS DE — duas linhas, à direita da diagonal do "4" */}
            <text fontFamily="Gilroy, sans-serif" fontWeight="900" fontStyle="normal" fontSize="108" fill="white">
              <tspan x="400" y="340">ANOS</tspan>
              <tspan x="400" y="450">DE</tspan>
            </text>
          </svg>
        </div>
        <div className="qa-texto-mobile__experiencias">
          <span>evolu</span>
          <span>ção</span>
        </div>
        <div
          className="qa-texto-mobile__paragrafos"
          dangerouslySetInnerHTML={{ __html: semViuvas(textoParaHtml(semQuebrasManuais(data?.descricao))) }}
        />
        {/* Pilha de fotos — sem a fotos[0], que já aparece dentro do "0" */}
        {(fotos[1] || fotos[2]) && (
          <div className="qa-texto-mobile__fotos">
            {fotos[1] && <img src={fotos[1]} alt="" />}
            {fotos[2] && <img src={fotos[2]} alt="" />}
          </div>
        )}
      </section>

      {/* CASES — escondida quando "mostrar_timeline" está desligado no CMS */}
      {data?.mostrar_timeline !== false && (
        <CasesTimeline conteudo="quarentaAnos" contexto="pagina" tema="escuro" proporcaoNatural />
      )}

      <Menu isHome footerHome />

    </div>
  )
}
