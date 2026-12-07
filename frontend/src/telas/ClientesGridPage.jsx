'use client'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useGoTo } from '../transition.jsx'
import { useMenuData } from '../menuData.jsx'
import { cloudinary, mediaUrl } from '../utils/strapi.js'
import PageHeader from '../components/PageHeader.jsx'
import './ClientesGridPage.css'

const BASE_ITEM_H = 72
const BASE_ROW_GAP = 56
const MIN_SCALE = 0.45


// Logo nunca aparece com mais de ~156px na tela, mas muitos vêm em
// resolução original de vários milhares de px (alguns com quase 200KB) —
// pede uma versão redimensionada e com formato/qualidade automáticos
// (webp/avif quando o navegador suporta) direto na URL do Cloudinary.
const LOGO_LARGURA = 320
const logoUrl = (obj) => cloudinary(obj, `w_${LOGO_LARGURA}`)

const LOGO_MAX_W = 156

function logoImgStyle(logo, escala = 1) {
  const aspect = (logo?.width && logo?.height) ? logo.width / logo.height : 1.8
  const scale  = Math.max(0.3, Math.min(3, escala || 1))
  if (aspect < 1) {
    const targetW = Math.round(75 * scale)
    const h = Math.min(Math.round(88 * scale), Math.round(targetW / aspect))
    return { height: h, width: targetW }
  }
  const t = Math.min(Math.max(aspect - 1, 0) / 2.5, 1)
  let h = Math.max(Math.round((44 - t * 10) * scale), aspect > 2.8 ? 26 : 21)
  let w = Math.round(h * aspect)
  if (w > LOGO_MAX_W) { w = LOGO_MAX_W; h = Math.round(w / aspect) }
  return { height: h, width: w }
}

export default function ClientesGridPage({ clientes }) {
  const { logo } = useMenuData()
  const [vh, setVh] = useState(900)
  const headerRef = useRef(null)
  const [headerH, setHeaderH] = useState(0)
  const goTo = useGoTo()

  useEffect(() => {
    document.body.classList.remove('scroll-locked')
  }, [])

  // Antes de pintar, pra grade já aparecer no tamanho certo
  useLayoutEffect(() => {
    const onResize = () => setVh(window.innerHeight)
    onResize()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  useLayoutEffect(() => {
    if (headerRef.current) setHeaderH(headerRef.current.getBoundingClientRect().height)
  }, [clientes, vh])

  const n = clientes.length
  const numRows = Math.max(1, Math.ceil(n / 7))
  const base    = Math.floor(n / numRows)
  const extra   = n % numRows
  const rows    = []
  let idx = 0
  for (let r = 0; r < numRows; r++) {
    const size = r < extra ? base + 1 : base
    rows.push(clientes.slice(idx, idx + size))
    idx += size
  }

  // Reduz o tamanho dos logos/espaçamento entre linhas pra caber tudo na
  // tela sem scroll, quando o número de linhas exige mais altura que a
  // disponível (header + paddings descontados).
  const disponivel  = Math.max(0, vh - headerH - 48)
  const alturaNatural = numRows * BASE_ITEM_H + (numRows - 1) * BASE_ROW_GAP
  const escalaLinha = headerH ? Math.max(MIN_SCALE, Math.min(1, disponivel / alturaNatural)) : 1
  const itemH  = Math.round(BASE_ITEM_H * escalaLinha)
  const rowGap = Math.round(BASE_ROW_GAP * escalaLinha)

  return (
    <div className="clientes-grid-page">
      <div ref={headerRef}>
        <PageHeader
          logoUrl={mediaUrl(logo?.logo)}
          onLogoClick={() => goTo('/')}
          mobileMenuLogo={logo?.logo}
        />
      </div>

      <main className="clientes-grid-main" style={{ '--row-gap': `${rowGap}px`, '--item-h': `${itemH}px` }}>
        {rows.map((row, r) => (
          <div key={r} className="clientes-grid-row">
            {row.map((c, j) => {
              const temCase = c.cases?.length > 0
              const inner = c.logo
                ? <img
                    src={logoUrl(c.logo)}
                    alt={c.nome}
                    style={{ ...logoImgStyle(c.logo, (c.escala_logo || 1) * 1.2 * escalaLinha), '--logo-escala-mobile': c.escala_logo_mobile || 1 }}
                  />
                : <span className="clientes-grid-fallback">{c.nome}</span>
              return temCase ? (
                <a key={j} href={`/${c.slug}`} className="clientes-grid-item" onClick={e => { e.preventDefault(); goTo(`/${c.slug}`) }}>
                  {inner}
                </a>
              ) : (
                <div key={j} className="clientes-grid-item clientes-grid-item--sem-case">
                  {inner}
                </div>
              )
            })}
          </div>
        ))}
      </main>

    </div>
  )
}
