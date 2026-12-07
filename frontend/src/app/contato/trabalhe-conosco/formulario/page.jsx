import Tela from '../../../../telas/TrabalheFormularioPage.jsx'
import { getTextosFormularios } from '../../../../lib/conteudo.js'
import { meta } from '../../../../lib/seo.js'
import { textosDaPagina } from '../../../../textosFormularios.js'

export const metadata = meta({ titulo: 'Trabalhe conosco', caminho: '/contato/trabalhe-conosco/formulario' })

export default async function Page() {
  const textos = await getTextosFormularios()
  return <Tela textos={textosDaPagina('trabalhe_conosco', textos.trabalhe_conosco)} />
}
