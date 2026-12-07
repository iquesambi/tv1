'use client'
import { useEffect } from 'react'
import CasesTimeline from '../components/CasesTimeline.jsx'
import { useHash } from '../navegacao.js'

/**
 * Página unificada de Cases. As entradas (uma por case/seção, com âncoras) já
 * vêm prontas do backend (backend/src/cases-timeline-cache.ts).
 *   map:    slug da âncora -> id da entrada
 *   marcas: especialidade -> marca responsável, pro topo trocar de logo e
 *           descrição conforme a seção na tela
 */
export default function CasesPage({ entradas, map, marcas }) {
  const hashAtual = useHash()

  useEffect(() => {
    document.body.classList.add('scroll-locked')
    return () => document.body.classList.remove('scroll-locked')
  }, [])

  // Posiciona a timeline ao montar e quando o hash muda.
  // Tenta repetidamente até a timeline ter os cards montados.
  useEffect(() => {
    if (!hashAtual) return
    const hash = hashAtual.valor.slice(1)
    const targetId = hash ? map[hash] : entradas[0]?.id
    if (!targetId) return
    let tentativas = 0
    const tentar = () => {
      const card = document.querySelector('.cliente-card')
      if (card) {
        window.dispatchEvent(new CustomEvent('cases-align-left', { detail: { entryId: targetId } }))
        if (hash) {
          const limparHash = { once: true }
          const clearHash = () => history.replaceState(null, '', location.pathname)
          window.addEventListener('wheel', clearHash, limparHash)
          window.addEventListener('touchstart', clearHash, limparHash)
        }
        return
      }
      if (++tentativas < 30) setTimeout(tentar, 100)
    }
    tentar()
  }, [hashAtual, entradas, map])

  return (
    <CasesTimeline
      conteudo="unified"
      contexto="pagina"
      tema="claro"
      entradas={entradas}
      marcasPorEspecialidade={marcas}
    />
  )
}
