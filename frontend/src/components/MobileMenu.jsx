'use client'
import { useState } from 'react'
import { useGoTo } from '../transition.jsx'
import { useMenuData } from '../menuData.jsx'
import { externalUrl, mediaUrl } from '../utils/strapi.js'
import { getContatoLinks } from '../utils/contato.js'
import './MobileMenu.css'


export default function MobileMenu({ logo, logoFiltro = 'brightness(0)' }) {
  const [aberto, setAberto] = useState(false)
  const { agencias, redes, nav } = useMenuData()
  const goTo = useGoTo()

  return (
    <>
      {/* Botão hamburguer */}
      <button
        className="mobile-menu__btn"
        onClick={() => setAberto(true)}
        aria-label="Menu"
      >
        <span />
        <span />
        <span />
      </button>

      {/* Overlay */}
      <div
        className={`mobile-menu__overlay ${aberto ? 'mobile-menu__overlay--aberto' : ''}`}
        onClick={() => setAberto(false)}
      >
        <div className="mobile-menu__inner" onClick={e => e.stopPropagation()}>

          {/* Header */}
          <div className="mobile-menu__header">
            <div
              className="mobile-menu__logo"
              onClick={() => { goTo('/'); setAberto(false) }}
              style={{ cursor: 'pointer' }}
            >
              {logo && <img src={mediaUrl(logo)} alt="TV1" style={{ filter: logoFiltro }} />}
            </div>
            <button className="mobile-menu__fechar" onClick={() => setAberto(false)}>✕</button>
          </div>

          {/* Nav */}
          {/* Mesma lista do CONTATO no desktop — nomes e destinos saem da
              Navegação no Strapi (ver utils/contato.js) */}
          <nav className="mobile-menu__nav">
            {getContatoLinks(nav).map((link, i) => (
              <button
                key={i}
                className="mobile-menu__nav-link"
                onClick={() => { goTo(link.url); setAberto(false) }}
              >
                {link.label}
              </button>
            ))}
          </nav>

          {/* Marcas */}
          <div className="mobile-menu__marcas">
            {agencias?.filter(a => a.logo).map((a, i) => (
              <a key={i} href={externalUrl(a.url_externa)} target={!a.url_externa?.startsWith('/') && a.abrir_nova_aba !== false ? '_blank' : undefined} rel={!a.url_externa?.startsWith('/') && a.abrir_nova_aba !== false ? 'noreferrer' : undefined} onClick={a.url_externa?.startsWith('/') ? (e) => { e.preventDefault(); goTo(a.url_externa); setAberto(false) } : undefined}>
                <img src={mediaUrl(a.logo)} alt={a.nome} />
              </a>
            ))}
          </div>

          {/* Redes */}
          <div className="mobile-menu__redes">
            {redes?.redes?.map((rede, i) => (
              <a key={i} href={externalUrl(rede.url)} target="_blank" rel="noreferrer">
                <img src={mediaUrl(rede.icone)} alt="" />
              </a>
            ))}
          </div>

        </div>
      </div>
    </>
  )
}
