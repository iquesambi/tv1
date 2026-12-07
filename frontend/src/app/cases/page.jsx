import Tela from '../../telas/CasesPage.jsx'
import { getCasesTimeline } from '../../lib/conteudo.js'
import { meta } from '../../lib/seo.js'

export const metadata = meta({ titulo: 'Cases', descricao: 'Os cases da TV1, por especialidade.', caminho: '/cases' })

export default async function Page() {
  return <Tela {...await getCasesTimeline()} />
}
