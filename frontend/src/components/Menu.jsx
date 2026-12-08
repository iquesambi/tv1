import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import axios from 'axios'
import { useGoTo, useStartCamera, useCameraAtiva } from '../transition.jsx'
import { CAMERA_START_TIME } from '../cameraConfig.js'
import { prefetchCases, casesAnchorDisponivel } from '../pages/CasesPage.jsx'
import { CAMERA_WEBM, CAMERA_MOV, CAMERA_POSTER } from '../videos.js'
import HomeHeadline from './HomeHeadline.jsx'
import { getContatoLinks } from '../utils/contato.js'
import '../App.css'
import './Menu.css'

// Textos da headline da home. Ficam no Strapi (Navegação → home_titulo /
// home_titulo_destaque); estas constantes são só o valor inicial,
// para a home não nascer vazia enquanto os campos novos não são publicados em
// produção. Assim que o CMS tiver conteúdo, ele manda — ver uso lá embaixo.
//
// Importante: o texto aqui tem que dizer EXATAMENTE o que a animação escreve,
// porque ele é o fallback dela — enquanto o .json carrega, e se ele falhar.
// `|` quebra a linha (mesma convenção dos labels do menu)
const HOME_TITULO   = 'Marketing|para a era da'
const HOME_DESTAQUE = 'experiência.'

// As animações da headline moram no Strapi (Navegação → home_animacao, que
// aceita vários arquivos), mas vêm versionadas aqui como padrão: assim a home
// já sobe animada sem depender de alguém subir os arquivos no CMS. Se o campo
// do Strapi estiver preenchido, ele ganha — é o caminho pra trocar a animação
// sem deploy.
//
// A ordem é a da fila: a headline toca uma de cada vez, inteira, e volta pro
// começo (ver components/HomeHeadline.jsx). A primeira é a que o texto de
// fallback acima descreve, então trocar a ordem aqui pede trocar o texto lá.
const HOME_ANIMACAO_PADRAO = [
  '/home-headline-mkt.json',      // "Marketing para a era da experiência."
  '/home-headline-content.json',  // "Content driven, / Tech Inspired"
]

// Câmera: fica PARADA na posição de repouso e só anima no hover — vai até END
// e segura enquanto o mouse estiver sobre ela, voltando ao repouso na saída.
// Antes ela repetia o ciclo sozinha a cada 7s; com a headline animada em loop,
// duas coisas se mexendo ao mesmo tempo brigavam pela atenção na home.
const PINGPONG_START = 10 / 30       // frame 10 — posição de repouso
const PINGPONG_END   = CAMERA_START_TIME
const PINGPONG_HOLD  = 1000          // ms no pico

// Enquanto o vídeo não está pronto, a câmera é a imagem de repouso, pintada no
// fundo do próprio <video>. O object-position tira o vídeo de vista até ele
// parar no quadro de repouso, pra troca não piscar.
const CAMERA_PARADA = {
  aspectRatio: '1572 / 1316',
  background: `url("${CAMERA_POSTER}") center / 100% 100% no-repeat`,
  objectPosition: '-9999px 0',
}

function CameraVideo() {
  const [pronto, setPronto] = useState(false)
  const prontoRef  = useRef(false)
  const pedidoRef  = useRef(false)
  const videoRef   = useRef(null)
  const dirRef     = useRef(1)
  const waitRef    = useRef(false)
  const hoveredRef = useRef(false)
  const timerRef   = useRef(null)
  const rafRef     = useRef(null)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    let prev = null

    const holdAtPeak = () => {
      video.currentTime = PINGPONG_END
      waitRef.current   = true
      cancelAnimationFrame(rafRef.current)
      clearTimeout(timerRef.current)
    }

    const step = (ts) => {
      if (waitRef.current) return
      if (prev !== null) {
        const delta = (ts - prev) / 1000
        let next = video.currentTime + dirRef.current * delta

        if (next >= PINGPONG_END) {
          holdAtPeak()
          if (!hoveredRef.current) {
            timerRef.current = setTimeout(() => {
              waitRef.current = false
              dirRef.current  = -1
              prev = null
              rafRef.current  = requestAnimationFrame(step)
            }, PINGPONG_HOLD)
          }
          return
        } else if (next <= PINGPONG_START && dirRef.current === -1) {
          // De volta ao repouso: para por aqui e espera o próximo hover
          video.currentTime = PINGPONG_START
          waitRef.current   = true
          return
        }
        video.currentTime = next
      }
      prev = ts
      rafRef.current = requestAnimationFrame(step)
    }

    const onEnter = () => {
      hoveredRef.current = true
      if (!prontoRef.current) { carregar(); return }
      clearTimeout(timerRef.current)
      cancelAnimationFrame(rafRef.current)
      if (video.currentTime < PINGPONG_END) {
        waitRef.current = false
        dirRef.current  = 1
        prev = null
        rafRef.current  = requestAnimationFrame(step)
      } else {
        holdAtPeak()
      }
    }

    const onLeave = () => {
      hoveredRef.current = false
      if (!prontoRef.current) return
      clearTimeout(timerRef.current)
      waitRef.current = false
      dirRef.current  = -1
      prev = null
      rafRef.current  = requestAnimationFrame(step)
    }

    // No toque não há hover: o tap vai direto pra transição (transition.jsx),
    // que carrega o próprio vídeo.
    if (window.matchMedia('(hover: hover)').matches) {
      video.addEventListener('mouseenter', onEnter)
      video.addEventListener('mouseleave', onLeave)
    }

    const emRepouso = () => {
      prontoRef.current = true
      setPronto(true)
      if (hoveredRef.current) onEnter()
    }

    // O play()/pause() continua necessário: sem ele o Safari não decodifica o
    // primeiro frame e a câmera aparece como um retângulo vazio. A diferença é
    // que agora paramos na posição de repouso em vez de emendar um ciclo.
    const primeAndRest = () => {
      const parar = () => {
        video.pause()
        video.addEventListener('seeked', emRepouso, { once: true })
        video.currentTime = PINGPONG_START
      }
      const p = video.play()
      if (p && typeof p.then === 'function') {
        p.then(parar).catch(parar)
      } else {
        parar()
      }
    }

    // Só no primeiro hover, nunca ao montar: o menu está em toda página, e
    // carregar aqui baixaria o vídeo pra quem nem chega perto da câmera.
    const carregar = () => {
      if (pedidoRef.current) return
      pedidoRef.current = true
      video.addEventListener('loadeddata', primeAndRest, { once: true })
      video.preload = 'auto'
      video.load()
    }

    return () => {
      cancelAnimationFrame(rafRef.current)
      clearTimeout(timerRef.current)
      video.removeEventListener('loadeddata', primeAndRest)
      video.removeEventListener('seeked', emRepouso)
      video.removeEventListener('mouseenter', onEnter)
      video.removeEventListener('mouseleave', onLeave)
    }
  }, [])

  return (
    <video ref={videoRef} muted playsInline preload="none" style={pronto ? undefined : CAMERA_PARADA}>
      {/* .mov primeiro: Safari usa HEVC alpha (formato correto). Chrome/Firefox não
          suportam hvc1 e pulam para o .webm automaticamente. */}
      <source src={CAMERA_MOV} type="video/mp4; codecs=hvc1" />
      <source src={CAMERA_WEBM} type="video/webm" />
    </video>
  )
}

