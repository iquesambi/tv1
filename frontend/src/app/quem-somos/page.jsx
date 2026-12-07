import Tela from '../../telas/QuemSomosPage.jsx'
import { getQuemSomos } from '../../lib/conteudo.js'
import { meta } from '../../lib/seo.js'

export async function generateMetadata() {
  const data = await getQuemSomos()
  return meta({ titulo: 'Quem somos', descricao: data?.abertura?.texto, caminho: '/quem-somos' })
}

export default async function Page() {
  return <Tela data={await getQuemSomos()} />
}
