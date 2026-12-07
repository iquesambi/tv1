import { getIndice } from '../../../lib/conteudo.js'
import { Case, metaDoCase } from '../../case.jsx'

export async function generateStaticParams() {
  return (await getIndice()).cases.filter(c => c.cliente).map(c => ({ slug: c.cliente, case: c.slug }))
}

export async function generateMetadata({ params }) {
  const { slug, case: caseSlug } = await params
  return metaDoCase(slug, caseSlug)
}

export default async function Page({ params }) {
  const { slug, case: caseSlug } = await params
  return <Case cliente={slug} slug={caseSlug} />
}