const STRAPI = 'https://tv1-53ev.onrender.com'
const api = (path) => axios.get(`${STRAPI}/api/${path}`).then(r => r.data.data).catch(() => null)
const mediaUrl = (obj) => !obj?.url ? null : obj.url.startsWith("http") ? obj.url : `${STRAPI}${obj.url}`

// O campo da animação da headline é múltiplo, mas o Strapi devolve um objeto só
// quando tem um arquivo — e era assim que o campo nascia. Normaliza as duas
// formas numa lista (null quando está vazio, pra cair no padrão versionado).
const animacoesHome = (campo) => {
  const urls = (Array.isArray(campo) ? campo : [campo]).map(mediaUrl).filter(Boolean)
  return urls.length ? urls : null
}
const externalUrl = (url) => {
  if (!url) return '#'
  if (url.startsWith('/')) return url
  return /^https?:\/\//i.test(url) ? url : `https://${url}`
}

// Dados pré-carregados em build time pelo scripts/prefetch.js
// Em dev (sem build) ficam null e o fetch normal é usado
const _pf = window.__TV1_DATA__ ?? {}

// Agência vem do Strapi com campos maiúsculos (Nome/Slug/Logo) — o resto do
// componente espera minúsculo. Usado tanto pro embed de build quanto pro
// fetch ao vivo, pra não duplicar a normalização em dois lugares.
const normalizarAgencias = (arr) =>
  Array.isArray(arr) ? arr.map(a => ({ ...a, logo: a.Logo ?? a.logo, nome: a.Nome ?? a.nome, slug: a.Slug ?? a.slug })) : []
if (_pf.agencias) _pf.agencias = normalizarAgencias(_pf.agencias)

// Cache em memória compartilhado entre TODAS as instâncias do Menu (a home
// e o rodapé de toda outra página usam o mesmo componente) — sem isso, cada
// montagem refazia as mesmas chamadas de API do zero, mesmo que os dados já
// tivessem sido buscados segundos antes numa página anterior da mesma
// sessão. Uma vez buscado, fica válido até a aba recarregar.
//
// A busca em si é UMA chamada só (/api/menu-data) — o backend já junta
// navegação + logo + agências + redes sociais + 40 anos e cacheia isso lá
// (ver backend/src/menu-data-cache.ts), em vez de 5 chamadas separadas.
let _menuDataCache   = null
let _menuDataPromise = null
export function fetchMenuData() {
  if (_menuDataCache) return Promise.resolve(_menuDataCache)
  if (_menuDataPromise) return _menuDataPromise
  _menuDataPromise = api('menu-data').then(d => {
    if (!d) throw new Error('menu-data vazio')
    _menuDataCache = { nav: d.nav, logo: d.logo, agencias: normalizarAgencias(d.agencias), redes: d.redes, quarentaAnos: d.quarentaAnos }
    return _menuDataCache
  }).catch(() => { _menuDataPromise = null; return null })
  return _menuDataPromise
}

const SUBMENU_VISIBLE = 7

const WIN_PAD  = 48

// Fonte do nav principal — fonte única de verdade, espelha exatamente o
// CSS de .home__nav-link (incl. breakpoint mobile) para que JS e CSS nunca
// fiquem dessincronizados.
//
// `home` separa os dois layouts que usam o MESMO navBlock: na home o menu
// divide a tela com a headline e fica encostado à direita, em corpo bem menor;
// no rodapé de todas as outras páginas ele continua gigante e centralizado,
// exatamente como sempre foi. Sem essa separação, mexer na home mexeria no
// rodapé do site inteiro.
function navFontSizeFor(vw, vh, N, home = false) {
  if (home) {
    if (vw <= 768) return Math.min(Math.max(28, 0.088 * vw), 44)
    // O menu é o segundo elemento da dobra, não o primeiro: quem tem que pesar
    // ali é a headline. Com 4,7% da largura as quatro linhas formavam um bloco
    // do tamanho dela (em 1440: 68px de corpo, 438x230 de mancha) e a leitura
    // começava pela direita. Com 3,8% o bloco cai pra ~55px e fica claramente
    // abaixo da headline, que é a ordem que a arte pede.
    //
    // O teto continua alto de propósito: ele só existe pra telas muito largas,
    // onde a headline também para de crescer.
    return Math.min(
      Math.min(Math.max(30, 0.038 * vw), 80),
      (0.46 * vh) / Math.max(N, 1) / 0.85
    )
  }
  if (vw <= 768) return Math.min(Math.max(36, 0.13 * vw), 64)
  return Math.min(
    Math.min(Math.max(52, 0.158 * vw), 216),
    (0.68 * vh) / Math.max(N, 1) / 0.75,
    0.11 * vw
  )
}
function navLineHeightRatio(vw, home = false) {
  // 0.85 no desktop: na arte as quatro linhas do menu são bem apertadas, quase
  // encostando uma na outra — com 0.92 o bloco ficava mais alto que a headline
  // ao lado, em vez de fechar a mesma altura que ela
  if (home) return vw <= 768 ? 1 : 0.85
  return vw <= 768 ? 0.88 : 0.75
}
// Altura "segura" no topo: é até onde o item ativo do menu sobe quando um
// submenu abre. No rodapé ele pode colar em y=0, porque lá o topo da seção
// está livre. Na home não: o cabeçalho tem contato, redes e câmera encostados
// à direita — bem onde o menu passou a viver —, então o item precisa parar
// logo abaixo da régua do cabeçalho (22 + 80 da câmera + 22 de padding).
function headerSafeTopFor(vw, home = false) {
  if (vw <= 768) return 60
  return home ? 132 : 0
}

// Folga entre o item ativo do menu e a primeira linha do submenu. Proporcional
// à altura do item pra não virar um buraco em tela grande nem sumir em tela
// pequena.
function submenuGapFor(navItemH) {
  return Math.max(24, navItemH * 0.35)
}

// Fonte dos links do submenu — responsiva (antes era um valor fixo em px).
// Na home acompanha o corpo menor do nav, senão o submenu abriria maior que o
// próprio menu que o chamou.
function submenuFontSizeFor(vw, home = false) {
  if (home) {
    return vw <= 768
      ? Math.min(Math.max(24, 0.082 * vw), 38)
      : Math.min(Math.max(28, 0.036 * vw), 56)
  }
  return vw <= 768
    ? Math.min(Math.max(28, 0.1 * vw), 46)
    : Math.min(Math.max(36, 0.052 * vw), 70)
}

// Escala proporcional de logos: maior logo natural (20px) → 24px target
const MAX_NATURAL = 20
const TARGET_H    = 21.6

