import { getMenuData } from '../../lib/conteudo.js'
import { meta } from '../../lib/seo.js'

export async function generateMetadata() {
  const { nav, agencias } = await getMenuData()
  const frase = [nav.home_titulo ?? 'Marketing|para a era da', nav.home_titulo_destaque ?? 'experiência.']
    .join(' ').replaceAll('|', ' ')
  const marcas = agencias.map(a => a.nome).filter(Boolean).join(', ')
  return meta({ descricao: marcas ? `${frase} Nossas marcas: ${marcas}.` : frase, caminho: '/' })
}

export default function Page() { return null }
