import Tela from '../../telas/PessoasPage.jsx'
import { getPessoas } from '../../lib/conteudo.js'
import { meta } from '../../lib/seo.js'

export const metadata = meta({ titulo: 'Pessoas', descricao: 'Quem faz a TV1.', caminho: '/pessoas' })

export default async function Page() {
  return <Tela equipe={await getPessoas()} />
}