// Ajuste visual fino: a wordmark do x.lab tem o "x" (elemento dominante)
// ocupando só a parte de baixo do SVG (as hastes do "l"/"b" sobem até o
// topo, deixando espaço vazio acima do "x"), então o centro ótico fica
// mais baixo que o centro geométrico da caixa — empurra alguns px pra cima
// pra compensar.
function logoNudgeY(nome) {
  return nome === 'x.lab' ? -3 : 0
}

function AgenciaLogos({ agencias, className, goTo }) {
  return (
    <div className={className}>
      {agencias?.filter(a => a.logo).map((a, i) => {
        const naturalH = a.logo.height || 17
        const naturalW = a.logo.width  || 60
        const escala   = Math.max(0.3, Math.min(3, a.escala_logo || 1))
        const renderH  = Math.round(naturalH * (TARGET_H / MAX_NATURAL) * escala)
        const renderW  = Math.round(naturalW * (TARGET_H / MAX_NATURAL) * escala)
        const url = a.url_externa || null
        const isInterno = url?.startsWith('/')
        const novaAba = !isInterno && a.abrir_nova_aba !== false
        const nudge = logoNudgeY(a.nome)
        const img = <img src={mediaUrl(a.logo)} alt={a.nome} style={{ height: renderH, width: renderW, transform: nudge ? `translateY(${nudge}px)` : undefined }} />
        return url ? (
          <a
            key={i}
            href={externalUrl(url)}
            target={novaAba ? '_blank' : undefined}
            rel={novaAba ? 'noreferrer' : undefined}
            onClick={isInterno && goTo ? (e) => { e.preventDefault(); goTo(url) } : undefined}
          >
            {img}
          </a>
        ) : (
          <span key={i}>{img}</span>
        )
      })}
    </div>
  )
}

