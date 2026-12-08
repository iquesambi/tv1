import { memo, useEffect, useRef, useState } from 'react'
import axios from 'axios'
import { useGoTo } from '../transition.jsx'
import MobileMenu from '../components/MobileMenu.jsx'
import { fetchMenuData } from './Menu.jsx'
import { textoDaMarca } from '../utils/marcas.js'
import { markdownParaHtml } from '../utils/texto.js'
import '../pages/ClientePage.css'
import './CasesTimeline.css'

const STRAPI = 'https://tv1-53ev.onrender.com'
const apiGet = (path) => axios.get(`${STRAPI}/api/${path}`).then(r => r.data.data).catch(() => null)
const mediaUrl = (obj) => !obj?.url ? null : obj.url.startsWith("http") ? obj.url : `${STRAPI}${obj.url}`

// Card da timeline mostra no máximo ~380px de largura (clamp no CSS) — pedir
// a imagem original inteira (várias vezes maior, sem redimensionar) só pra
// exibir nesse tamanho é desperdício de banda. Insere uma transformação do
// Cloudinary direto na URL (sem precisar reprocessar nada no CMS): largura
// máxima cobrindo até uma tela retina (2x), qualidade e formato automáticos.
const CAPA_LARGURA = 800
const capaUrl = (obj) => {
  const url = mediaUrl(obj)
  if (!url || !url.includes('res.cloudinary.com') || !url.includes('/upload/')) return url
  return url.replace('/upload/', `/upload/w_${CAPA_LARGURA},q_auto,f_auto/`)
}

/* ── MARCA DA SEÇÃO ──────────────────────────────────────────────────────────
   No topo da página de cases, o logo tv1 dá lugar ao logo da marca responsável
   pela especialidade que está na tela, e a descrição dela aparece do outro
   lado. Os dois trocam quando a rolagem passa de uma especialidade pra outra.

   Quem diz qual marca responde por cada especialidade é o CMS (Especialidade →
   "Agência / Marca"); esse pareamento chega junto com as entradas da timeline,
   em `marcasPorEspecialidade`.

   O mapa abaixo é só o padrão ENQUANTO esse campo não é preenchido lá — mesma
   ideia dos textos em utils/marcas.js. Chave: slug da especialidade. Valor:
   slug da marca, ou null quando quem responde é a própria tv1 (aí fica o logo
   do site, sem descrição). */
const MARCA_PADRAO_DA_ESPECIALIDADE = {
  'live-marketing': 'tv1-live',
  'conteudo':       'curious',
  'advertising':    'curious',
  'incentivos':     'atlas-one',
  'tecnologia':     'x-lab',
  'retail-media':   'fire',
}

function marcaDaEspecialidade(espSlug, marcasPorEspecialidade, agencias) {
  if (!espSlug || !agencias?.length) return null
  // `??` e não `||`: uma especialidade pareada com null no mapa padrão é uma
  // decisão ("é a tv1"), não uma lacuna.
  const slug = marcasPorEspecialidade?.[espSlug] ?? MARCA_PADRAO_DA_ESPECIALIDADE[espSlug] ?? null
  if (!slug) return null
  return agencias.find(a => a.slug === slug) ?? null
}

// Tamanho do logo da marca no topo. Mesma conta do menu e do bloco "Nossas
// Marcas" (ver AgenciaLogos em Menu.jsx): o tamanho sai das dimensões naturais
// do arquivo vezes o escala_logo do CMS, e não de uma altura fixa pra todo
// mundo — os logos são coisas diferentes (uns são assinatura empilhada, outros
// só a palavra), e é o escala_logo que equaliza isso. Assim uma marca
// calibrada no rodapé já nasce calibrada aqui.
//
// Vai como variável CSS em vez de px calculado no JS pro breakpoint mobile
// continuar mandando no tamanho de referência (--logo-alvo).
const medidasLogo = (marca) => ({
  '--logo-w': marca?.logo?.width  || 60,
  '--logo-h': marca?.logo?.height || 17,
  '--logo-escala': Math.max(0.3, Math.min(3, marca?.escala_logo || 1)),
})

const ALTURAS = [460, 340, 400, 310, 380]

// Giro 3D dos cards enquanto o carrossel anda. Girado, o lado do card que vem
// pra frente cresce na perspectiva, e o viewport não corta na vertical (de
// propósito, pro giro aparecer inteiro; ver clip-path em ClientePage.css). Sem
// proteção, a foto alta subia por cima do logo e da descrição da marca, e
// descia sobre a régua. Por isso ela encolhe só enquanto gira, o bastante pra
// borda da frente caber na faixa; parada, volta ao tamanho cheio. Quem já tem
// folga gira sem encolher.
const GIRO_MAX = 60
const PERSPECTIVA = 700
const escalaNoGiro = (graus, largura, altura, faixa) => {
  const limite = Math.max(faixa, altura) // quem já passa da faixa parado só não cresce
  const avanco = (largura / 2) * Math.sin(Math.abs(graus) * Math.PI / 180)
  return Math.min(1, (limite * PERSPECTIVA) / (altura * PERSPECTIVA + limite * avanco))
}
const alturaParaIdx = (idx) => ALTURAS[idx % ALTURAS.length]

