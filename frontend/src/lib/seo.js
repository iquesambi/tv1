import { cloudinary } from '../utils/strapi.js'

export const SITE = (process.env.SITE_URL || 'https://tv1.com.br').replace(/\/$/, '')

// Texto do CMS (Markdown, HTML ou blocks) → descrição curta pro Google e pro
// compartilhamento
export function resumo(valor, max = 160) {
  const bruto = Array.isArray(valor)
    ? valor.flatMap(b => b.children ?? []).map(c => c.text ?? '').join(' ')
    : String(valor ?? '')
  const texto = bruto
    .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ')
    .replace(/\*+|(?<!\p{L})_+|_+(?!\p{L})/gu, '')
    .replace(/\s+/g, ' ').trim()
  if (texto.length <= max) return texto || undefined
  return texto.slice(0, max - 1).replace(/\s+\S*$/, '').replace(/[,;:.]$/, '') + '…'
}

export function meta({ titulo: bruto, descricao, caminho, imagem }) {
  const titulo = bruto?.trim()
  const description = resumo(descricao)
  return {
    // Sem título (a home): undefined aqui apagaria o padrão do layout
    title: titulo || { absolute: 'TV1' },
    description,
    alternates: { canonical: caminho },
    openGraph: {
      title: titulo || 'TV1', description, url: caminho, siteName: 'TV1', locale: 'pt_BR', type: 'website',
      images: imagem ? [{ url: cloudinary(imagem, 'w_1200,h_630,c_fill'), width: 1200, height: 630 }] : undefined,
    },
    twitter: { card: imagem ? 'summary_large_image' : 'summary' },
  }
}
