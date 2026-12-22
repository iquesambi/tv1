import 'server-only'
import { cache } from 'react'
import { STRAPI } from '../utils/strapi.js'
import { montarEntradas } from '../utils/entradas.js'

/**
 * Todo o conteúdo do Strapi que as páginas usam, buscado no servidor.
 *
 * As páginas são estáticas e se renovam na hora em que o Strapi chama
 * /api/revalidate, ou sozinhas a cada REVALIDAR segundos, por garantia. Não
 * baixe esse tempo: cada busca acorda o Strapi, e a Vercel cobra a memória
 * dele enquanto está ligado (com 60 s, ele não dormia nunca). Se o Strapi
 * falhar, a busca lança erro de propósito: o Next mantém no ar a última versão
 * boa da página, em vez de publicar uma vazia.
 */
const REVALIDAR = 24 * 60 * 60

// Mídia do Strapi traz formatos, hash e metadados que ninguém usa, e tudo que
// chega às telas viaja no HTML.
function enxugar(v) {
  if (Array.isArray(v)) return v.map(enxugar)
  if (!v || typeof v !== 'object') return v
  if (v.url && v.mime) return { id: v.id, url: v.url, width: v.width, height: v.height }
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enxugar(x)]))
}

async function requisitar(path, opcoes) {
  const url = `${STRAPI}/api/${path}`
  const tentar = () => fetch(url, { signal: AbortSignal.timeout(30_000), ...opcoes })
  let res = await tentar().catch(() => null)
  if (!res || res.status >= 500) res = await tentar()
  return res
}

async function buscarResposta(path, { aceitar = [404] } = {}) {
  const res = await requisitar(path, { next: { revalidate: REVALIDAR, tags: ['strapi'] } })
  if (aceitar.includes(res.status)) return { data: null }
  if (!res.ok) throw new Error(`Strapi ${path.split('?')[0]}: HTTP ${res.status}`)
  return res.json()
}
const buscar = async (path, opcoes) => enxugar((await buscarResposta(path, opcoes)).data ?? null)

// O Strapi devolve no máximo 100 itens por página
async function buscarTodos(path) {
  const itens = []
  for (let pagina = 1, total = 1; pagina <= total; pagina++) {
    const { data, meta } = await buscarResposta(`${path}&pagination[pageSize]=100&pagination[page]=${pagina}`)
    itens.push(...enxugar(data ?? []))
    total = meta?.pagination?.pageCount ?? 1
  }
  return itens
}

export const getMenuData = cache(async () => {
  const d = await buscar('menu-data')
  if (!d?.nav) throw new Error('Strapi menu-data: vazio')
  return {
    nav: d.nav, logo: d.logo, redes: d.redes, quarentaAnos: d.quarentaAnos,
    // Agência vem do Strapi com campos maiúsculos; as telas esperam minúsculos
    agencias: (d.agencias ?? []).map(({ Logo, Nome, Slug, ...a }) => ({
      ...a, logo: Logo ?? a.logo, nome: Nome ?? a.nome, slug: Slug ?? a.slug,
    })),
  }
})

export const getCasesTimeline = cache(async () => {
  const d = await buscar('cases-timeline')
  if (!d) throw new Error('Strapi cases-timeline: vazio')
  return { entradas: d.entradas ?? [], map: d.map ?? {}, marcas: d.marcas ?? {} }
})

export const getClientesGrid = async () => (await buscar('clientes-grid')) ?? []
export const getPessoas = () => buscarTodos('pessoas?filters[ativo][$eq]=true&populate=foto&sort=ordem')
export const getTextosFormularios = async () => (await buscar('textos-formularios?populate=*')) ?? {}

// A foto pede `populate=*` em vez de nomear cada campo: um campo nomeado que o
// Strapi ainda não conhece devolve 400. Pelo mesmo motivo, se a busca com o
// bloco das marcas falhar com 400, repete sem ele.
const QS_BLOCOS =
  'quem-somos?populate[abertura]=true&populate[foto][populate]=*' +
  '&populate[da_era]=true&populate[content_driven]=true'
export const getQuemSomos = cache(async () =>
  (await buscar(QS_BLOCOS + '&populate[marcas]=true', { aceitar: [400, 404] })) ?? buscar(QS_BLOCOS))

export const getQuarentaAnos = cache(() =>
  buscar('quarenta-anos?populate[imagem]=true&populate[video_capa]=true&populate[fotos]=true'))

export const getTimelineQuarentaAnos = async () => montarEntradas(await buscarTodos(
  'cases-quarenta-anos?populate[imagem_capa]=true&populate[imagem_timeline]=true&populate[cliente]=true' +
  '&populate[agencia]=true&populate[tema]=true&populate[blocos][populate]=*&sort=Data:desc'
), 'quarentaAnos')

// tipo: 'marca' (cases de um cliente) | 'especialidade'
export const getTimelineDe = cache(async (tipo, slug) => montarEntradas(await buscarTodos(
  `cases?filters[${tipo === 'marca' ? 'cliente' : 'especialidade'}][slug][$eq]=${encodeURIComponent(slug)}` +
  '&populate[cliente]=true&populate[especialidade]=true&populate[sub_especialidade][populate][especialidade]=true' +
  '&populate[imagem_capa]=true&populate[imagem_timeline]=true&populate[blocos][populate]=*&sort=Data:desc'
), tipo, slug))

// { data, is40Anos } ou null
export const getCase = cache((cliente, slug) => buscar(
  `case-detail?slug=${encodeURIComponent(slug)}${cliente ? `&cliente=${encodeURIComponent(cliente)}` : ''}`))

export async function getCasePreview({ documentId, status, token }) {
  const query = new URLSearchParams({ documentId, status: status ?? '', token: token ?? '' })
  const res = await requisitar(`case-preview?${query}`, { cache: 'no-store' })
  return res.ok ? enxugar((await res.json()).data) : null
}

// Tudo que tem endereço próprio: decide o que é cada /:slug, quais páginas
// nascem prontas no build e o que entra no sitemap.
export const getIndice = cache(async () => {
  const CASE = 'fields[0]=slug&fields[1]=updatedAt&fields[2]=clicavel&populate[cliente][fields][0]=slug'
  const [especialidades, clientes, cases, cases40] = await Promise.all([
    buscarTodos('especialidades?fields[0]=slug&fields[1]=nome'),
    buscarTodos('clientes?fields[0]=slug&fields[1]=nome'),
    buscarTodos(`cases?${CASE}`),
    buscarTodos(`cases-quarenta-anos?${CASE}`),
  ])
  return {
    especialidades: especialidades.filter(e => e.slug),
    clientes: clientes.filter(c => c.slug),
    cases: [...cases, ...cases40.map(c => ({ ...c, quarentaAnos: true }))].filter(c => c.slug).map(c => ({
      slug: c.slug,
      quarentaAnos: Boolean(c.quarentaAnos),
      cliente: c.cliente?.slug ?? null,
      href: c.cliente?.slug ? `/${c.cliente.slug}/${c.slug}` : `/${c.slug}`,
      atualizado: c.updatedAt,
      clicavel: c.clicavel !== 'não clicável',
    })),
  }
})