// Quando o CMS não preenche ancora_id, deriva um a partir do título — sem
// isso o bloco (subcase/vídeo) nunca ganhava uma entrada na timeline,
// mesmo com capa e tudo mais preenchido. Mesma função existe em
// CasePage.jsx pra gerar o id real do elemento — precisa bater com esta.
function slugifyAncora(texto) {
  if (!texto) return ''
  return String(texto)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/* ── monta entradas ── */
// `slug` é a especialidade da página (só usado no modo 'especialidade').
function montarEntradas(cases, tipoResolvido, slug = null) {
  const entradas = []
  // especialidade/sub viraram relações múltiplas — helpers pra normalizar.
  const subDoCase = (c) => {
    const subs = Array.isArray(c.sub_especialidade) ? c.sub_especialidade : (c.sub_especialidade ? [c.sub_especialidade] : [])
    if (tipoResolvido === 'especialidade' && slug) {
      return subs.find(s => s?.especialidade?.slug === slug) || subs[0] || null
    }
    return subs[0] || null
  }

  if (tipoResolvido === 'quarentaAnos') {
    for (const c of cases) {
      const clienteSlug = c.cliente?.slug
      const caseSlug    = c.slug
      const imgTimeline = c.imagem_timeline || c.imagem_capa
      // O label da timeline de 40 anos agora é o TEMA do case (não o ano) —
      // os cases são agrupados/ordenados por tema (ver ordem no CMS).
      const temaNome  = c.tema?.nome || ''
      const ordemTema = c.tema?.ordem ?? 9999
      if (imgTimeline) {
        entradas.push({
          id:          `${c.id}-main`,
          label:       temaNome,
          ordemTema,
          data:        c.Data ? new Date(c.Data) : new Date(0),
          nome:        c.titulo_timeline || c.titulo || '',
          capa:        imgTimeline,
          href:        clienteSlug && caseSlug ? `/${clienteSlug}/${caseSlug}` : `/${caseSlug ?? ''}`,
          clicavel:    c.clicavel !== 'não clicável',
          agenciaLogo: c.agencia?.logo ?? null,
          agenciaNome: c.agencia?.nome ?? null,
        })
      }
      for (const bloco of c.blocos ?? []) {
        const blocoCapa = bloco.imagem_timeline || bloco.imagem_capa
        const blocoData = bloco.Data || c.Data
        if (bloco.__component === 'blocks.subcase' && blocoCapa && bloco.visivel !== false) {
          const ancoraId = bloco.ancora_id || slugifyAncora(bloco.titulo_timeline || bloco.titulo)
          if (!ancoraId) continue
          entradas.push({
            id:          `${c.id}-${ancoraId}`,
            label:       temaNome,
            ordemTema,
            data:        blocoData ? new Date(blocoData) : new Date(0),
            nome:        bloco.titulo_timeline || bloco.titulo || '',
            capa:        blocoCapa,
            href:        clienteSlug && caseSlug
              ? `/${clienteSlug}/${caseSlug}#${ancoraId}`
              : `/${caseSlug ?? ''}#${ancoraId}`,
            agenciaLogo: c.agencia?.logo ?? null,
            agenciaNome: c.agencia?.nome ?? null,
          })
        }
        if (bloco.__component === 'blocks.video' && bloco.ir_para_timeline && bloco.visivel !== false) {
          const videoCapa = bloco.imagem_timeline || bloco.capa
          if (!videoCapa) continue
          const ancoraId = bloco.ancora_id || slugifyAncora(bloco.titulo)
          if (!ancoraId) continue
          entradas.push({
            id:          `${c.id}-${ancoraId}`,
            label:       temaNome,
            ordemTema,
            data:        c.Data ? new Date(c.Data) : new Date(0),
            nome:        bloco.titulo || '',
            capa:        videoCapa,
            href:        clienteSlug && caseSlug
              ? `/${clienteSlug}/${caseSlug}#${ancoraId}`
              : `/${caseSlug ?? ''}#${ancoraId}`,
            agenciaLogo: c.agencia?.logo ?? null,
            agenciaNome: c.agencia?.nome ?? null,
          })
        }
      }
    }
    // Agrupa por tema (ordem asc); dentro de cada tema, mais antigo primeiro
    // (esquerda) até o mais recente (direita).
    return entradas.sort((a, b) => a.ordemTema - b.ordemTema || a.data - b.data)
  }

  // marca / especialidade
  for (const c of cases) {
    const clienteSlug = c.cliente?.slug
    const caseSlug    = c.slug
    const sub         = subDoCase(c)
    const ordemSub    = sub?.ordem ?? 9999
    const capaPrincipal = c.imagem_timeline || c.imagem_capa
    if (capaPrincipal) {
      entradas.push({
        id:          `${c.id}-main`,
        label:       tipoResolvido === 'marca'
          ? (c.Data ? new Date(c.Data).getFullYear() : null)
          : (sub?.nome || ''),
        data:        c.Data ? new Date(c.Data) : new Date(0),
        nome:        c.titulo_timeline || c.titulo,
        capa:        capaPrincipal,
        href:        clienteSlug && caseSlug ? `/${clienteSlug}/${caseSlug}` : `/${caseSlug}`,
        clicavel:    c.clicavel !== 'não clicável',
        agenciaLogo: c.agencia?.logo ?? null,
        agenciaNome: c.agencia?.nome ?? null,
        ordemSub,
      })
    }
    for (const bloco of c.blocos ?? []) {
      if (bloco.__component === 'blocks.subtitulo' && bloco.timeline && bloco.timeline_data && bloco.visivel !== false) {
        const subtituloCapa = bloco.timeline_capa || c.imagem_capa
        if (!subtituloCapa) continue
        // A base do slug tem que ser o mesmo campo usado como id real do
        // elemento em CasePage.jsx (block.texto) — timeline_nome é só o
        // rótulo de exibição na timeline, não existe na página do case.
        const ancoraId = bloco.ancora_id || slugifyAncora(bloco.texto)
        entradas.push({
          id:          `${c.id}-sub-${bloco.id}`,
          label:       tipoResolvido === 'marca'
            ? new Date(bloco.timeline_data).getFullYear()
            : (sub?.nome || ''),
          data:        new Date(bloco.timeline_data),
          nome:        bloco.timeline_nome || bloco.texto,
          capa:        subtituloCapa,
          href:        clienteSlug && caseSlug
            ? `/${clienteSlug}/${caseSlug}#${ancoraId}`
            : `/${caseSlug}#${ancoraId}`,
          agenciaLogo: c.agencia?.logo ?? null,
          agenciaNome: c.agencia?.nome ?? null,
          ordemSub,
        })
      }
      if (bloco.__component === 'blocks.subcase' && bloco.visivel !== false) {
        const blocoCapa = bloco.imagem_timeline || bloco.imagem_capa
        if (!blocoCapa) continue
        const ancoraId = bloco.ancora_id || slugifyAncora(bloco.titulo_timeline || bloco.titulo)
        if (!ancoraId) continue
        const blocoData = bloco.Data ? new Date(bloco.Data) : (c.Data ? new Date(c.Data) : new Date(0))
        entradas.push({
          id:          `${c.id}-sub-${bloco.id}`,
          label:       tipoResolvido === 'marca'
            ? blocoData.getFullYear()
            : (sub?.nome || ''),
          data:        blocoData,
          nome:        bloco.titulo_timeline || bloco.titulo,
          capa:        blocoCapa,
          href:        clienteSlug && caseSlug
            ? `/${clienteSlug}/${caseSlug}#${ancoraId}`
            : `/${caseSlug}#${ancoraId}`,
          agenciaLogo: c.agencia?.logo ?? null,
          agenciaNome: c.agencia?.nome ?? null,
          ordemSub,
        })
      }
      if (bloco.__component === 'blocks.video' && bloco.ir_para_timeline && bloco.visivel !== false) {
        const videoCapa = bloco.imagem_timeline || bloco.capa
        if (!videoCapa) continue
        const ancoraId = bloco.ancora_id || slugifyAncora(bloco.titulo)
        if (!ancoraId) continue
        entradas.push({
          id:          `${c.id}-sub-${bloco.id}`,
          label:       tipoResolvido === 'marca'
            ? (c.Data ? new Date(c.Data).getFullYear() : null)
            : (sub?.nome || ''),
          data:        c.Data ? new Date(c.Data) : new Date(0),
          nome:        bloco.titulo,
          capa:        videoCapa,
          href:        clienteSlug && caseSlug
            ? `/${clienteSlug}/${caseSlug}#${ancoraId}`
            : `/${caseSlug}#${ancoraId}`,
          agenciaLogo: c.agencia?.logo ?? null,
          agenciaNome: c.agencia?.nome ?? null,
          ordemSub,
        })
      }
    }
  }
  // Para especialidade: agrupa por ordem da sub-especialidade, data desc dentro de cada grupo.
  // Para marca: ordena só por data desc.
  if (tipoResolvido === 'especialidade') {
    entradas.sort((a, b) => a.ordemSub - b.ordemSub || b.data - a.data)
  } else {
    entradas.sort((a, b) => b.data - a.data)
  }
  return entradas
}

/* ── grupos de labels ── */
function gruposDeLabels(entradas) {
  if (!entradas.length) return []
  const mapa = new Map()
  entradas.forEach((e, idx) => {
    const key = String(e.label ?? '')
    if (!mapa.has(key)) mapa.set(key, { label: key, indices: [] })
    mapa.get(key).indices.push(idx)
  })
  return Array.from(mapa.values()).filter(g => g.label)
}

/* ── Card ── */
// memo: trocar a marca do topo (ou liberar mais fotos) redesenhava os 180 cards
// no meio da rolagem, e a timeline engasgava.
const CaseCard = memo(function CaseCard({ entrada, idx, carousel, proporcaoNatural = false, maxImageHeight = null, navState = null, carregarImagem = true }) {
  const goTo = useGoTo()

  const cardStyle = proporcaoNatural
    ? { alignSelf: 'center', height: 'fit-content', background: 'transparent' }
    : carousel ? { height: alturaParaIdx(idx) } : undefined

  // aspectRatio reserva o espaço da imagem mesmo antes dela carregar (janela
  // de lazy loading) — sem isso o card colapsaria pra altura 0 até a hora
  // de baixar a imagem, causando pulo de layout quando ela finalmente entra
  // na janela visível.
  const { width: capaW, height: capaH } = entrada.capa ?? {}
  const imgStyle = proporcaoNatural
    ? {
        display: 'block',
        width: '100%',
        height: 'auto',
        maxHeight: maxImageHeight ? `${maxImageHeight}px` : '70vh',
        // "fill" esticava/distorcia: quando max-height limita a altura, a
        // largura (travada em 100%) não acompanha, e a caixa fica com uma
        // proporção diferente da imagem real. "contain" nunca corta nem
        // deforma — sempre respeita o crop/proporção original da imagem.
        objectFit: 'contain',
        aspectRatio: capaW && capaH ? `${capaW} / ${capaH}` : undefined,
      }
    : undefined

  const clickable = entrada.clicavel !== false
  return (
    <div
      className={['cliente-card', 'cliente-card--ativo', carousel ? 'cliente-card--carousel' : '', !clickable ? 'cliente-card--sem-link' : ''].join(' ')}
      style={cardStyle}
      data-idx={idx}
      onClick={clickable ? () => goTo(entrada.href, null, navState) : undefined}
    >
      {entrada.capa && (
        // Sem loading="lazy": o card fica posicionado via transform (não no
        // fluxo normal do documento), e o cálculo nativo do navegador pra
        // decidir "está perto da tela?" usa a posição no FLUXO, não a
        // posição visual real depois do transform — em telas estreitas
        // (mobile, com muitos cards numa fileira bem larga), isso podia
        // fazer a imagem nunca ser considerada "próxima" e nunca carregar.
        // O app já controla sozinho quando pedir a imagem (carregarImagem).
        <img src={carregarImagem ? capaUrl(entrada.capa) : undefined} alt={entrada.nome} className="cliente-card__img" style={imgStyle} />
      )}
      <div className="cliente-card__overlay">
        <h3 className="cliente-card__titulo">{entrada.nome}</h3>
      </div>
    </div>
  )
})

/* ── Timeline bar ── */
function TimelineBar({ labels, xRef, tiltDeltaRef, timelineTrackRef, usaCarrossel, onLabelClick, arrowRef, onArrowClick, eras, erasTrackRef }) {
  const isDragging = useRef(false)
  const dragStart  = useRef(0)

  useEffect(() => {
    if (!usaCarrossel) return
    const onMove = (e) => {
      if (!isDragging.current) return
      const delta = e.clientX - dragStart.current
      dragStart.current = e.clientX
      if (xRef?.current) xRef.current.x += delta
      if (tiltDeltaRef?.current != null) tiltDeltaRef.current = -delta * 4
    }
    const onUp = () => { isDragging.current = false }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
  }, [usaCarrossel, xRef, tiltDeltaRef])

  if (usaCarrossel) {
    return (
      <div
        className={`timeline timeline--carousel${eras?.length > 0 ? ' timeline--com-eras' : ''}`}
        onMouseDown={e => { isDragging.current = true; dragStart.current = e.clientX; e.preventDefault() }}
      >
        <div className="timeline__inner">
          {eras?.length > 0 && (
            <div className="timeline__eras-viewport">
              <div className="timeline__eras-track" ref={erasTrackRef}>
                {[0, 1, 2].map(setIdx => (
                  <div className="timeline__eras-set" key={setIdx}>
                    {eras.map((e, i) => (
                      <div key={i} className="timeline__era" style={{ left: `${e.pos}%` }}>{e.nome}</div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="timeline__ticks">
            {Array.from({ length: 120 }).map((_, i) => <div key={i} className="timeline__tick" />)}
          </div>
          <div className="timeline__labels-viewport">
            <div className="timeline__labels-track" ref={timelineTrackRef}>
              {[0, 1, 2].map(setIdx => (
                <div className="timeline__labels-set" key={setIdx}>
                  {labels.map((l, i) => (
                    <div
                      key={i}
                      className="timeline__label timeline__label--clicavel"
                      style={{ left: `${l.pos}%` }}
                      onClick={() => onLabelClick?.(l.cardIdx)}
                    >{l.label}</div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
        {/* Seta "mais à direita" — visibilidade controlada pelo tick via ref */}
        <button
          ref={arrowRef}
          className="timeline__next-arrow"
          // preventDefault no mousedown evita o foco nativo do botão — sem
          // isso, o navegador rola a página pra trazer o botão pra vista
          // (já que o layout usa transform em vez de scroll nativo, isso
          // bagunçava a posição de tudo)
          onMouseDown={e => { e.preventDefault(); e.stopPropagation() }}
          onClick={e => { e.stopPropagation(); onArrowClick?.(e) }}
          style={{ opacity: 0, pointerEvents: 'none' }}
        >&gt;</button>
      </div>
    )
  }

  return (
    <div className="timeline">
      <div className="timeline__inner">
        <div className="timeline__ticks">
          {Array.from({ length: 120 }).map((_, i) => <div key={i} className="timeline__tick" />)}
        </div>
        <div className="timeline__labels-static">
          {labels.map((l, i) => (
            <div key={i} className="timeline__label" style={{ left: `${l.pos}%` }}>{l.label}</div>
          ))}
        </div>
      </div>
    </div>
  )
}

/* ── Componente principal ── */
export default function CasesTimeline({
  conteudo,               // 'marca' | 'especialidade' | 'quarentaAnos' | 'unified'
  tipo,                   // retrocompat: 'cliente' | 'especialidade'
  slug,
  contexto = 'case',      // 'pagina' | 'case'
  tema     = 'claro',     // 'claro'  | 'escuro'
  proporcaoNatural = true,
  navState = null,
  entradasPre = null,     // p/ modo unified: entradas já montadas pela página
  anchorMap   = null,     // p/ modo unified: slug -> entry id (rolagem por âncora)
  marcasPorEspecialidade = null, // p/ modo unified: slug da especialidade -> slug da marca
  initialEntryId = null,  // p/ modo unified embutido: centra neste entry ao montar
}) {
  // Resolve tipo/conteudo
  const tipoResolvido = conteudo ?? (tipo === 'cliente' ? 'marca' : (tipo ?? 'marca'))

  const goTo = useGoTo()

  const [entradas, setEntradas] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [logo, setLogo]         = useState(null)
  // Marcas (logo + descrição) e a especialidade que está na tela agora.
  const [agencias, setAgencias] = useState(null)
  const [espVista, setEspVista] = useState(null)
  const espAtivaRef  = useRef(null)
  const entradasRef  = useRef([])

  const viewportRef      = useRef(null)
  const trackRef         = useRef(null)
  const timelineTrackRef = useRef(null)
  const erasTrackRef     = useRef(null)
  const xRef             = useRef({ x: 0 })
  const xTargetRef       = useRef(null)
  const firstSetCardsRef = useRef([])
  const oneSetRef        = useRef(0)
  const tiltDeltaRef     = useRef(0)
  const arrowRef         = useRef(null)
  const seenLabelsRef    = useRef(new Set())
  const labelsRef        = useRef([])
  const [labels, setLabels]   = useState([])
  const [vpHeight, setVpHeight] = useState(null)

  // Janela de lazy loading: só os cards visíveis + 20% de buffer pra cada
  // lado têm a imagem carregada; os demais só carregam quando entram nessa
  // janela (arrastando/scrollando). Uma vez carregado, o índice nunca sai
  // do set — evita recarregar/piscar imagem ao ir e voltar.
  const loadedIndicesRef = useRef(new Set())
  const [, setLoadedVersion] = useState(0) // só pra forçar re-render quando a janela muda

  // A faixa separada de "eras" saiu: no modo 40 anos o tema virou o próprio
  // label da régua (ver montarEntradas). Mantido vazio para o TimelineBar não
  // renderizar a régua de eras.
  const eras = []

  // Logo para contexto 'pagina' (não quarentaAnos)
  useEffect(() => {
    if (contexto === 'pagina' && tipoResolvido !== 'quarentaAnos') {
      apiGet('logo-site?populate=logo').then(setLogo)
    }
  }, [contexto, tipoResolvido])

  // Marcas, pro logo e pra descrição do topo. Sai da MESMA chamada cacheada
  // que o menu do site já faz (/api/menu-data) — nada de uma requisição só
  // pra isso.
  useEffect(() => {
    if (contexto !== 'pagina' || tipoResolvido === 'quarentaAnos') return
    let vivo = true
    fetchMenuData().then(d => { if (vivo && d) setAgencias(d.agencias ?? []) })
    return () => { vivo = false }
  }, [contexto, tipoResolvido])

  // O tick lê as entradas por ref: ele roda num efeito que não depende delas.
  useEffect(() => { entradasRef.current = entradas }, [entradas])

  // Qual especialidade manda no topo da página:
  // - na página de UMA especialidade, ela mesma, sempre (a página é dela);
  // - na timeline unificada, a que o tick viu liderando o viewport;
  // - antes do primeiro tick, a da primeira entrada — a timeline pode abrir
  //   no meio, vinda de uma âncora, e aí o tick corrige em seguida.
  const especialidadeFixa = tipoResolvido === 'especialidade' ? (slug ?? null) : null
  const espAtiva = especialidadeFixa ?? espVista ?? entradas[0]?.ancora ?? null

  // Mede a altura real do viewport para limitar imagens em proporcaoNatural
  useEffect(() => {
    if (!proporcaoNatural || !viewportRef.current) return
    const el = viewportRef.current
    setVpHeight(el.clientHeight)
    const ro = new ResizeObserver(entries => {
      setVpHeight(entries[0].contentRect.height)
    })
    ro.observe(el)
    return () => ro.disconnect()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [proporcaoNatural, entradas.length])

  // Aquece cache HTTP
  useEffect(() => {
    if (!slug || tipoResolvido === 'quarentaAnos') return
    try {
      const saved = JSON.parse(localStorage.getItem(`tv1-cases-${tipoResolvido}-${slug}`) ?? '[]')
      saved.forEach(url => { const img = new Image(); img.src = url })
    } catch {}
  }, [tipoResolvido, slug])

  // Fetch de dados
  useEffect(() => {
    // Modo unified: a página já montou as entradas, só repassa.
    if (tipoResolvido === 'unified') {
      if (entradasPre) {
        setEntradas(entradasPre)
        setCarregando(false)
      }
      return
    }
    if (tipoResolvido === 'quarentaAnos') {
      apiGet(
        'cases-quarenta-anos' +
        '?populate[imagem_capa]=true' +
        '&populate[imagem_timeline]=true' +
        '&populate[cliente]=true' +
        '&populate[agencia]=true' +
        '&populate[tema]=true' +
        '&populate[blocos][populate]=*' +
        '&sort=Data:desc' +
        '&pagination[limit]=100'
      ).then(data => {
        setEntradas(montarEntradas(data ?? [], 'quarentaAnos'))
        setCarregando(false)
      })
      return
    }

    if (!slug) { setCarregando(false); return }

    const filtro = tipoResolvido === 'especialidade'
      ? `filters[especialidade][slug][$eq]=${slug}`
      : `filters[cliente][slug][$eq]=${slug}`

    axios.get(
      `${STRAPI}/api/cases?${filtro}` +
      `&populate[cliente]=true` +
      `&populate[especialidade]=true` +
      `&populate[sub_especialidade][populate][especialidade]=true` +
      `&populate[imagem_capa]=true` +
      `&populate[imagem_timeline]=true` +
      `&populate[blocos][populate]=*` +
      `&sort=Data:desc`
    )
      .then(r => {
        const novas = montarEntradas(r.data.data ?? [], tipoResolvido, slug)
        setEntradas(novas)
        const urls = novas.map(e => mediaUrl(e.capa)).filter(Boolean)
        try { localStorage.setItem(`tv1-cases-${tipoResolvido}-${slug}`, JSON.stringify(urls)) } catch {}
      })
      .catch(() => {})
      .finally(() => setCarregando(false))
  }, [tipoResolvido, slug, entradasPre])

  // Mantém labelsRef em sincronia para o tick poder ler sem fechar sobre o state
  useEffect(() => {
    labelsRef.current = labels
    seenLabelsRef.current = new Set()
  }, [labels])

  const n            = entradas.length
  const usaCarrossel = n >= 4

  const handleNextArrow = () => {
    const container = viewportRef.current
    if (!container) return
    const fsc = firstSetCardsRef.current
    const vw = container.clientWidth
    const oneSet = oneSetRef.current
    // Acha o card mais próximo da borda direita que ainda ultrapassa o viewport.
    // Usa posição módulo (mesmo truque do tick) pra funcionar com qualquer
    // posição do carrossel infinito — sem depender de seenLabelsRef, que é
    // cumulativo e fica desatualizado quando a timeline abre centrada no meio.
    let bestIdx = -1
    let bestModLeft = Infinity
    for (let i = 0; i < fsc.length; i++) {
      const card = fsc[i]
      const modLeft  = ((card.offsetLeft + xRef.current.x) % oneSet + oneSet) % oneSet
      const modRight = modLeft + card.offsetWidth
      if (modRight > vw + 10 && modLeft < bestModLeft) {
        bestModLeft = modLeft
        bestIdx = i
      }
    }
    if (bestIdx >= 0) handleLabelClick(bestIdx)
  }

  const handleLabelClick = (cardIdx) => {
    const cards     = firstSetCardsRef.current
    const container = viewportRef.current
    if (!cards[cardIdx] || !container) return
    const cardCenter = cards[cardIdx].offsetLeft + cards[cardIdx].offsetWidth / 2
    const base    = container.clientWidth / 2 - oneSetRef.current - cardCenter
    const oneSet  = oneSetRef.current
    const cur     = xRef.current.x
    const options = [base, base + oneSet]
    xTargetRef.current = options.reduce((a, b) => Math.abs(b - cur) < Math.abs(a - cur) ? b : a)
  }

  // Posiciona o card na borda esquerda do viewport. Usado tanto no
  // carregamento da timeline unificada sem âncora (primeiro case mais novo
  // no canto esquerdo) quanto no clique nas labels da barra de timeline.
  const handleAlignLeft = (cardIdx, instant = false) => {
    const cards     = firstSetCardsRef.current
    const container = viewportRef.current
    if (!cards[cardIdx] || !container) return
    const cardLeft = cards[cardIdx].offsetLeft
    const base    = -oneSetRef.current - cardLeft
    const oneSet  = oneSetRef.current
    const cur     = xRef.current.x
    const options = [base, base + oneSet]
    const target  = options.reduce((a, b) => Math.abs(b - cur) < Math.abs(a - cur) ? b : a)
    if (instant) {
      // Só no carregamento da página — aplica direto, sem easing. O alvo
      // costuma estar bem longe da posição inicial (-oneSet), e o easing
      // de 10%/frame levava vários segundos pra acomodar, parecendo um
      // "scroll infinito" ao carregar a página.
      xRef.current.x = target
      xTargetRef.current = null
    } else {
      // Clique do usuário na label — mantém o scroll suave.
      xTargetRef.current = target
    }
  }

  // Modo unified: ouve eventos globais pra mover a timeline pra uma entrada
  // específica — centralizada (âncora clicada) ou alinhada à esquerda (load).
  useEffect(() => {
    if (tipoResolvido !== 'unified') return
    const idxOf = (entryId) => entradas.findIndex(en => en.id === entryId)
    const onScrollTo = (e) => {
      const idx = idxOf(e.detail?.entryId)
      if (idx >= 0) handleLabelClick(idx)
    }
    const onAlignLeft = (e) => {
      const idx = idxOf(e.detail?.entryId)
      if (idx >= 0) handleAlignLeft(idx, true) // instant — carregamento da página
    }
    window.addEventListener('cases-scroll-to', onScrollTo)
    window.addEventListener('cases-align-left', onAlignLeft)
    return () => {
      window.removeEventListener('cases-scroll-to', onScrollTo)
      window.removeEventListener('cases-align-left', onAlignLeft)
    }
  }, [tipoResolvido, entradas])

  useEffect(() => {
    if (!n) return
    const container = viewportRef.current
    const track     = usaCarrossel ? trackRef.current : viewportRef.current
    if (!container || !track) return

    // Uma volta do loop: distância entre um card e a cópia dele. scrollWidth / 3
    // não serve, porque falta o último espaço entre cards e o giro muda o valor
    // no meio do movimento; a timeline dava um pulo ao recomeçar.
    const medirVolta = () => {
      const [a, b] = [track.children[0], track.children[n]]
      return a && b ? b.offsetLeft - a.offsetLeft : track.scrollWidth / 3
    }
    const oneSet = usaCarrossel ? medirVolta() : 0
    xRef.current.x   = usaCarrossel ? -oneSet : 0
    xTargetRef.current = null
    tiltDeltaRef.current = 0
    let tilt = 0
    let raf

    // Enquanto o usuário não interage, o modo quarentaAnos reaplica a
    // centralização do primeiro card sempre que o layout for recalculado
    // (ver calcLabels) — sem isso, imagens/fontes carregando depois do
    // posicionamento inicial podiam deslocar os cards e o "1997" saía
    // do centro sem nunca ser corrigido de volta.
    let usuarioInteragiu = false

    // Drag com mouse
    let isDragging = false
    let dragStartX = 0
    let dragMoved  = false
    const onMouseDown  = (e) => { isDragging = true; dragMoved = false; dragStartX = e.clientX; usuarioInteragiu = true; container.style.cursor = 'grabbing' }
    const onMouseMove  = (e) => {
      if (!isDragging || !usaCarrossel) return
      const delta = e.clientX - dragStartX
      if (Math.abs(delta) > 3) dragMoved = true
      dragStartX = e.clientX
      xRef.current.x += delta
      tiltDeltaRef.current = -delta * 4
    }
    const onMouseUp = () => { isDragging = false; container.style.cursor = '' }
    const onClickCapture = (e) => { if (dragMoved) { e.stopPropagation(); dragMoved = false } }

    container.addEventListener('mousedown', onMouseDown)
    container.addEventListener('click', onClickCapture, true)
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)

    // Drag com touch (mobile)
    let touchStartX = 0
    let touchStartY = 0
    let touchDir    = null // 'h' | 'v' | null
    let touchMoved  = false
    const onTouchStart = (e) => {
      touchStartX = e.touches[0].clientX
      touchStartY = e.touches[0].clientY
      touchDir    = null
      touchMoved  = false
      usuarioInteragiu = true
    }
    const onTouchMove = (e) => {
      if (!usaCarrossel) return
      const dx = e.touches[0].clientX - touchStartX
      const dy = e.touches[0].clientY - touchStartY
      // Determina direcção na primeira vez
      if (!touchDir && (Math.abs(dx) > 4 || Math.abs(dy) > 4)) {
        touchDir = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v'
      }
      if (touchDir === 'v') return // gesto vertical → deixa a página scrollar
      if (touchDir === null) return // ainda a determinar direcção
      e.preventDefault()
      touchMoved = true
      touchStartX = e.touches[0].clientX
      touchStartY = e.touches[0].clientY
      xRef.current.x += dx
      tiltDeltaRef.current = -dx * 4
    }
    const onTouchEnd = (e) => {
      if (touchMoved) e.stopPropagation()
      touchMoved = false
      touchDir   = null
    }

    container.addEventListener('touchstart', onTouchStart, { passive: true })
    container.addEventListener('touchmove',  onTouchMove,  { passive: false })
    container.addEventListener('touchend',   onTouchEnd,   { passive: true })

    const cards = Array.from(track.querySelectorAll('.cliente-card'))
    if (usaCarrossel) {
      firstSetCardsRef.current = cards.slice(0, n)
      oneSetRef.current = oneSet
      // Se recebeu um entry pra centralizar ao montar (ex: timeline embutida
      // no case), aplica o alinhamento instantâneo logo aqui, quando os
      // firstSetCards já estão disponíveis — evita a race condition com eventos.
      if (initialEntryId && initialEntryId !== '') {
        const idx = entradas.findIndex(e => e.id === initialEntryId)
        if (idx >= 0 && cards[idx]) {
          const cardCenter = cards[idx].offsetLeft + cards[idx].offsetWidth / 2
          const base = container.clientWidth / 2 - oneSet - cardCenter
          xRef.current.x = base + oneSet  // pega a cópia do meio do loop
          xTargetRef.current = null
        }
      } else if (tipoResolvido === 'quarentaAnos' && cards[0]) {
        // Sem entry pra centralizar (carregamento padrão): alinha o
        // primeiro case (o mais antigo) na borda esquerda da tela.
        xRef.current.x = -oneSet - cards[0].offsetLeft
        xTargetRef.current = null
      }
    }

    // Acha o intervalo de índices (0..n-1) atualmente visível (parcial ou
    // totalmente) no viewport, dada a posição atual do carrossel.
    const intervaloVisivel = () => {
      const fsc = firstSetCardsRef.current
      const os  = oneSetRef.current
      const vw  = container.clientWidth
      let minVis = null, maxVis = null
      fsc.forEach((card, i) => {
        const left  = ((card.offsetLeft + xRef.current.x) % os + os) % os
        const right = left + card.offsetWidth
        if (right > -1 && left < vw + 1) {
          if (minVis === null || i < minVis) minVis = i
          if (maxVis === null || i > maxVis) maxVis = i
        }
      })
      return minVis === null ? null : [minVis, maxVis]
    }

    // Lazy loading: os cards visíveis carregam a imagem na hora (nunca
    // esperam surgir na tela — funciona como uma rede de segurança pra
    // garantir que o que já está sendo mostrado nunca fique em branco).
    const marcarVisiveisComoCarregados = () => {
      if (!usaCarrossel) return
      const intervalo = intervaloVisivel()
      if (!intervalo) return
      let mudou = false
      for (let i = intervalo[0]; i <= intervalo[1]; i++) {
        if (!loadedIndicesRef.current.has(i)) { loadedIndicesRef.current.add(i); mudou = true }
      }
      if (mudou) setLoadedVersion(v => v + 1)
    }
    marcarVisiveisComoCarregados()

    // Qual especialidade está na tela agora: a do card que lidera o viewport,
    // o mais à esquerda dos que estão dentro dele — o mesmo ponto em que a
    // timeline encosta o card ao clicar num rótulo da régua. Quando ela muda,
    // o topo troca de marca (logo + descrição).
    //
    // Mora aqui dentro, no tick, porque a posição do carrossel é transform
    // puro (não há scroll pra escutar), e só vira estado quando a
    // especialidade REALMENTE muda — senão seria um setState por frame.
    const atualizarMarcaDaSecao = () => {
      const fsc = firstSetCardsRef.current
      if (!fsc.length) return
      const os = oneSetRef.current || 1
      let lider = -1
      let menorLeft = Infinity
      for (let i = 0; i < fsc.length; i++) {
        // Mesma normalização do resto do tick: num loop infinito, a cópia que
        // interessa é a do módulo. Um card que já passou pela esquerda cai no
        // fim do intervalo, e por isso nunca ganha de quem está entrando.
        const left = usaCarrossel
          ? ((fsc[i].offsetLeft + xRef.current.x) % os + os) % os
          : fsc[i].offsetLeft + xRef.current.x
        if (left >= -1 && left < menorLeft) { menorLeft = left; lider = i }
      }
      const esp = entradasRef.current[lider]?.ancora
      if (!esp || esp === espAtivaRef.current) return
      espAtivaRef.current = esp
      setEspVista(esp)
    }

    // Continua carregando as próximas em segundo plano (não espera o
    // usuário arrastar até lá) — assim que as visíveis terminam, já puxa
    // pra frente e pra trás, um pouco de cada vez, até cobrir tudo. Isso
    // evita o "branco" de esperar a imagem aparecer só quando o card já
    // estava na tela.
    let backgroundTimer = null
    if (usaCarrossel && n > 0) {
      const intervaloInicial = intervaloVisivel()
      const centro = intervaloInicial ? Math.round((intervaloInicial[0] + intervaloInicial[1]) / 2) : 0
      let raio = 1
      const expandir = () => {
        let mudou = false
        const de  = Math.max(0, centro - raio)
        const ate = Math.min(n - 1, centro + raio)
        for (let i = de; i <= ate; i++) {
          if (!loadedIndicesRef.current.has(i)) { loadedIndicesRef.current.add(i); mudou = true }
        }
        if (mudou) setLoadedVersion(v => v + 1)
        raio += 2
        if (de > 0 || ate < n - 1) backgroundTimer = setTimeout(expandir, 120)
      }
      backgroundTimer = setTimeout(expandir, 120)
    }

    const calcLabels = () => {
      if (usaCarrossel && timelineTrackRef.current) {
        // Recalcula oneSet do estado atual do DOM — pode ter mudado depois que
        // imagens/fontes carregaram. Sem isso, posicionamento usa valor antigo
        // e os labels viram um amontoado em cima do "1997".
        const currentOneSet = medirVolta()
        oneSetRef.current = currentOneSet
        const sets = timelineTrackRef.current.querySelectorAll('.timeline__labels-set')
        sets.forEach(s => { s.style.width = `${currentOneSet}px` })
        if (erasTrackRef.current) {
          const erasSets = erasTrackRef.current.querySelectorAll('.timeline__eras-set')
          erasSets.forEach(s => { s.style.width = `${currentOneSet}px` })
        }
        const firstSetCards = cards.slice(0, n)

        // Reaplica o alinhamento à esquerda do primeiro card (quarentaAnos,
        // sem interação do usuário ainda) usando as medidas atuais — o
        // layout pode ter mudado desde o posicionamento inicial
        // (imagens/fontes carregando), deixando o "1997" deslocado sem correção.
        if (tipoResolvido === 'quarentaAnos' && !initialEntryId && !usuarioInteragiu && firstSetCards[0]) {
          xRef.current.x = -currentOneSet - firstSetCards[0].offsetLeft
          xTargetRef.current = null
        }

        const grupos = gruposDeLabels(entradas)
        // .timeline__labels-track começa mais pra direita que .cliente-track
        // (padding-left do .timeline__labels-viewport, que os cards não têm)
        // — sem compensar isso, os labels ficam sempre alguns px à direita
        // do card que deveriam centralizar. Os dois rects já refletem o
        // transform atual, então a diferença cancela o scroll e sobra só o
        // offset estrutural.
        const offsetPx = timelineTrackRef.current.getBoundingClientRect().left - track.getBoundingClientRect().left
        setLabels(grupos.map(g => {
          const card   = firstSetCards[g.indices[0]]
          const center = card ? card.offsetLeft + card.offsetWidth / 2 : 0
          return { label: g.label, pos: ((center - offsetPx) / currentOneSet) * 100, cardIdx: g.indices[0] }
        }))
      } else if (!usaCarrossel) {
        const grupos = gruposDeLabels(entradas)
        const timelineInner = container.closest('.cases-timeline')?.querySelector('.timeline__inner')
        const innerRect = timelineInner?.getBoundingClientRect()
        const allCards  = Array.from(container.querySelectorAll('.cliente-card'))
        setLabels(grupos.map(g => {
          const card = allCards[g.indices[0]]
          if (card && innerRect) {
            const cardRect = card.getBoundingClientRect()
            const center   = cardRect.left + cardRect.width / 2 - innerRect.left
            return { label: g.label, pos: Math.max(0, Math.min(100, (center / innerRect.width) * 100)) }
          }
          return { label: g.label, pos: ((g.indices[0] + 0.5) / n) * 100 }
        }))
      }
    }

    // Calcula agora e recalcula quando as imagens terminarem de carregar
    // (as imagens mudam as dimensões dos cards e deslocam os labels)
    calcLabels()
    const imgs = Array.from(track.querySelectorAll('img'))
    let loaded = 0
    const onImgLoad = () => { if (++loaded >= imgs.length) calcLabels() }
    imgs.forEach(img => {
      if (img.complete) { loaded++; if (loaded >= imgs.length) calcLabels() }
      else { img.addEventListener('load', onImgLoad, { once: true }); img.addEventListener('error', onImgLoad, { once: true }) }
    })

    // Refaz depois que as fontes terminam de carregar (a largura dos cards
    // muda quando a fonte custom substitui a fallback, e isso desloca os labels)
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => calcLabels())
    }

    // Refaz se o track mudar de tamanho por qualquer outro motivo (resize,
    // lazy-load de imagem solta, etc) — RAF amortiza disparos consecutivos
    let resizeRaf = 0
    const resizeObserver = new ResizeObserver(() => {
      cancelAnimationFrame(resizeRaf)
      resizeRaf = requestAnimationFrame(calcLabels)
    })
    resizeObserver.observe(track)

    const onWheel = (e) => {
      if (!usaCarrossel) return
      if (contexto === 'pagina' && tipoResolvido !== 'quarentaAnos') {
        // Página 100vh (cases): scroll vertical E horizontal movem a timeline
        e.preventDefault()
        const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
        xRef.current.x -= delta
        tiltDeltaRef.current = -delta * 4
        usuarioInteragiu = true
      } else {
        // quarentaAnos ou embutido: só scroll horizontal move a timeline
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
          e.preventDefault()
          xRef.current.x -= e.deltaX
          tiltDeltaRef.current = -e.deltaX * 4
          usuarioInteragiu = true
        }
      }
    }

    let frameCount = 0
    let giroAplicado = null
    const tick = () => {
      // A cada ~12 frames (uns 200ms) — não precisa checar toda hora,
      // arrastar/animar não move o suficiente pra mudar a janela frame a frame.
      if (++frameCount % 12 === 0) {
        marcarVisiveisComoCarregados()
        atualizarMarcaDaSecao()
      }
      if (xTargetRef.current !== null) {
        const diff = xTargetRef.current - xRef.current.x
        if (Math.abs(diff) < 1) { xRef.current.x = xTargetRef.current; xTargetRef.current = null }
        else {
          const move = diff * 0.1
          xRef.current.x += move
          // Clamp pro tilt animado não acumular em cliques rápidos
          tiltDeltaRef.current = Math.max(-30, Math.min(30, -move * 4))
        }
      }
      const targetTilt = Math.max(-GIRO_MAX, Math.min(GIRO_MAX, tiltDeltaRef.current * 0.55))
      tilt += (targetTilt - tilt) * 0.08
      tiltDeltaRef.current *= 0.91

      // Todas as medidas ANTES de qualquer escrita: intercalar as duas obriga
      // o navegador a recalcular a página uma vez por card, a cada quadro.
      const vw = container.clientWidth
      const faixa = container.clientHeight
      const medidas = cards.map(card => [card.offsetLeft, card.offsetWidth, card.offsetHeight])

      if (usaCarrossel) {
        const os = oneSetRef.current
        if (xRef.current.x < -2 * os) xRef.current.x += os
        if (xRef.current.x > 0)       xRef.current.x -= os
        track.style.transform = `translateX(${xRef.current.x}px)`
        if (timelineTrackRef.current) timelineTrackRef.current.style.transform = `translateX(${xRef.current.x}px)`
        if (erasTrackRef.current) erasTrackRef.current.style.transform = `translateX(${xRef.current.x}px)`
      }
      // Parado, o giro não muda: não há o que reescrever nos cards
      const giro = `perspective(${PERSPECTIVA}px) rotateY(${tilt.toFixed(3)}deg)`
      const girou = giro !== giroAplicado
      giroAplicado = giro
      cards.forEach((card, i) => {
        if (girou) card.style.transform = `${giro} scale(${escalaNoGiro(tilt, medidas[i][1], medidas[i][2], faixa).toFixed(4)})`
        // Marca cards 100% visíveis no viewport
        const left  = medidas[i][0] + xRef.current.x
        const right = left + medidas[i][1]
        const visivel = left >= -1 && right <= vw + 1
        card.classList.toggle('cliente-card--visivel', visivel)
      })

      // Seta ›: rastreia CARDS (não labels) — assim funciona mesmo com 1 único label.
      // Mostra quando algum card transborda o viewport à direita e ainda não todos foram vistos.
      if (arrowRef.current && usaCarrossel) {
        const fsc    = firstSetCardsRef.current
        const oneSet = oneSetRef.current
        let hasRight = false
        fsc.forEach((_, idx) => {
          // Normaliza (mod oneSet) pra achar a cópia certa do card num
          // carrossel em loop infinito — "+oneSet" cru só valia perto da
          // posição inicial de x.
          const left  = ((medidas[idx][0] + xRef.current.x) % oneSet + oneSet) % oneSet
          const right = left + medidas[idx][1]
          if (left >= -1 && right <= vw + 1) seenLabelsRef.current.add(idx)
          if (right > vw + 10) hasRight = true
        })
        const allSeen = seenLabelsRef.current.size >= fsc.length
        const show = hasRight && !allSeen
        arrowRef.current.style.opacity       = show ? '1' : '0'
        arrowRef.current.style.pointerEvents = show ? 'auto' : 'none'
      }
      raf = requestAnimationFrame(tick)
    }

    container.addEventListener('wheel', onWheel, { passive: false })
    raf = requestAnimationFrame(tick)

    return () => {
      container.removeEventListener('wheel', onWheel)
      container.removeEventListener('mousedown', onMouseDown)
      container.removeEventListener('click', onClickCapture, true)
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
      container.removeEventListener('touchstart', onTouchStart)
      container.removeEventListener('touchmove',  onTouchMove)
      container.removeEventListener('touchend',   onTouchEnd)
      cancelAnimationFrame(raf)
      cancelAnimationFrame(resizeRaf)
      resizeObserver.disconnect()
      clearTimeout(backgroundTimer)
    }
  }, [n, usaCarrossel, contexto, initialEntryId])

  if (carregando) return (
    <div className="cases-timeline cases-timeline--case" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div className="cliente-loading__spinner" />
    </div>
  )
  if (!n) return null

  const triplicadas = usaCarrossel
    ? [
        ...entradas.map((e, i) => ({ entrada: e, _key: `a-${e.id}`, _idx: i })),
        ...entradas.map((e, i) => ({ entrada: e, _key: `b-${e.id}`, _idx: i })),
        ...entradas.map((e, i) => ({ entrada: e, _key: `c-${e.id}`, _idx: i })),
      ]
    : entradas.map((e, i) => ({ entrada: e, _key: e.id, _idx: i }))

  // Marca da seção na tela: o logo troca o do site e a descrição aparece ao
  // lado. Enquanto as marcas não chegaram (ou a especialidade não tem marca),
  // os dois caem no comportamento de antes: logo tv1, sem descrição.
  const marcaAtiva = marcaDaEspecialidade(espAtiva, marcasPorEspecialidade, agencias)
  // O texto da marca é rich text no CMS (Markdown) — aqui ele chega já em HTML.
  // O markdownParaHtml cuida também do semViuvas: nem palavra curta no fim da
  // linha, nem palavra sozinha na última (o balance do CSS equilibra o tamanho
  // das linhas, mas não impede nem uma coisa nem outra).
  const textoMarca = marcaAtiva ? markdownParaHtml(textoDaMarca(marcaAtiva).texto) : ''

  const rootClass = [
    'cases-timeline',
    `cases-timeline--${contexto}`,
    tema === 'escuro' ? 'cases-timeline--escuro' : '',
  ].filter(Boolean).join(' ')

  return (
    <div className={rootClass}>

      {/* ── Header ── */}
      {tipoResolvido === 'quarentaAnos' && (
        <div className="cases-timeline__header">
          <h2 className="cases-timeline__titulo">
            Do www ao <span className="cases-timeline__titulo-historicos">Prompt com a IA</span>
          </h2>
        </div>
      )}
      {contexto === 'pagina' && tipoResolvido !== 'quarentaAnos' && (
        <div className={`cases-timeline__header cases-timeline__header--pagina${tipoResolvido === 'unified' ? ' cases-timeline__header--marcas' : ''}`}>
          {/* Logo da marca responsável pela especialidade que está na tela,
              caindo no logo do site quando ela não tem marca (ou é a própria
              tv1). O clique continua levando pra home nos dois casos — no
              desktop é a única saída da timeline.
              A `key` muda junto com a marca: é ela que faz o fade recomeçar
              na troca, sem precisar de estado de animação. */}
          {(marcaAtiva?.logo || logo?.logo) && (
            <button
              onClick={() => goTo('/')}
              style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
            >
              <img
                key={marcaAtiva?.slug ?? 'tv1'}
                src={mediaUrl(marcaAtiva?.logo ?? logo.logo)}
                alt={marcaAtiva?.nome ?? 'TV1'}
                className={`cases-timeline__logo${marcaAtiva ? ' cases-timeline__logo--marca' : ''}`}
                style={marcaAtiva ? medidasLogo(marcaAtiva) : undefined}
              />
            </button>
          )}

          {/* A descrição da marca, do outro lado do topo */}
          {textoMarca && (
            <div
              key={marcaAtiva?.slug}
              className="cases-timeline__marca-texto"
              dangerouslySetInnerHTML={{ __html: textoMarca }}
            />
          )}

          <MobileMenu logo={logo?.logo} logoFiltro="brightness(0)" />
        </div>
      )}

      {/* ── Cards ── */}
      {usaCarrossel ? (
        <div className="cliente-viewport" ref={viewportRef}>
          <div className="cliente-track" ref={trackRef}>
            {triplicadas.map(e => <CaseCard key={e._key} entrada={e.entrada} idx={e._idx} carousel proporcaoNatural={proporcaoNatural} maxImageHeight={vpHeight} navState={navState} carregarImagem={loadedIndicesRef.current.has(e._idx)} />)}
          </div>
        </div>
      ) : (
        <div className={`cliente-static cliente-static--${n}`} ref={viewportRef}>
          {triplicadas.map(e => <CaseCard key={e._key} entrada={e.entrada} idx={e._idx} carousel={false} proporcaoNatural={proporcaoNatural} maxImageHeight={vpHeight} navState={navState} />)}
        </div>
      )}

      {/* ── Timeline bar ── */}
      <TimelineBar
        labels={labels}
        xRef={xRef}
        tiltDeltaRef={tiltDeltaRef}
        timelineTrackRef={timelineTrackRef}
        usaCarrossel={usaCarrossel}
        onLabelClick={handleAlignLeft}
        arrowRef={arrowRef}
        onArrowClick={handleNextArrow}
        eras={eras}
        erasTrackRef={erasTrackRef}
      />

    </div>
  )
}
