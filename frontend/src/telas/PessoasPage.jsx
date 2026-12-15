'use client'
import { useEffect } from 'react'
import Menu from '../components/Menu.jsx'
import { useGoTo } from '../transition.jsx'
import Carregando, { useImagensProntas } from '../components/Carregando.jsx'
import PageHeader from '../components/PageHeader.jsx'
import { useMenuData } from '../menuData.jsx'
import { mediaUrl } from '../utils/strapi.js'
import './PessoasPage.css'


// O CMS aceita o enquadramento da foto em português; o CSS object-position
// só entende os termos em inglês. Traduz aqui pra não depender de quem
// preenche o campo lembrar de escrever em inglês.
const OBJECT_POSITION_MAP = {
  topo: 'top',
  base: 'bottom',
  centro: 'center',
  esquerda: 'left',
  direita: 'right',
}
const objectPositionFor = (valor) => {
  if (!valor) return 'center'
  const chave = valor.trim().toLowerCase()
  return OBJECT_POSITION_MAP[chave] ?? valor
}

export default function PessoasPage({ equipe }) {
  const { logo } = useMenuData()
  const goTo = useGoTo()
  // Espera só as fotos que abrem a página; o resto chega enquanto ela é lida
  const pronto = useImagensProntas(equipe.slice(0, 2).map(m => mediaUrl(m.foto)), 6000)

  useEffect(() => { document.body.classList.remove('scroll-locked') }, [])

  useEffect(() => {
    if (!pronto) return
    const hash = window.location.hash.slice(1)
    if (!hash) return
    const tentar = (n = 0) => {
      const el = document.getElementById(hash)
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' })
        const clearHash = () => history.replaceState(null, '', location.pathname)
        window.addEventListener('scroll', clearHash, { once: true })
      } else if (n < 10) setTimeout(() => tentar(n + 1), 150)
    }
    tentar()
  }, [equipe, pronto])

  const membros = equipe

  return (
    <div className="pessoas-page">
      <Carregando visivel={!pronto} />

      <PageHeader
        logoUrl={mediaUrl(logo?.logo)}
        onLogoClick={() => goTo('/')}
        mobileMenuLogo={logo?.logo}
      />

      <main className="pessoas-main">
        {membros.map((m, i) => {
          const primeiro = membros[0]
          const foto = m.foto || primeiro?.foto
          const bio  = m.bio  || primeiro?.bio
          return (
            <section
              key={i}
              id={m.slug}
              className="pessoa-bloco"
            >
              {foto && (
                <div className="pessoa-foto pessoa-foto--landscape">
                  <img src={mediaUrl(foto)} alt={m.nome} style={{ objectPosition: objectPositionFor(m.posicao_foto) }} />
                </div>
              )}
              <div className="pessoa-texto">
                <h2 className="pessoa-nome">
                  {(() => {
                    const partes = m.nome.split(' ')
                    const primeiro = partes[0]
                    const resto = partes.slice(1).join(' ')
                    // Se o resto é curto o suficiente para caber numa linha, força quebra
                    // após o primeiro nome. Se for longo (causaria 3ª linha), flui normal.
                    if (resto && resto.length <= 20) {
                      return <>{primeiro}<br />{resto}</>
                    }
                    return m.nome
                  })()}
                </h2>
                {m.cargo && <p className="pessoa-cargo">{m.cargo}</p>}
                {bio     && <p className="pessoa-bio">{bio}</p>}
              </div>
            </section>
          )
        })}
      </main>

      <Menu isHome footerHome />

    </div>
  )
}
