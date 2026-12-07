import Tela from '../../telas/QuarentaAnosPage.jsx'
import { getQuarentaAnos, getTimelineQuarentaAnos } from '../../lib/conteudo.js'
import { meta } from '../../lib/seo.js'

export async function generateMetadata() {
  const data = await getQuarentaAnos()
  return meta({ titulo: '40 anos', descricao: data?.descricao, caminho: '/quarenta-anos', imagem: data?.video_capa ?? data?.fotos?.[0] })
}

export default async function Page() {
  const [data, entradas] = await Promise.all([getQuarentaAnos(), getTimelineQuarentaAnos()])
  return <Tela data={data} entradas={entradas} />
}
