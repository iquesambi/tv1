'use client'
import { useEffect, useState } from 'react'
import './Carregando.css'

// Cobre a tela até as imagens que abrem a página chegarem. O conteúdo já está
// montado por baixo (e no HTML, pro Google).
export default function Carregando({ visivel }) {
  if (!visivel) return null
  return <div className="carregando"><div className="cliente-loading__spinner" /></div>
}

// true quando todas as urls carregaram (ou falharam), ou depois do limite
export function useImagensProntas(urls, limite) {
  const chave = urls.filter(Boolean).join('|')
  const [pronto, setPronto] = useState(!chave)
  useEffect(() => {
    if (!chave) return
    let vivo = true
    const concluir = () => { if (vivo) setPronto(true) }
    const t = setTimeout(concluir, limite)
    Promise.all(chave.split('|').map(url => new Promise(ok => {
      const img = new Image()
      img.onload = img.onerror = ok
      img.src = url
    }))).then(concluir)
    return () => { vivo = false; clearTimeout(t) }
  }, [chave, limite])
  return pronto
}
