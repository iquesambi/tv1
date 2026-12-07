'use client'
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { useNavegar } from './navegacao.js'
import { CAMERA_START_TIME } from './cameraConfig.js'
import { CAMERA_WEBM, CAMERA_MOV } from './videos.js'

const Ctx = createContext(null)

export function useGoTo() {
  return useContext(Ctx).goTo
}

export function useStartCamera() {
  return useContext(Ctx).startCamera
}

export function useCameraAtiva() {
  return useContext(Ctx).cameraAtiva
}

export function TransitionProvider({ children }) {
  const { navegar, pendente, preparar } = useNavegar()
  const [ativa, setAtiva] = useState(false)
  // A cartela só sai quando a página nova já está na tela. A câmera também
  // navega, mas tem a própria cobertura: ali a cartela não entra.
  const [viaCartela, setViaCartela] = useState(false)
  const [cameraAnim, setCameraAnim] = useState(null) // null | { rect, pronta, expanded }
  const timer = useRef(null)
  const overlayVideoRef = useRef(null)

  const goTo = useCallback((path, onNavigated) => {
    clearTimeout(timer.current)
    setCameraAnim(null) // clicou em outro link com a câmera ainda carregando
    setAtiva(true)
    setViaCartela(true)
    preparar(path)
    timer.current = setTimeout(() => {
      navegar(path)
      // Sem isso, navegar pra uma rota que já é a atual (ex: clicar em
      // "Pessoas" estando em /pessoas) não remonta a página e a posição de
      // scroll antiga fica — o usuário espera voltar pro topo.
      window.scrollTo(0, 0)
      setAtiva(false)
      if (onNavigated) onNavigated()
    }, 560)
  }, [navegar, preparar])

  const startCamera = useCallback((rect) => {
    // Pré-busca a página de destino em paralelo com a animação do vídeo (~3s)
    preparar('/quarenta-anos')
    setCameraAnim(p => p ?? { rect, pronta: false, expanded: false })
  }, [preparar])

  // Esconde o conteúdo do menu enquanto a câmera está ativa para que o alpha
  // do vídeo não mostre o texto do menu por trás durante a animação
  useEffect(() => {
    if (cameraAnim?.pronta) document.body.classList.add('camera-ativa')
    else document.body.classList.remove('camera-ativa')
  }, [!!cameraAnim?.pronta])

  // O vídeo só começa a baixar aqui (ou no hover da câmera, no desktop). Até
  // ele tocar de fato, a página continua como está; aí sim ela some e o vídeo
  // expande. Se não tocar (rede ruim, modo de pouca energia do iPhone), vai pra
  // página sem a animação em vez de deixar o clique sem resposta.
  useEffect(() => {
    const video = overlayVideoRef.current
    if (!cameraAnim || !video) return

    let encerrado = false
    const desistir = () => {
      if (encerrado) return
      encerrado = true
      goTo('/quarenta-anos')
    }
    const limite = setTimeout(desistir, 5000)

    const comecar = () => {
      if (encerrado) return
      encerrado = true
      clearTimeout(limite)
      video.playbackRate = 1.3
      setCameraAnim(p => p ? { ...p, pronta: true } : null)
      requestAnimationFrame(() => requestAnimationFrame(() => {
        setCameraAnim(p => p ? { ...p, expanded: true } : null)
      }))
    }
    video.addEventListener('playing', comecar, { once: true })

    video.currentTime = CAMERA_START_TIME
    video.play().catch(desistir)

    return () => {
      encerrado = true
      clearTimeout(limite)
      video.removeEventListener('playing', comecar)
    }
  }, [!!cameraAnim, goTo])

  return (
    <Ctx.Provider value={{ goTo, startCamera, cameraAtiva: !!cameraAnim?.pronta }}>
      {children}
      <div className={`cartela ${ativa || (pendente && viaCartela) ? 'cartela--ativa' : ''}`} />
      {cameraAnim && (
        <video
          ref={overlayVideoRef}
          playsInline
          muted
          className="camera-overlay-video"
          style={{
            position: 'fixed',
            zIndex: 9999,
            opacity: cameraAnim.pronta ? 1 : 0,
            pointerEvents: cameraAnim.pronta ? 'auto' : 'none',
            objectFit: 'cover',
            transition: 'top 0.75s cubic-bezier(0.4,0,0.2,1), left 0.75s cubic-bezier(0.4,0,0.2,1), width 0.75s cubic-bezier(0.4,0,0.2,1), height 0.75s cubic-bezier(0.4,0,0.2,1)',
            top:    cameraAnim.expanded ? 0 : `${cameraAnim.rect.top}px`,
            left:   cameraAnim.expanded ? 0 : `${cameraAnim.rect.left}px`,
            width:  cameraAnim.expanded ? '100vw' : `${cameraAnim.rect.width}px`,
            height: cameraAnim.expanded ? '100vh' : `${cameraAnim.rect.height}px`,
          }}
          onTimeUpdate={e => {
            // Vídeo original tem 5.033s; threshold 4.9 = quase no fim
            if (e.target.currentTime >= 4.9) {
              e.target.pause()
              setViaCartela(false)
              navegar('/quarenta-anos')
              // Clicar na câmera estando já em /quarenta-anos não remonta a
              // página — sem isso, ficava na mesma posição de scroll antiga.
              window.scrollTo(0, 0)
              const remove = () => {
                window.removeEventListener('qa-page-ready', remove)
                clearTimeout(fallback)
                requestAnimationFrame(() => requestAnimationFrame(() => setCameraAnim(null)))
              }
              const fallback = setTimeout(remove, 3000)
              window.addEventListener('qa-page-ready', remove, { once: true })
            }
          }}
        >
          <source src={CAMERA_WEBM} type="video/webm" />
          <source src={CAMERA_MOV} type="video/mp4; codecs=hvc1" />
        </video>
      )}
    </Ctx.Provider>
  )
}
