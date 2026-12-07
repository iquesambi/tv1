import { notFound } from 'next/navigation'
import CasePage from '../telas/CasePage.jsx'
import { getCase, getTimelineQuarentaAnos } from '../lib/conteudo.js'
import { meta } from '../lib/seo.js'

// Um case mora em /cliente/case, ou em /case quando não tem cliente
const hrefDe = (cliente, slug) => (cliente ? `/${cliente}/${slug}` : `/${slug}`)

export async function metaDoCase(cliente, slug) {
  const c = (await getCase(cliente, slug))?.data
  if (!c) notFound()
  return meta({ titulo: c.titulo, descricao: c.descricao, caminho: hrefDe(cliente, slug), imagem: c.imagem_capa })
}

export async function Case({ cliente, slug, resultado, previewStatus }) {
  const achado = resultado ?? await getCase(cliente, slug)
  if (!achado?.data) notFound()
  const timeline40 = achado.is40Anos ? await getTimelineQuarentaAnos() : null
  const href = hrefDe(cliente, slug)
  return <CasePage key={href} data={achado.data} href={href} timeline40={timeline40} previewStatus={previewStatus} />
}
