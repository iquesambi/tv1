export const STRAPI = process.env.NEXT_PUBLIC_STRAPI_URL || 'https://tv1-53ev.onrender.com'

// URLs absolutas (Cloudinary) passam direto; relativas ganham o host do Strapi
export const mediaUrl = (obj) =>
  !obj?.url ? null : obj.url.startsWith('http') ? obj.url : `${STRAPI}${obj.url}`

export const externalUrl = (url) => {
  if (!url) return '#'
  if (url.startsWith('/')) return url
  return /^https?:\/\//i.test(url) ? url : `https://${url}`
}

// Versão redimensionada da imagem, com formato e qualidade automáticos. No
// Cloudinary, direto na URL; no Vercel Blob, pelo redimensionador do Next (a
// largura precisa estar em images.deviceSizes, no next.config). SVG e GIF vão
// como são.
export const cloudinary = (obj, transformacao) => {
  const url = mediaUrl(obj)
  if (url?.includes('.public.blob.vercel-storage.com/')) {
    const largura = transformacao.match(/w_(\d+)/)?.[1]
    if (!largura || /\.(svg|gif)$/i.test(url)) return url
    return `/_next/image?url=${encodeURIComponent(url)}&w=${largura}&q=75`
  }
  if (!url || !url.includes('res.cloudinary.com') || !url.includes('/upload/')) return url
  return url.replace('/upload/', `/upload/${transformacao},q_auto,f_auto/`)
}
