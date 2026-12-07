import Tela from '../../../telas/SejaClientePage.jsx'
import { getTextosFormularios } from '../../../lib/conteudo.js'
import { meta } from '../../../lib/seo.js'
import { textosDaPagina } from '../../../textosFormularios.js'

export const metadata = meta({ titulo: 'Seja cliente', caminho: '/contato/seja-cliente' })

export default async function Page() {
  const textos = await getTextosFormularios()
  return <Tela textos={textosDaPagina('seja_cliente', textos.seja_cliente)} />
}