// `isHome` é o desenho da primeira dobra da home. `footerHome` usa esse mesmo
// desenho como rodapé das outras páginas: sem logo nem hambúrguer, com contato,
// redes e câmera numa barra embaixo (ver .home--rodape no App.css).
export default function Menu({ isHome = false, variant = 'claro', semMarcas = false, footerHome = false }) {
  const escuro = !isHome && variant === 'escuro'
  const p = isHome ? 'home' : 'footer-branco'

  // Estado compartilhado
  const [nav, setNav]               = useState(isHome ? (_pf.nav ?? null) : null)
  const [logo, setLogo]             = useState(isHome ? (_pf.logo ?? null) : null)
  const [agencias, setAgencias]     = useState(isHome ? (_pf.agencias ?? null) : null)
  const [redes, setRedes]           = useState(isHome ? (_pf.redes ?? null) : null)
  const [aberto, setAberto]         = useState(null)
  const [hoveredSub, setHoveredSub] = useState(null)
  const [activeSubIdx, setActiveSubIdx] = useState(0)

  // Estado exclusivo da home
  const [quarentaAnos, setQA]   = useState(isHome ? (_pf.quarentaAnos ?? null) : null)
  const [menuMobile, setMenuMobile] = useState(false)
  // pronto: footer sempre pronto; home espera preloader; footerHome também pronto de imediato
  const [pronto, setPronto] = useState(!isHome || footerHome)

  // viewport: usado pelo cálculo dinâmico das posições dos itens do nav.
  // Medido a partir do container real (rootRef), não de window.innerHeight —
  // no mobile, 100dvh (CSS) e window.innerHeight podem divergir (barra de
  // endereço dinâmica), o que deixava itens posicionados fora da área
  // realmente visível.
  const rootRef = useRef(null)
  const [viewport, setViewport] = useState(() =>
    typeof window === 'undefined'
      ? { w: 1440, h: 900 }
      : { w: window.innerWidth, h: window.innerHeight }
  )
  useEffect(() => {
    const measure = () => {
      const el = rootRef.current
      if (el) setViewport({ w: el.clientWidth, h: el.clientHeight })
      else setViewport({ w: window.innerWidth, h: window.innerHeight })
    }
    measure()
    const ro = rootRef.current ? new ResizeObserver(measure) : null
    ro?.observe(rootRef.current)
    window.addEventListener('resize', measure)
    window.addEventListener('orientationchange', measure)
    // Mobile: a barra de endereço some/aparece mudando a altura visível sem
    // disparar 'resize' de forma confiável — visualViewport cobre esse caso.
    window.visualViewport?.addEventListener('resize', measure)
    return () => {
      ro?.disconnect()
      window.removeEventListener('resize', measure)
      window.removeEventListener('orientationchange', measure)
      window.visualViewport?.removeEventListener('resize', measure)
    }
  }, [])

  // useLocation só funciona se houver Router acima — na home há, no footer também (dentro do Router)
  const location = useLocation()
  const contatoAberto = isHome && !footerHome ? location.pathname.startsWith('/contato') : false

  const goTo        = useGoTo()
  const startCamera = useStartCamera()
  const cameraAtiva = useCameraAtiva()

  const lastScrollY     = useRef(0)
  const scrollProgramatico = useRef(false)
  const touchStartY     = useRef(null)
  const touchAccDelta   = useRef(0)
  const touchTotalMoved = useRef(0)
  const activeSubIdxRef = useRef(0)
  const boundaryAcc     = useRef(0)
  const lastRoletaTime  = useRef(0)
  const lastNavTime     = useRef(0)

  const links = nav?.links ?? []

  // No rodapé, a animação da headline só é baixada quando a pessoa está a uma
  // tela de distância dele.
  const [headlinePerto, setHeadlinePerto] = useState(!footerHome)
  useEffect(() => {
    if (headlinePerto || !rootRef.current) return
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) setHeadlinePerto(true)
    }, { rootMargin: '100% 0px' })
    io.observe(rootRef.current)
    return () => io.disconnect()
  }, [headlinePerto])

  // Sublinks dinâmicos
  const getSublinks = (link) => link.sublinks ?? []

  // Fetch de dados
  useEffect(() => {
    // Aquece o cache de cases pra já saber, no primeiro clique, quais
    // especialidades têm case (e bloquear o clique nas vazias). É uma
    // query pesada (populate profundo de blocos) — adiada pra rodar só
    // quando a thread principal ficar ociosa, pra não competir por
    // banda/conexões com o carregamento crítico da página.
    const idle = window.requestIdleCallback ?? ((cb) => setTimeout(cb, 300))
    const cancelIdle = window.cancelIdleCallback ?? clearTimeout
    const idleId = idle(prefetchCases)

    fetchMenuData().then(d => {
      if (!d) return
      setNav(d.nav)
      setLogo(d.logo)
      setAgencias(d.agencias)
      setRedes(d.redes)
      setQA(d.quarentaAnos)
    })

    if (isHome && !footerHome) {
      // Pré-carrega imagens salvas da visita anterior
      try {
        const saved = JSON.parse(localStorage.getItem('tv1-home-imgs') ?? '[]')
        saved.forEach(url => { const i = new Image(); i.src = url })
      } catch {}
    }

    return () => cancelIdle(idleId)
  }, [])

  // Fallback: garante que o preloader nunca trava se alguma API falhar
  useEffect(() => {
    if (!isHome || footerHome) return
    const t = setTimeout(() => setPronto(true), 7000)
    return () => clearTimeout(t)
  }, [])

  // Preloader (home only) — só roda uma vez por montagem. Sem essa trava,
  // a busca ao vivo (que roda em paralelo pra manter os dados atualizados,
  // mesmo com o _pf embutido no HTML) troca nav/logo/agencias/redes por
  // objetos novos assim que chega, e como esse efeito depende deles por
  // referência, reiniciava a espera das imagens do zero — travando a tela
  // de loading por mais um round-trip inteiro à toa.
  const preloadIniciadoRef = useRef(false)
  useEffect(() => {
    if (!isHome || footerHome) return
    if (!logo || !agencias || !redes || !nav) return
    if (preloadIniciadoRef.current) return
    preloadIniciadoRef.current = true

    const urls = [
      mediaUrl(logo?.logo),
      mediaUrl(quarentaAnos?.imagem),
      ...(agencias ?? []).filter(a => a.logo).map(a => mediaUrl(a.logo)),
      ...(redes?.redes ?? []).filter(r => r.icone).map(r => mediaUrl(r.icone)),
      ...(nav?.links ?? []).flatMap(link => [
        link.imagem_hover ? mediaUrl(link.imagem_hover) : null,
        ...(link.sublinks ?? []).map(sub => sub.imagem_hover ? mediaUrl(sub.imagem_hover) : null),
      ]),
    ].filter(Boolean)

    try { localStorage.setItem('tv1-home-imgs', JSON.stringify(urls)) } catch {}

    if (urls.length === 0) { setPronto(true); return }

    const timeout = setTimeout(() => setPronto(true), 5000)
    let count = 0
    const done = () => { if (++count >= urls.length) { clearTimeout(timeout); setPronto(true) } }
    urls.forEach(url => { const img = new Image(); img.onload = img.onerror = done; img.src = url })
    return () => clearTimeout(timeout)
  }, [logo, agencias, redes, quarentaAnos, nav])

  // A home já travou o scroll do body aqui — fazia sentido quando ela era uma
  // tela só. Agora ela tem o bloco das marcas e o rodapé abaixo da dobra (ver
  // pages/HomePage.jsx) e precisa rolar como qualquer outra página. Os menus
  // abertos continuam se fechando no scroll, logo abaixo.

  // Fechar menu ao scrollar
  useEffect(() => {
    const handleScroll = () => {
      // Rolagem disparada por nós ao abrir o submenu (ver abrirSubmenu) — não
      // conta como o usuário rolando
      if (scrollProgramatico.current) {
        scrollProgramatico.current = false
        lastScrollY.current = window.scrollY
        return
      }
      if (isHome && !footerHome) {
        // Home: fecha em qualquer scroll
        if (aberto !== null) { setAberto(null); setHoveredSub(null) }
      } else {
        // Footer: fecha só ao scrollar para cima
        const currentScrollY = window.scrollY
        if (currentScrollY < lastScrollY.current && aberto !== null) {
          setAberto(null); setHoveredSub(null)
        }
        lastScrollY.current = currentScrollY
      }
    }
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [aberto])

  // Resetar menu quando sai da home
  useEffect(() => {
    if (!isHome) return
    if (location.pathname !== '/') { setAberto(null); setHoveredSub(null) }
  }, [location.pathname])

  // Reset roleta sempre que troca de menu
  useEffect(() => { setActiveSubIdx(0) }, [aberto])
  useEffect(() => { activeSubIdxRef.current = activeSubIdx }, [activeSubIdx])
  useEffect(() => { lastRoletaTime.current = 0; lastNavTime.current = 0; boundaryAcc.current = 0 }, [aberto])

  // Wheel scroll — roleta de submenus
  useEffect(() => {
    const ROLETA_MS  = 700
    const NAV_THRESH = 400

    const onWheel = (e) => {
      if (aberto === null) return
      const link = links[aberto]
      const sublinks = link ? getSublinks(link) : []
      e.preventDefault()

      const direcao = Math.sign(e.deltaY)
      if (direcao === 0) return
      const now = Date.now()

      if (sublinks.length > 0) {
        const isRoleta  = sublinks.length >= SUBMENU_VISIBLE
        const maxOffset = isRoleta ? sublinks.length - 1 : 0

        if (direcao > 0) {
          if (isRoleta && activeSubIdxRef.current < maxOffset) {
            boundaryAcc.current = 0
            if (now - lastRoletaTime.current < ROLETA_MS) return
            lastRoletaTime.current = now
            setActiveSubIdx(prev => prev + 1)
            activeSubIdxRef.current += 1
          }
        } else {
          if (isRoleta && activeSubIdxRef.current > 0) {
            boundaryAcc.current = 0
            if (now - lastRoletaTime.current < ROLETA_MS) return
            lastRoletaTime.current = now
            setActiveSubIdx(prev => prev - 1)
            activeSubIdxRef.current -= 1
          }
        }
        setHoveredSub(null)
      } else {
        boundaryAcc.current += Math.abs(e.deltaY)
        if (boundaryAcc.current < NAV_THRESH) return
        boundaryAcc.current = 0
        if (direcao < 0) setAberto(aberto > 0 ? aberto - 1 : null)
        else setAberto(aberto < links.length - 1 ? aberto + 1 : null)
        setHoveredSub(null)
      }
    }

    window.addEventListener('wheel', onWheel, { passive: false })
    return () => window.removeEventListener('wheel', onWheel)
  }, [aberto, links])

  // Touch scroll para roleta no mobile
  useEffect(() => {
    if (aberto === null) return
    const STEP_PX = 160
    const SWIPE_THRESHOLD = 8

    const onTouchStart = (e) => {
      touchStartY.current = e.touches[0].clientY
      touchAccDelta.current = 0
      touchTotalMoved.current = 0
    }

    const onTouchMove = (e) => {
      if (touchStartY.current === null) return
      const link = links[aberto]
      const sublinks = link ? getSublinks(link) : []
      if (sublinks.length === 0) return

      const delta = touchStartY.current - e.touches[0].clientY
      touchTotalMoved.current += Math.abs(delta)
      touchStartY.current = e.touches[0].clientY

      if (touchTotalMoved.current > SWIPE_THRESHOLD) e.preventDefault()

      touchAccDelta.current += delta

      const isRoleta  = sublinks.length >= SUBMENU_VISIBLE
      const maxOffset = isRoleta ? sublinks.length - 1 : 0
      if (!isRoleta) return

      while (Math.abs(touchAccDelta.current) >= STEP_PX) {
        if (touchAccDelta.current > 0) {
          if (activeSubIdxRef.current < maxOffset) {
            setActiveSubIdx(prev => prev + 1)
            activeSubIdxRef.current += 1
          }
          touchAccDelta.current -= STEP_PX
        } else {
          if (activeSubIdxRef.current > 0) {
            setActiveSubIdx(prev => prev - 1)
            activeSubIdxRef.current -= 1
          }
          touchAccDelta.current += STEP_PX
        }
      }
      setHoveredSub(null)
    }

    const onTouchEnd = () => { touchStartY.current = null }

    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    window.addEventListener('touchend', onTouchEnd)
    return () => {
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('touchend', onTouchEnd)
    }
  }, [aberto, links])

  const isMobile = () => window.innerWidth <= 768

  // No rodapé, o submenu assume que a página já está scrollada até
  // o fim — abrir com a página no meio causa o overlay sobrepondo o conteúdo
  // acima do rodapé. Garante o scroll completo antes de abrir.
  const abrirSubmenu = (i) => {
    // O submenu é um overlay preso à JANELA (position: fixed), enquanto o menu
    // é posicionado dentro da dobra, que rola junto com a página. Se a página
    // estiver rolada na hora de abrir, os dois se descolam: o item ativo some
    // pra cima e a lista fica órfã no meio da tela. Por isso cada contexto
    // leva a página até o ponto em que eles coincidem — a home volta ao topo,
    // o rodapé desce até o fim.
    const alvo = isHome && !footerHome ? 0 : document.body.scrollHeight
    if (Math.round(window.scrollY) !== Math.round(alvo)) {
      // marca o scroll como nosso: na home qualquer rolagem fecha o submenu,
      // e sem isso ele fecharia no mesmo instante em que abre
      scrollProgramatico.current = true
      window.scrollTo(0, alvo)
    }
    setAberto(i)
    setHoveredSub(null)
  }

  const handleLink = (e, i, link) => {
    e.preventDefault()
    e.stopPropagation()
    const sublinks = getSublinks(link)
    const isCases = (link.label ?? '').toLowerCase() === 'cases' || link.url === '/cases'
    // Quando abre o submenu de Cases, dispara prefetch da página /cases
    if (isCases) {
      import('../pages/CasesPage.jsx').then(m => m.prefetchCases?.())
    }

    // Pessoas e Clientes: navegam direto, sem submenu
    if (link.label?.toLowerCase() === 'pessoas') { goTo(link.url || '/pessoas'); return }
    if (link.url === '/clientes' || link.label?.toLowerCase() === 'clientes') { goTo('/clientes'); return }

    if (isMobile()) {
      if (link.url && link.url !== '#') { goTo(link.url); return }
      if (sublinks.length > 0) {
        if (aberto === i) { setAberto(null); setHoveredSub(null) }
        else abrirSubmenu(i)
      }
      return
    }
    // Desktop: sem sublinks → navega direto; com sublinks → toggle submenu
    if (sublinks.length === 0) {
      if (link.url) goTo(link.url)
      return
    }
    if (aberto === i) { setAberto(null); setHoveredSub(null) }
    else abrirSubmenu(i)
  }

  // Renderização do submenu — compartilhada (já usa classes home__submenu em ambos os contextos)
  const renderSubmenu = () => {
    if (aberto === null) return null
    if (isHome && contatoAberto) return null

    const link = links[aberto]
    const isPessoas  = link && (link.url?.includes('pessoas') || link.label?.toLowerCase().includes('pessoas'))
    const sublinks = link ? getSublinks(link) : []
    if (sublinks.length === 0) return null

    const vw = viewport.w
    const vh = viewport.h
    const mobile      = vw <= 768
    const subFontSize = submenuFontSizeFor(vw, isHome)
    const itemH       = subFontSize // line-height: 1 nos links do submenu
    const isRoleta    = sublinks.length >= SUBMENU_VISIBLE

    const handleSubClick = (sub) => (e) => {
      e.preventDefault()
      // Sublinks do "Cases" SEMPRE navegam pra /cases#slug (timeline unificada).
      // O campo `url` do sublink fica como fallback pra outros menus.
      const isCases = (link.label ?? '').toLowerCase() === 'cases' || link.url === '/cases'
      const ancora = sub.especialidade?.slug || sub.ancora || sub.slug
      // Especialidade sem nenhum case na timeline (ex: tecnologia) não leva a
      // lugar nenhum. Só bloqueia quando o cache já confirmou que está vazia;
      // se ainda não carregou (null), navega normal pra não travar à toa.
      if (isCases && ancora && casesAnchorDisponivel(ancora) === false) return
      let target = isCases && ancora ? `/cases#${ancora}` : sub.url
      if (!target) return
      goTo(target)
    }

    const N           = links.length
    const navFontSize = navFontSizeFor(vw, vh, N, isHome)
    const navItemH    = navFontSize * navLineHeightRatio(vw, isHome)

    if (isRoleta) {
      const offset     = Math.max(0, Math.min(activeSubIdx, sublinks.length - 1))
      const winPad     = mobile ? 28 : WIN_PAD
      const windowH    = SUBMENU_VISIBLE * itemH + winPad * 2
      // Mesma regra do caso sem roleta: na home a janela desce colada no item
      // ativo (os dois são um bloco só, que o ativoTop já centralizou na
      // altura da tela); no rodapé ela não sobe acima de 25% da tela
      const abaixoDoAtivo = ativoTop + navItemH + folgaSubmenu
      const windowTop = isHome ? abaixoDoAtivo : Math.max(abaixoDoAtivo, vh * 0.25)
      const listOffset = winPad - offset * itemH

      return (
        <div className="home__submenu" onClick={e => e.stopPropagation()}>
          <div className="home__submenu-window" style={{ height: windowH, top: windowTop, transform: 'none' }}>
            <div className="home__submenu-list" style={{ transform: `translateY(${listOffset}px)` }}>
              {sublinks.map((sub, j) => {
                const isAtivo = hoveredSub ? hoveredSub === sub : j === offset
                return (
                  <a
                    key={j}
                    href={sub.url || '#'}
                    className={`home__submenu-link${isAtivo ? ' home__submenu-link--ativo' : ''}${isPessoas ? ' home__submenu-link--wrap' : ''}`}
                    style={{ height: itemH, lineHeight: `${itemH}px`, fontSize: subFontSize }}
                    onMouseEnter={() => setHoveredSub(sub)}
                    onMouseLeave={() => setHoveredSub(null)}
                    onClick={handleSubClick(sub)}
                  >
                    {sub.label}
                  </a>
                )
              })}
            </div>
          </div>
        </div>
      )
    }

    // Na home a lista desce COLADA no item ativo, como continuação dele: os
    // dois são um bloco só, que o ativoTop já centralizou na altura da tela.
    // No rodapé continua como sempre foi — a lista centralizada na tela,
    // recuando pra baixo do item ativo só quando não cabe sem sobrepor.
    const minSafeTop  = ativoTop + navItemH + folgaSubmenu
    const subContentH = sublinks.length * itemH
    const centeredTop = vh / 2 - subContentH / 2
    const submenuTop  = isHome ? minSafeTop : Math.max(minSafeTop, centeredTop)
    return (
      <div className="home__submenu" onClick={e => e.stopPropagation()}>
        <div className="home__submenu-center" style={{ inset: 'auto 0 0 0', top: submenuTop, justifyContent: 'flex-start' }}>
          {sublinks.map((sub, j) => {
            const isAtivo = hoveredSub ? hoveredSub === sub : j === 0
            return (
              <a
                key={j}
                href={sub.url || '#'}
                className={`home__submenu-link${isAtivo ? ' home__submenu-link--ativo' : ''}${isPessoas ? ' home__submenu-link--wrap' : ''}`}
                style={{ fontSize: subFontSize }}
                onMouseEnter={() => setHoveredSub(sub)}
                onMouseLeave={() => setHoveredSub(null)}
                onClick={handleSubClick(sub)}
              >
                {sub.label}
              </a>
            )
          })}
        </div>
      </div>
    )
  }


  // ── NAV (compartilhado entre home e footer) ───────────────────────────────
  // Posicionamento dinâmico dos itens do nav:
  //
  // Quando nenhum item está aberto, os itens ficam empilhados no centro
  // (fluxo natural do flex). Quando um item é ativado, calculamos a posição
  // alvo de cada item baseado no tamanho real do viewport e na quantidade de
  // itens — não usamos translateY chumbado em vh, então adicionar/remover
  // itens ou mudar o tamanho da tela não quebra nada.
  const N = links.length
  const vh = viewport.h
  const vw = viewport.w
  // Altura de cada item no tamanho cheio — espelha exatamente o CSS de
  // .home__nav-link (navFontSizeFor cobre desktop e o breakpoint mobile)
  const fontSize = navFontSizeFor(vw, vh, N, isHome)
  const itemH = fontSize * navLineHeightRatio(vw, isHome)
  // Centro y natural do item i (.home__nav está com top 47% no desktop,
  // mas 55% no breakpoint mobile — precisa bater com o CSS exatamente,
  // senão os itens "abaixo" calculam a posição errada e saem da tela).
  // Na home mobile o menu fica em 66%: ele fecha a dobra, abaixo da headline,
  // e a câmera saiu dali pro hambúrguer (ver .home .home__nav no mobile).
  // desktop a home usa 55% (e não os 47% do rodapé): com o bloco em 47% sobrava
  // um vazio grande embaixo da dobra e tudo ficava empurrado pro topo.
  const navTopAnchor = vw <= 768
    ? (footerHome ? 0.56 : isHome ? 0.66 : 0.55)
    : (footerHome ? 0.45 : isHome ? 0.55 : 0.47)
  const naturalCenter = (i) => vh * navTopAnchor + (i - (N - 1) / 2) * itemH

  // Quando um menu é aberto, os outros itens saem de cena: o de cima mais
  // próximo do ativo fica cortado pela metade na borda superior (os demais
  // acima dele, fora da tela) e os de baixo se empilham a partir da borda
  // inferior. Onde o ativo para é outra conta — a logo abaixo.
  // ── ONDE O ITEM ABERTO PARA ───────────────────────────────────────────────
  // No rodapé, como sempre foi: sem itens acima o texto cola no topo (no
  // mobile, abaixo do header fixo, que tem z-index acima do nav); com itens
  // acima, desce o bastante pra deixar metade do item de cima aparecer
  // cortada na borda.
  //
  // Na home não: lá o item aberto e a lista de sublinks são UM bloco só — a
  // lista desce colada no item —, e o conjunto inteiro fica centralizado na
  // altura da tela. Com o item colado no topo, o bloco ficava pendurado lá em
  // cima e sobrava meia dobra vazia embaixo. O piso continua sendo a régua do
  // cabeçalho: em tela baixa o bloco para nela em vez de subir por trás do
  // contato e da câmera.
  //
  // A conta mora aqui, e não dentro do computeStyle, porque as duas pontas
  // precisam dela: o computeStyle, que move o item, e o renderSubmenu, que
  // pendura a lista logo abaixo.
  const safeTopNav     = headerSafeTopFor(vw, isHome)
  const sublinksAtivos = aberto !== null && !contatoAberto && links[aberto] ? getSublinks(links[aberto]) : []
  const subItemH       = submenuFontSizeFor(vw, isHome) // line-height: 1 nos links do submenu
  const folgaSubmenu   = submenuGapFor(itemH)
  // Lista longa vira roleta: aí quem ocupa a tela é a janela de altura fixa,
  // não a lista inteira.
  const alturaSublinks = sublinksAtivos.length === 0
    ? 0
    : sublinksAtivos.length >= SUBMENU_VISIBLE
      ? SUBMENU_VISIBLE * subItemH + (vw <= 768 ? 28 : WIN_PAD) * 2
      : sublinksAtivos.length * subItemH
  const alturaBloco    = itemH + (alturaSublinks > 0 ? folgaSubmenu + alturaSublinks : 0)
  // No rodapé o topo está livre, mas a barra de baixo não pode ser coberta: o
  // bloco se centraliza no espaço acima dela.
  const barraRodape = 124
  const ativoTop = footerHome
    ? Math.max(aberto > 0 ? itemH / 2 + 10 : 24, Math.round((vh - barraRodape - alturaBloco) / 2))
    : isHome
    ? Math.max(safeTopNav, Math.round(vh / 2 - alturaBloco / 2))
    : (aberto > 0 ? itemH / 2 + 10 : safeTopNav)

  const computeStyle = (i) => {
    if (aberto === null) return undefined
    const activeTarget = ativoTop + itemH / 2
    // Primeiro item abaixo: centro na borda inferior do viewport (simétrico ao acima que fica em y=0)
    // → metade superior visível, metade inferior cortada pelo overflow:hidden
    // No rodapé ali fica a barra, então eles saem da tela por completo
    const bottomStart  = footerHome ? vh + itemH : vh
    if (i === aberto) {
      return { transform: `translateY(${activeTarget - naturalCenter(i)}px)` }
    }
    let target
    if (i < aberto) {
      // distance=1 → centro em 0 (cortado pela metade no topo); distance=2 → fora da tela
      const distance = aberto - i
      target = -(distance - 1) * itemH
    } else {
      const distance = i - aberto - 1
      target = bottomStart + distance * itemH
    }
    return { transform: `translateY(${target - naturalCenter(i)}px)` }
  }

  const navBlock = (
    <nav className={`home__nav ${aberto !== null ? 'home__nav--aberto' : ''} ${contatoAberto ? 'home__nav--contato' : ''}`} style={{ '--nav-count': N }}>
      {contatoAberto && (
        <div className="home__nav-contato">
          {/* O caixa alta é do CSS: no CMS o nome é escrito normal */}
          {getContatoLinks(nav).map((link, i) => (
            <a
              key={i}
              href={link.url}
              className="home__nav-link home__nav-link--contato"
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); goTo(link.url) }}
            >
              {link.label}
            </a>
          ))}
        </div>
      )}
      {!contatoAberto && links.map((link, i) => {
        const esteAberto = aberto === i
        const acima  = aberto !== null && !esteAberto && i < aberto
        const abaixo = aberto !== null && !esteAberto && i > aberto
        const itemStyle = computeStyle(i)
        return (
          <div
            key={i}
            className={['home__nav-item', esteAberto ? 'home__nav-item--ativo' : '', acima ? 'home__nav-item--acima' : '', abaixo ? 'home__nav-item--abaixo' : ''].join(' ')}
            style={itemStyle}
            onClick={e => e.stopPropagation()}
          >
            <a
              href={link.url || '#'}
              className={`home__nav-link ${(acima || abaixo) ? 'home__nav-link--dimmed' : ''}`}
              onClick={e => handleLink(e, i, link)}
              dangerouslySetInnerHTML={{ __html: link.label.replace(/\|/g, '<span class="home__nav-sep">|</span>') }}
            />
          </div>
        )
      })}
    </nav>
  )

  // ── HOME ──────────────────────────────────────────────────────────────────
  if (isHome) {
    return (
      <>
        {/* Loading screen — omitido quando usado como footer */}
        {!footerHome && (
          <div className={`home-loading${pronto ? ' home-loading--saiu' : ''}`}>
            <div className="home-loading__spinner" />
          </div>
        )}

        <div
          ref={rootRef}
          className={`home${pronto ? ' home--pronto' : ''}${footerHome ? ' home--rodape' : ''}`}
          onClick={aberto !== null ? () => { setAberto(null); setHoveredSub(null) } : undefined}
        >

          {/* Menu mobile overlay */}
          <div className={`home__menu-mobile ${menuMobile ? 'home__menu-mobile--aberto' : ''}`} onClick={() => setMenuMobile(false)}>
            <div className="home__menu-mobile__inner" onClick={e => e.stopPropagation()}>
              <div className="home__menu-mobile__header">
                <div className="home__menu-mobile__logo">
                  {logo?.logo && <img src={mediaUrl(logo.logo)} alt="TV1" />}
                </div>
                <button className="home__menu-mobile__fechar" onClick={() => setMenuMobile(false)}>✕</button>
              </div>
              <nav className="home__menu-mobile__nav">
                <button
                  className="home__menu-mobile__nav-link"
                  onClick={(e) => { e.preventDefault(); goTo('/contato/seja-cliente'); setMenuMobile(false) }}
                >
                  Seja cliente
                </button>
                <button
                  className="home__menu-mobile__nav-link"
                  onClick={(e) => { e.preventDefault(); goTo('/contato/trabalhe-conosco/formulario'); setMenuMobile(false) }}
                >
                  Trabalhe conosco
                </button>
                <button
                  className="home__menu-mobile__nav-link"
                  onClick={(e) => { e.preventDefault(); goTo('/contato/outros-assuntos'); setMenuMobile(false) }}
                >
                  Outros assuntos
                </button>
              </nav>
              {/* A câmera dos 40 anos mora aqui no mobile, e não na primeira
                  dobra: lá ela dividia a tela com a headline e o menu e os
                  três ficavam espremidos. O estilo já existia (ver
                  .home__menu-mobile__camera no App.css), de uma versão em que
                  ela ficava no menu — agora volta pro lugar. */}
              {quarentaAnos?.ativo && (
                <button
                  className="home__menu-mobile__camera"
                  onClick={(e) => {
                    e.stopPropagation()
                    // O retângulo é lido ANTES de fechar o painel: é dele que
                    // a transição parte, e com o menu já fechado a medida
                    // viria de um elemento fora da tela.
                    const origem = e.currentTarget.getBoundingClientRect()
                    setMenuMobile(false)
                    startCamera(origem)
                  }}
                  aria-label="40 Anos TV1"
                >
                  <CameraVideo />
                </button>
              )}
              <div className="home__menu-mobile__redes">
                {redes?.redes?.map((rede, i) => (
                  <a key={i} href={externalUrl(rede.url)} target="_blank" rel="noreferrer">
                    <img src={mediaUrl(rede.icone)} alt="" />
                  </a>
                ))}
              </div>
            </div>
          </div>

          {/* Topo */}
          <header className="home__top">
            {!footerHome && (
              <div
                className="home__logo"
                onClick={e => {
                  e.stopPropagation()
                  // Logo da home: fecha todos os menus abertos
                  setAberto(null)
                  setMenuMobile(false)
                  if (contatoAberto) goTo('/')
                }}
                style={{ cursor: 'pointer' }}
              >
                {logo?.logo && <img src={mediaUrl(logo.logo)} alt="TV1" />}
              </div>
            )}
            {/* Lado direito do topo (só desktop): contato, redes e câmera.
                No mobile esses três já vivem no menu do hambúrguer, então o
                bloco inteiro some — ver .home__top-direita no CSS. */}
            <div className="home__top-direita">
              <button
                className={`home__contato${contatoAberto ? ' home__contato--inativo' : ''}`}
                onClick={(e) => { e.stopPropagation(); if (!contatoAberto) goTo('/contato') }}
              >Contato</button>
              <div className="home__redes">
                {redes?.redes?.map((rede, i) => (
                  <a key={i} href={externalUrl(rede.url)} target="_blank" rel="noreferrer" onClick={e => e.stopPropagation()}>
                    <img src={mediaUrl(rede.icone)} alt="" />
                  </a>
                ))}
              </div>
              {/* câmera — visível no desktop dentro do header */}
              <div className={`home__camera-wrap${cameraAtiva ? ' home__camera-wrap--oculta' : ''}`}>
                <button
                  className="home__camera home__camera--desktop"
                  onClick={(e) => { e.stopPropagation(); if (quarentaAnos?.ativo) startCamera(e.currentTarget.getBoundingClientRect()) }}
                  aria-label="40 Anos TV1"
                >
                  {quarentaAnos?.ativo && (
                    <CameraVideo />
                  )}
                </button>
                {quarentaAnos?.ativo && (
                  <img src="/camera-label.svg" className="home__camera__label" alt="" />
                )}
              </div>
            </div>
            {/* hamburguer — visível só no mobile */}
            {!footerHome && (
              <button className="home__hamburger" onClick={(e) => { e.stopPropagation(); setMenuMobile(true) }} aria-label="Menu">
                <span /><span /><span />
              </button>
            )}
          </header>

          {/* Câmera da primeira dobra. No mobile ela não aparece aqui — vive
              dentro do hambúrguer (ver acima); o modificador --mobile existe
              pra esconder ESTE wrap sem tocar no do desktop, que usa a mesma
              classe base. */}
          <div className={`home__camera-wrap home__camera-wrap--mobile${(menuMobile || aberto !== null || cameraAtiva) ? ' home__camera-wrap--oculta' : ''}`}>
            <button
              className="home__camera home__camera--mobile"
              onClick={(e) => { e.stopPropagation(); if (quarentaAnos?.ativo) startCamera(e.currentTarget.getBoundingClientRect()) }}
              aria-label="40 Anos TV1"
            >
              {quarentaAnos?.ativo && (
                <CameraVideo />
              )}
            </button>
            {quarentaAnos?.ativo && (
              <img src="/camera-label.svg" className="home__camera__label" alt="" />
            )}
          </div>

          {/* Headline — some junto com o resto quando um submenu abre (ele é
              um overlay de tela cheia) e na seção de contato, que troca o
              conteúdo da home inteira */}
          <div
            className={`home__hero${(aberto !== null || contatoAberto) ? ' home__hero--oculto' : ''}`}
            onClick={e => e.stopPropagation()}
          >
            <HomeHeadline
              src={headlinePerto ? (animacoesHome(nav?.home_animacao) ?? HOME_ANIMACAO_PADRAO) : null}
              tag={footerHome ? 'p' : 'h1'}
              titulo={nav?.home_titulo ?? HOME_TITULO}
              destaque={nav?.home_titulo_destaque ?? HOME_DESTAQUE}
            />
          </div>

          {/* Nav principal — à direita, ao lado da headline */}
          {navBlock}

          {/* Submenu */}
          {renderSubmenu()}

          {/* A faixa com os logos das marcas saiu daqui: elas têm a seção
              "Nossas Marcas" logo abaixo da dobra (ver pages/HomePage.jsx), e
              repetir os mesmos seis logos a 200px de distância só poluía. O
              que fecha a dobra agora é a régua, desenhada no .home::after. */}
        </div>
      </>
    )
  }

  // ── FOOTER ────────────────────────────────────────────────────────────────
  return (
    <section
      ref={rootRef}
      className={`footer-branco${escuro ? ' footer-branco--escuro' : ''}`}
      onClick={aberto !== null ? () => { setAberto(null); setHoveredSub(null) } : undefined}
    >

      {/* Menu mobile overlay */}
      <div className={`home__menu-mobile ${menuMobile ? 'home__menu-mobile--aberto' : ''}`} onClick={() => setMenuMobile(false)}>
        <div className="home__menu-mobile__inner" onClick={e => e.stopPropagation()}>
          <div className="home__menu-mobile__header">
            <div
              className="home__menu-mobile__logo"
              onClick={() => setMenuMobile(false)}
              style={{ cursor: 'pointer' }}
            >
              {logo?.logo && <img src={mediaUrl(logo.logo)} alt="TV1" />}
            </div>
            <button className="home__menu-mobile__fechar" onClick={() => setMenuMobile(false)}>✕</button>
          </div>
          <nav className="home__menu-mobile__nav">
            <button
              className="home__menu-mobile__nav-link"
              onClick={(e) => { e.preventDefault(); goTo('/contato/seja-cliente'); setMenuMobile(false) }}
            >
              Seja cliente
            </button>
            <button
              className="home__menu-mobile__nav-link"
              onClick={(e) => { e.preventDefault(); goTo('/contato/trabalhe-conosco/formulario'); setMenuMobile(false) }}
            >
              Trabalhe conosco
            </button>
            <button
              className="home__menu-mobile__nav-link"
              onClick={(e) => { e.preventDefault(); goTo('/contato/outros-assuntos'); setMenuMobile(false) }}
            >
              Outros assuntos
            </button>
          </nav>
          <div className="home__menu-mobile__marcas">
            {agencias?.filter(a => a.logo).map((a, i) => (
              <a key={i} href={externalUrl(a.url_externa)} target={a.abrir_nova_aba !== false ? '_blank' : undefined} rel={a.abrir_nova_aba !== false ? 'noreferrer' : undefined}>
                <img src={mediaUrl(a.logo)} alt={a.nome} style={{ '--logo-escala-mobile': a.escala_logo_mobile || 1, transform: logoNudgeY(a.nome) ? `translateY(${logoNudgeY(a.nome)}px)` : undefined }} />
              </a>
            ))}
          </div>
          <div className="home__menu-mobile__redes">
            {redes?.redes?.map((rede, i) => (
              <a key={i} href={externalUrl(rede.url)} target="_blank" rel="noreferrer">
                <img src={mediaUrl(rede.icone)} alt="" />
              </a>
            ))}
          </div>
        </div>
      </div>

      {/* Topo */}
      <div className="footer-branco__top">
        <div
          className="footer-branco__logo"
          onClick={e => { e.stopPropagation(); goTo('/') }}
          style={{ cursor: 'pointer' }}
        >
          {logo?.logo && <img src={mediaUrl(logo.logo)} alt="TV1" />}
        </div>
        {/* câmera — só no desktop */}
        <div className={`home__camera-wrap${cameraAtiva ? ' home__camera-wrap--oculta' : ''}`}>
          <button
            className="footer-branco__camera"
            onClick={(e) => { e.stopPropagation(); if (quarentaAnos?.ativo) startCamera(e.currentTarget.getBoundingClientRect()) }}
            aria-label="40 Anos TV1"
          >
            {quarentaAnos?.ativo && (
              <CameraVideo />
            )}
          </button>
          {quarentaAnos?.ativo && (
            <img src="/camera-label.svg" className="home__camera__label" alt="" />
          )}
        </div>
        {/* hamburguer — só no mobile */}
        <button className="footer-branco__hamburger" onClick={(e) => { e.stopPropagation(); setMenuMobile(true) }} aria-label="Menu">
          <span /><span /><span />
        </button>
      </div>

      {/* Câmera mobile — centro da tela */}
      {quarentaAnos?.ativo && (
        <div className={`home__camera-wrap${(menuMobile || aberto !== null || cameraAtiva) ? ' home__camera-wrap--oculta' : ''}`}>
          <div className="footer-branco__camera-mobile" onClick={(e) => { e.stopPropagation(); startCamera(e.currentTarget.getBoundingClientRect()) }}>
            <CameraVideo />
          </div>
          <img src="/camera-label.svg" className="home__camera__label" alt="" />
        </div>
      )}

      {/* Nav central */}
      {navBlock}

      {/* Submenu */}
      {renderSubmenu()}

      {/* Barra inferior */}
      <div className="footer-branco__bottom" onClick={e => e.stopPropagation()}>
        <button
          className="footer-branco__contato"
          onClick={(e) => { e.stopPropagation(); goTo('/contato') }}
        >Contato</button>
        {!semMarcas && <AgenciaLogos agencias={agencias} className={`footer-branco__marcas ${aberto !== null ? 'footer-branco__marcas--oculto' : ''}`} goTo={goTo} />}
        <div className="footer-branco__redes">
          {redes?.redes?.map((rede, i) => (
            <a key={i} href={externalUrl(rede.url)} target="_blank" rel="noreferrer">
              <img src={mediaUrl(rede.icone)} alt="" />
            </a>
          ))}
        </div>
      </div>
    </section>
  )
}
