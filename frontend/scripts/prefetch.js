/**
 * scripts/prefetch.js
 *
 * Roda após `vite build`.
 * Busca os dados da home no Strapi e injeta em dist/index.html:
 *   - window.__TV1_DATA__  → React usa como estado inicial (zero waterfall)
 *   - <link rel="preload"> → imagens críticas carregam em paralelo com o JS
 *   - <link rel="preconnect"> → TCP/TLS pro Strapi já aquece antes do JS
 */

import { readFileSync, writeFileSync } from 'fs'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const STRAPI = 'https://tv1-53ev.onrender.com'

async function get(path) {
  try {
    const res = await fetch(`${STRAPI}/api/${path}`, { signal: AbortSignal.timeout(20_000) })
    if (!res.ok) { console.warn(`  ⚠  ${path} → HTTP ${res.status}`); return null }
    return (await res.json()).data ?? null
  } catch (err) {
    console.warn(`  ⚠  ${path} → ${err.message}`)
    return null
  }
}

async function main() {
  console.log('\n⏳  Prefetching Strapi data...')

  // A Navegação carrega também o conteúdo da home (animação da headline e os
  // blocos de marcas e rodapé), que por serem mídia/componentes precisam de
  // populate explícito — sem eles a home nasceria sem esse conteúdo no primeiro
  // paint e só o buscaria depois, no fetch ao vivo.
  //
  // Só que enquanto o backend com esses campos não subir, a API responde 400
  // ("Invalid key ...") e o nav inteiro viria vazio — levando junto os links,
  // que são o essencial. Então tenta com os campos novos e, se falhar, repete
  // sem eles.
  // Mesmo populate que o backend usa no /api/menu-data. Antes esta query pedia
  // "imagem_hover" nominalmente, um campo que não existe mais no componente de
  // link: a API respondia 400 ("Invalid key imagem_hover at links") e o nav
  // vinha VAZIO em todo build — inclusive na query de fallback, que tinha o
  // mesmo problema. O site se virava buscando ao vivo depois, mas a home
  // nascia sem menu no primeiro paint, que é justamente o que este script
  // existe pra evitar.
  const NAV_LINKS = 'navigation?populate[links][populate][sublinks][populate]=*'
  const NAV_HOME  = NAV_LINKS +
    '&populate[contato_links]=true' +
    '&populate[home_animacao]=true&populate[home_marcas]=true&populate[home_rodape]=true'

  const [nav, logo, agencias, quarentaAnos, redes] = await Promise.all([
    get(NAV_HOME).then(d => d ?? get(NAV_LINKS)),
    get('logo-site?populate=logo'),
    get('agencias?populate=Logo&sort=posicao:asc'),
    get('quarenta-anos?populate=imagem'),
    get('redes-sociais?populate[redes][populate]=icone'),
  ])

  const data = { nav, logo, agencias, quarentaAnos, redes, ts: Date.now() }

  // ── Coleta URLs de imagens críticas ──────────────────────────────
  const imageUrls = new Set()
  const add = (obj) => obj?.url && imageUrls.add(obj.url.startsWith('http') ? obj.url : `${STRAPI}${obj.url}`)

  add(logo?.logo)
  add(quarentaAnos?.imagem)
  for (const ag of agencias ?? []) add(ag.Logo)
  for (const r of redes?.redes ?? []) add(r.icone)
  for (const link of nav?.links ?? []) {
    add(link.imagem_hover)
    for (const sub of link.sublinks ?? []) add(sub.imagem_hover)
  }

  // ── Monta as tags a injetar ───────────────────────────────────────
  const lines = [
    `  <link rel="preconnect" href="${STRAPI}" crossorigin>`,
    `  <link rel="dns-prefetch" href="${STRAPI}">`,
    ...[...imageUrls].map(url => `  <link rel="preload" as="image" href="${url}">`),
    `  <script>window.__TV1_DATA__=${JSON.stringify(data)};</script>`,
  ]

  // ── Injeta antes de </head> ───────────────────────────────────────
  const __dirname = dirname(fileURLToPath(import.meta.url))
  const indexPath = join(__dirname, '../dist/index.html')
  let html = readFileSync(indexPath, 'utf-8')
  // lastIndexOf, e não replace: o `replace` com string troca a PRIMEIRA
  // ocorrência, e basta um `</head>` escrito dentro de um comentário do
  // index.html pra injeção cair lá dentro — o resto do head vira comentário e
  // some do site (foi o que aconteceu com a tag do Cookiebot). O fechamento
  // que interessa é sempre o último.
  const fim = html.lastIndexOf('</head>')
  html = fim === -1
    ? html
    : html.slice(0, fim) + `${lines.join('\n')}\n` + html.slice(fim)
  writeFileSync(indexPath, html)

  console.log(`✅  Injetado: ${imageUrls.size} preloads de imagem + dados da home\n`)
}

main().catch(err => {
  console.warn('\n⚠️  Prefetch falhou — build continua sem dados injetados:', err.message, '\n')
})
