import { notFound } from 'next/navigation'
import TimelinePage from '../../../telas/TimelinePage.jsx'
import { getIndice, getTimelineDe } from '../../../lib/conteudo.js'
import { meta } from '../../../lib/seo.js'

const achar = async (params) => {
  const { especialidade: slug } = await params
  return (await getIndice()).especialidades.find(e => e.slug === slug)
}

export async function generateStaticParams() {
  return (await getIndice()).especialidades.map(e => ({ especialidade: e.slug }))
}

export async function generateMetadata({ params }) {
  const esp = await achar(params)
  if (!esp) notFound()
  return meta({ titulo: esp.nome, descricao: `Cases de ${esp.nome} da TV1.`, caminho: `/cases/${esp.slug}` })
}

export default async function Page({ params }) {
  const esp = await achar(params)
  const entradas = esp ? await getTimelineDe('especialidade', esp.slug) : []
  if (!entradas.length) notFound()
  return <TimelinePage conteudo="especialidade" slug={esp.slug} entradas={entradas} />
}
