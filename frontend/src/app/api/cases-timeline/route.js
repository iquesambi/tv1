import { getCasesTimeline } from '../../../lib/conteudo.js'

// Lida pelo navegador (src/utils/casesCache.js). Estática, como as páginas.
export const dynamic = 'force-static'
export const revalidate = 60

export async function GET() {
  const { entradas, map } = await getCasesTimeline()
  return Response.json({ entradas, map })
}
