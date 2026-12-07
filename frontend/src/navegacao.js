'use client'
import { useCallback, useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'

// O Next não avisa quando só a âncora muda (/cases#a → /cases#b), e as páginas
// de cases dependem disso pra se reposicionar.
const EVENTO = 'tv1:hash'
const EVENTOS = ['hashchange', 'popstate', EVENTO]

// null até ler o endereço; depois { valor: '#ancora' }. É um objeto novo a cada
// navegação de propósito: clicar de novo na mesma âncora tem que reposicionar.
// As páginas limpam a âncora do endereço com replaceState quando a pessoa rola,
// e isso não conta como navegação.
export function useHash() {
  const [hash, setHash] = useState(null)
  useEffect(() => {
    const ler = () => setHash({ valor: window.location.hash })
    ler()
    EVENTOS.forEach(e => window.addEventListener(e, ler))
    return () => EVENTOS.forEach(e => window.removeEventListener(e, ler))
  }, [])
  return hash
}

// `pendente` fica true até a página nova estar na tela.
export function useNavegar() {
  const router = useRouter()
  const [pendente, startTransition] = useTransition()

  const navegar = useCallback((path) => {
    const destino = new URL(path, window.location.href)
    if (destino.origin !== window.location.origin) { window.location.assign(destino); return }
    if (destino.pathname === window.location.pathname && destino.search === window.location.search) {
      window.history.pushState(null, '', destino)
      window.dispatchEvent(new Event(EVENTO))
      return
    }
    // scroll: false porque cada página cuida da própria posição e âncora
    startTransition(() => router.push(path, { scroll: false }))
  }, [router])

  return { navegar, pendente, preparar: router.prefetch }
}
