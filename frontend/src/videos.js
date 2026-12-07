// Vídeos da câmera (menu e transição pro 40 anos). Só baixam quando alguém
// interage com a câmera; parada, ela é a imagem CAMERA_POSTER (14 KB).
//
// Já moraram no Cloudinary, pré-carregados em toda visita: eram 20 GB/mês, 88%
// da banda da conta. Aqui saem do Firebase Hosting com cache de 1 ano.
//
// Ao recodificar: os 33 primeiros quadros precisam ser quadros-chave, porque o
// hover percorre esse trecho quadro a quadro, pra frente e pra trás.
//   .webm (VP9 com alpha)  → Chrome, Firefox, Android
//   .mov  (HEVC com alpha) → Safari
import webm from './assets/camera.webm?url'
import mov from './assets/camera.mov?url'
import poster from './assets/camera-poster.webp?url'

export const CAMERA_WEBM = webm
export const CAMERA_MOV  = mov
export const CAMERA_POSTER = poster
