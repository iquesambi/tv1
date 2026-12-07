/**
 * Entradas (cards) da timeline de um cliente, de uma especialidade ou dos 40
 * anos, a partir dos cases do Strapi. A da /cases já vem montada do backend.
 */

// Quando o CMS não preenche ancora_id, deriva um a partir do título — sem
// isso o bloco (subcase/vídeo) nunca ganhava uma entrada na timeline,
// mesmo com capa e tudo mais preenchido. Mesma função existe em
// CasePage.jsx pra gerar o id real do elemento — precisa bater com esta.
function slugifyAncora(texto) {
  if (!texto) return ''
  return String(texto)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

// Só o que o card usa: data e ordem servem apenas pra ordenar.
const prontas = (entradas) =>
  entradas.map(({ id, label, nome, capa, href, clicavel }) => ({ id, label, nome, capa, href, clicavel }))

/* ── monta entradas ── */
// Os anos saem em UTC: as datas do CMS não têm hora, e no fuso do Brasil um
// case de 1º de janeiro cairia no ano anterior.
// `slug` é a especialidade da página (só usado no modo 'especialidade').
export function montarEntradas(cases, tipoResolvido, slug = null) {
  const entradas = []
  // especialidade/sub viraram relações múltiplas — helpers pra normalizar.
  const subDoCase = (c) => {
    const subs = Array.isArray(c.sub_especialidade) ? c.sub_especialidade : (c.sub_especialidade ? [c.sub_especialidade] : [])
    if (tipoResolvido === 'especialidade' && slug) {
      return subs.find(s => s?.especialidade?.slug === slug) || subs[0] || null
    }
    return subs[0] || null
  }

  if (tipoResolvido === 'quarentaAnos') {
    for (const c of cases) {
      const clienteSlug = c.cliente?.slug
      const caseSlug    = c.slug
      const imgTimeline = c.imagem_timeline || c.imagem_capa
      // O label da timeline de 40 anos agora é o TEMA do case (não o ano) —
      // os cases são agrupados/ordenados por tema (ver ordem no CMS).
      const temaNome  = c.tema?.nome || ''
      const ordemTema = c.tema?.ordem ?? 9999
      if (imgTimeline) {
        entradas.push({
          id:          `${c.id}-main`,
          label:       temaNome,
          ordemTema,
          data:        c.Data ? new Date(c.Data) : new Date(0),
          nome:        c.titulo_timeline || c.titulo || '',
          capa:        imgTimeline,
          href:        clienteSlug && caseSlug ? `/${clienteSlug}/${caseSlug}` : `/${caseSlug ?? ''}`,
          clicavel:    c.clicavel !== 'não clicável',
        })
      }
      for (const bloco of c.blocos ?? []) {
        const blocoCapa = bloco.imagem_timeline || bloco.imagem_capa
        const blocoData = bloco.Data || c.Data
        if (bloco.__component === 'blocks.subcase' && blocoCapa && bloco.visivel !== false) {
          const ancoraId = bloco.ancora_id || slugifyAncora(bloco.titulo_timeline || bloco.titulo)
          if (!ancoraId) continue
          entradas.push({
            id:          `${c.id}-${ancoraId}`,
            label:       temaNome,
            ordemTema,
            data:        blocoData ? new Date(blocoData) : new Date(0),
            nome:        bloco.titulo_timeline || bloco.titulo || '',
            capa:        blocoCapa,
            href:        clienteSlug && caseSlug
              ? `/${clienteSlug}/${caseSlug}#${ancoraId}`
              : `/${caseSlug ?? ''}#${ancoraId}`,
          })
        }
        if (bloco.__component === 'blocks.video' && bloco.ir_para_timeline && bloco.visivel !== false) {
          const videoCapa = bloco.imagem_timeline || bloco.capa
          if (!videoCapa) continue
          const ancoraId = bloco.ancora_id || slugifyAncora(bloco.titulo)
          if (!ancoraId) continue
          entradas.push({
            id:          `${c.id}-${ancoraId}`,
            label:       temaNome,
            ordemTema,
            data:        c.Data ? new Date(c.Data) : new Date(0),
            nome:        bloco.titulo || '',
            capa:        videoCapa,
            href:        clienteSlug && caseSlug
              ? `/${clienteSlug}/${caseSlug}#${ancoraId}`
              : `/${caseSlug ?? ''}#${ancoraId}`,
          })
        }
      }
    }
    // Agrupa por tema (ordem asc); dentro de cada tema, mais antigo primeiro
    // (esquerda) até o mais recente (direita).
    return prontas(entradas.sort((a, b) => a.ordemTema - b.ordemTema || a.data - b.data))
  }

  // marca / especialidade
  for (const c of cases) {
    const clienteSlug = c.cliente?.slug
    const caseSlug    = c.slug
    const sub         = subDoCase(c)
    const ordemSub    = sub?.ordem ?? 9999
    const capaPrincipal = c.imagem_timeline || c.imagem_capa
    if (capaPrincipal) {
      entradas.push({
        id:          `${c.id}-main`,
        label:       tipoResolvido === 'marca'
          ? (c.Data ? new Date(c.Data).getUTCFullYear() : null)
          : (sub?.nome || ''),
        data:        c.Data ? new Date(c.Data) : new Date(0),
        nome:        c.titulo_timeline || c.titulo,
        capa:        capaPrincipal,
        href:        clienteSlug && caseSlug ? `/${clienteSlug}/${caseSlug}` : `/${caseSlug}`,
        clicavel:    c.clicavel !== 'não clicável',
        ordemSub,
      })
    }
    for (const bloco of c.blocos ?? []) {
      if (bloco.__component === 'blocks.subtitulo' && bloco.timeline && bloco.timeline_data && bloco.visivel !== false) {
        const subtituloCapa = bloco.timeline_capa || c.imagem_capa
        if (!subtituloCapa) continue
        // A base do slug tem que ser o mesmo campo usado como id real do
        // elemento em CasePage.jsx (block.texto) — timeline_nome é só o
        // rótulo de exibição na timeline, não existe na página do case.
        const ancoraId = bloco.ancora_id || slugifyAncora(bloco.texto)
        entradas.push({
          id:          `${c.id}-sub-${bloco.id}`,
          label:       tipoResolvido === 'marca'
            ? new Date(bloco.timeline_data).getUTCFullYear()
            : (sub?.nome || ''),
          data:        new Date(bloco.timeline_data),
          nome:        bloco.timeline_nome || bloco.texto,
          capa:        subtituloCapa,
          href:        clienteSlug && caseSlug
            ? `/${clienteSlug}/${caseSlug}#${ancoraId}`
            : `/${caseSlug}#${ancoraId}`,
          ordemSub,
        })
      }
      if (bloco.__component === 'blocks.subcase' && bloco.visivel !== false) {
        const blocoCapa = bloco.imagem_timeline || bloco.imagem_capa
        if (!blocoCapa) continue
        const ancoraId = bloco.ancora_id || slugifyAncora(bloco.titulo_timeline || bloco.titulo)
        if (!ancoraId) continue
        const blocoData = bloco.Data ? new Date(bloco.Data) : (c.Data ? new Date(c.Data) : new Date(0))
        entradas.push({
          id:          `${c.id}-sub-${bloco.id}`,
          label:       tipoResolvido === 'marca'
            ? blocoData.getUTCFullYear()
            : (sub?.nome || ''),
          data:        blocoData,
          nome:        bloco.titulo_timeline || bloco.titulo,
          capa:        blocoCapa,
          href:        clienteSlug && caseSlug
            ? `/${clienteSlug}/${caseSlug}#${ancoraId}`
            : `/${caseSlug}#${ancoraId}`,
          ordemSub,
        })
      }
      if (bloco.__component === 'blocks.video' && bloco.ir_para_timeline && bloco.visivel !== false) {
        const videoCapa = bloco.imagem_timeline || bloco.capa
        if (!videoCapa) continue
        const ancoraId = bloco.ancora_id || slugifyAncora(bloco.titulo)
        if (!ancoraId) continue
        entradas.push({
          id:          `${c.id}-sub-${bloco.id}`,
          label:       tipoResolvido === 'marca'
            ? (c.Data ? new Date(c.Data).getUTCFullYear() : null)
            : (sub?.nome || ''),
          data:        c.Data ? new Date(c.Data) : new Date(0),
          nome:        bloco.titulo,
          capa:        videoCapa,
          href:        clienteSlug && caseSlug
            ? `/${clienteSlug}/${caseSlug}#${ancoraId}`
            : `/${caseSlug}#${ancoraId}`,
          ordemSub,
        })
      }
    }
  }
  // Para especialidade: agrupa por ordem da sub-especialidade, data desc dentro de cada grupo.
  // Para marca: ordena só por data desc.
  if (tipoResolvido === 'especialidade') {
    entradas.sort((a, b) => a.ordemSub - b.ordemSub || b.data - a.data)
  } else {
    entradas.sort((a, b) => b.data - a.data)
  }
  return prontas(entradas)
}
