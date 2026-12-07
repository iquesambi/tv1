import { notFound } from 'next/navigation'
import { getCasePreview } from '../../lib/conteudo.js'
import { Case } from '../case.jsx'

// O next.config.mjs manda pra cá qualquer endereço com ?documentId=
export const metadata = { title: 'Preview', robots: { index: false, follow: false } }

export default async function Page({ searchParams }) {
  const { documentId, status, token } = await searchParams
  if (!documentId) notFound()
  const resultado = await getCasePreview({ documentId, status, token })
  if (!resultado?.data) notFound()
  const { cliente, slug } = resultado.data
  return <Case cliente={cliente?.slug ?? null} slug={slug} resultado={resultado} previewStatus={status ?? 'published'} />
}
