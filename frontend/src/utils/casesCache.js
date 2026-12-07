// Timeline unificada de /cases, usada fora dela: embutida em cada case e no
// submenu do menu. Fica fora do HTML das páginas (são ~100 KB) e vem uma vez
// por visita de /api/cases-timeline, deste mesmo site.
let cache = null
let promessa = null

export function prefetchCases() {
  promessa ??= fetch('/api/cases-timeline')
    .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
    .then(d => { cache = d })
    .catch(() => { promessa = null })
  return promessa
}

export const getCasesCache = () => cache

// Diz se uma âncora (slug de especialidade/sub) tem ao menos um case na
// timeline unificada, ou null se ainda não sabemos: aí quem chama decide.
export const casesAnchorDisponivel = (ancora) =>
  cache ? Boolean(cache.map[ancora]) : null
