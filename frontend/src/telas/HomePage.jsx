'use client'
import Menu from '../components/Menu.jsx'
import { useMenuData } from '../menuData.jsx'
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

// O CNPJ da TV1, igual ao endereço acima: vale enquanto o campo do Strapi
// (Navegação → Home — Rodapé) não é preenchido. É este número que a Meta usa
// pra verificar que este é o site oficial, então ele não pode sair da home.
const CNPJ_PADRAO = 'CNPJ 55.799.357/0001-73'

export default function HomePage() {
  const { nav, agencias, redes } = useMenuData()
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
          marcas={agencias}
          clicaveis
        />
      )}

      {mostrarRodape && (
        <RodapeHome
          links={getContatoLinks(nav)}
          endereco={blocoRodape.endereco ?? ENDERECO_PADRAO}
          cnpj={blocoRodape.cnpj ?? CNPJ_PADRAO}
          redes={redes?.redes}
        />
      )}
    </div>
  )
}
