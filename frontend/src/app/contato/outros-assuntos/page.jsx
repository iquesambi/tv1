import Tela from '../../../telas/OutrosAssuntosPage.jsx'
import { getTextosFormularios } from '../../../lib/conteudo.js'
import { meta } from '../../../lib/seo.js'
import { textosDaPagina } from '../../../textosFormularios.js'

export const metadata = meta({ titulo: 'Fale com a gente', caminho: '/contato/outros-assuntos' })

export default async function Page() {
  const textos = await getTextosFormularios()
  return <Tela textos={textosDaPagina('outros_assuntos', textos.outros_assuntos)} />
}
