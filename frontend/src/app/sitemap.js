import { getIndice } from '../lib/conteudo.js'
import { SITE } from '../lib/seo.js'

const FIXAS = ['/', '/quem-somos', '/cases', '/clientes', '/pessoas', '/quarenta-anos', '/contato/seja-cliente', '/contato/outros-assuntos', '/contato/trabalhe-conosco/formulario']

export default async function sitemap() {
  const { clientes, cases } = await getIndice()
  // Só cliente com mais de um case tem página própria (ver [slug]/page.jsx)
  const comTimeline = clientes.filter(c => cases.filter(k => k.cliente === c.slug).length > 1)
  return [
    ...FIXAS.map(p => ({ url: SITE + p })),
    ...comTimeline.map(c => ({ url: `${SITE}/${c.slug}` })),
    ...cases.filter(c => c.clicavel).map(c => ({ url: SITE + c.href, lastModified: c.atualizado })),
  ]
}
