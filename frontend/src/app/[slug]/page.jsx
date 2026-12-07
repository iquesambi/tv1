import { notFound, redirect } from 'next/navigation'
import TimelinePage from '../../telas/TimelinePage.jsx'
import { getIndice, getTimelineDe } from '../../lib/conteudo.js'
import { meta } from '../../lib/seo.js'
import { Case, metaDoCase } from '../case.jsx'

// /:slug pode ser especialidade, cliente ou case sem cliente, nessa ordem
async function resolver(params) {
  const { slug } = await params
  const { especialidades, clientes, cases } = await getIndice()
  const especialidade = especialidades.find(e => e.slug === slug)
  if (especialidade) return { tipo: 'especialidade', slug, nome: especialidade.nome }
  const cliente = clientes.find(c => c.slug === slug)
  if (cliente) return { tipo: 'marca', slug, nome: cliente.nome }
  if (cases.some(c => !c.cliente && c.slug === slug)) return { tipo: 'case', slug }
  return { tipo: null, slug }
}

export async function generateStaticParams() {
  const { especialidades, clientes, cases } = await getIndice()
  const slugs = [...especialidades, ...clientes, ...cases.filter(c => !c.cliente)].map(x => x.slug)
  return [...new Set(slugs)].map(slug => ({ slug }))
}

export async function generateMetadata({ params }) {
  const { tipo, slug, nome } = await resolver(params)
  if (tipo === 'case') return metaDoCase(null, slug)
  if (tipo === 'especialidade') return meta({ titulo: nome, descricao: `Cases de ${nome} da TV1.`, caminho: `/cases/${slug}` })
  if (tipo === 'marca') return meta({ titulo: nome, descricao: `Cases da TV1 para ${nome}.`, caminho: `/${slug}` })
  notFound()
}

export default async function Page({ params }) {
  const { tipo, slug } = await resolver(params)
  if (!tipo) notFound()
  if (tipo === 'case') return <Case cliente={null} slug={slug} />

  // Cliente com um único case: não faz sentido uma timeline de 1 item só
  if (tipo === 'marca') {
    const doCliente = (await getIndice()).cases.filter(c => c.cliente === slug && !c.quarentaAnos)
    if (doCliente.length === 1) redirect(doCliente[0].href)
  }
  const entradas = await getTimelineDe(tipo, slug)
  if (!entradas.length) notFound()
  return <TimelinePage conteudo={tipo} slug={slug} entradas={entradas} />
}
