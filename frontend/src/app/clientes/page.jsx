import Tela from '../../telas/ClientesGridPage.jsx'
import { getClientesGrid } from '../../lib/conteudo.js'
import { meta } from '../../lib/seo.js'

export async function generateMetadata() {
  const nomes = (await getClientesGrid()).map(c => c.nome).filter(Boolean)
  return meta({ titulo: 'Clientes', descricao: `Clientes da TV1: ${nomes.join(', ')}`, caminho: '/clientes' })
}

export default async function Page() {
  return <Tela clientes={await getClientesGrid()} />
}
