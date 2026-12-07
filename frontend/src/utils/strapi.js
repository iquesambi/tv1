export const STRAPI = process.env.NEXT_PUBLIC_STRAPI_URL || 'https://tv1-53ev.onrender.com'

// URLs absolutas (Cloudinary) passam direto; relativas ganham o host do Strapi
export const mediaUrl = (obj) =>
  !obj?.url ? null : obj.url.startsWith('http') ? obj.url : `${STRAPI}${obj.url}`

export const externalUrl = (url) => {
  if (!url) return '#'
  if (url.startsWith('/')) return url
  return /^https?:\/\//i.test(url) ? url : `https://${url}`
}

// Versão redimensionada da imagem, com formato e qualidade automáticos, direto
// na URL do Cloudinary.
export const cloudinary = (obj, transformacao) => {
  const url = mediaUrl(obj)
  if (!url || !url.includes('res.cloudinary.com') || !url.includes('/upload/')) return url
  return url.replace('/upload/', `/upload/${transformacao},q_auto,f_auto/`)
}
