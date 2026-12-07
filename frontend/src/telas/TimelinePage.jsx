'use client'
import { useEffect } from 'react'
import CasesTimeline from '../components/CasesTimeline.jsx'

// Timeline de um cliente (conteudo 'marca') ou de uma especialidade
export default function TimelinePage({ conteudo, slug, entradas }) {
  useEffect(() => {
    document.body.classList.add('scroll-locked')
    return () => document.body.classList.remove('scroll-locked')
  }, [])

  return <CasesTimeline conteudo={conteudo} slug={slug} entradas={entradas} contexto="pagina" tema="claro" />
}
