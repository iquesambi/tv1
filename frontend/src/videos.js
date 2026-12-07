// Vídeos da câmera (menu e transição pro 40 anos). Só baixam quando alguém
// interage com a câmera; parada, ela é a imagem CAMERA_POSTER (14 KB).
//
// Já moraram no Cloudinary, pré-carregados em toda visita: eram 20 GB/mês, 88%
// da banda da conta. Aqui saem de public/ com cache de 1 ano (next.config.mjs):
// ao trocar um arquivo, mude o número no nome.
//
// Ao recodificar: os 33 primeiros quadros precisam ser quadros-chave, porque o
// hover percorre esse trecho quadro a quadro, pra frente e pra trás.
//   .webm (VP9 com alpha)  → Chrome, Firefox, Android
//   .mov  (HEVC com alpha) → Safari
export const CAMERA_WEBM   = '/camera/camera-1.webm'
export const CAMERA_MOV    = '/camera/camera-1.mov'
export const CAMERA_POSTER = '/camera/poster-1.webp'
