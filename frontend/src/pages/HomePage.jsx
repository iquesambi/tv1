import { useEffect, useState } from 'react'
import Menu, { fetchMenuData } from '../components/Menu.jsx'
import { getContatoLinks } from '../utils/contato.js'
import NossasMarcas from '../components/NossasMarcas.jsx'
import RodapeHome from '../components/RodapeHome.jsx'

/**
 * A home: primeira dobra (o Menu em modo home, que ocupa a tela inteira),
 * o bloco das marcas e a faixa preta de rodapé.
 *
 * Até agora a home era só a primeira dobra e o scroll do body ficava travado;
 * com os blocos abaixo, ela passou a rolar como qualquer outra página (a trava
 * saiu do Menu.jsx).
 */

// Endereço da arte, válido enquanto o campo novo não é publicado no Strapi
// (Navegação → Home — Rodapé). Assim que for, o CMS manda.
const ENDERECO_PADRAO = 'R. João Ramalho, 1046 - Perdizes, São Paulo - SP,\nCEP: 05008-002'

// PLACEHOLDER: o CNPJ de verdade ainda não veio da TV1. Está zerado só pra
// linha existir e ficar visível no layout — TEM que ser trocado (aqui ou,
// melhor, no Strapi) antes de publicar, porque é justamente esse número que a
// Meta usa pra verificar que este é o site oficial.
const CNPJ_PADRAO = 'CNPJ 00.000.000/0001-00'

export default function HomePage() {
  // Mesmo ponto de partida do Menu: os dados embutidos em build time pelo
  // scripts/prefetch.js, pra primeira dobra e os blocos de baixo aparecerem
  // juntos. O Menu normaliza window.__TV1_DATA__ ao ser importado, então aqui
  // as agências já chegam com as chaves minúsculas.
  const [dados, setDados] = useState(() => window.__TV1_DATA__ ?? null)

  useEffect(() => {
    // fetchMenuData é uma chamada só, cacheada e compartilhada com o Menu —
    // montar os dois não dobra o tráfego.
    fetchMenuData().then(d => { if (d) setDados(d) })
  }, [])

  const nav         = dados?.nav
  const blocoMarcas = nav?.home_marcas ?? {}
  const blocoRodape = nav?.home_rodape ?? {}

  // Vazio conta como ligado, igual aos outros blocos do site
  const mostrarMarcas = blocoMarcas.mostrar !== false
  const mostrarRodape = blocoRodape.mostrar !== false

  return (
    <div className="home-page">
      <Menu isHome />

      {mostrarMarcas && (
        <NossasMarcas
          titulo={blocoMarcas.titulo}
          texto={blocoMarcas.texto}
          marcas={dados?.agencias}
        />
      )}

      {mostrarRodape && (
        <RodapeHome
          links={getContatoLinks(nav)}
          endereco={blocoRodape.endereco ?? ENDERECO_PADRAO}
          cnpj={blocoRodape.cnpj ?? CNPJ_PADRAO}
          redes={dados?.redes?.redes}
        />
      )}
    </div>
  )
}
