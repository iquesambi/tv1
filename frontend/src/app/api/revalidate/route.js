import { revalidateTag } from 'next/cache'

// Pro Strapi chamar quando alguém publica: POST com
// "Authorization: Bearer REVALIDATE_SECRET". Enquanto ele não chama, as páginas
// se renovam pelo tempo definido em src/lib/conteudo.js.
export async function POST(req) {
  const segredo = process.env.REVALIDATE_SECRET
  if (!segredo || req.headers.get('authorization') !== `Bearer ${segredo}`) {
    return Response.json({ error: 'não autorizado' }, { status: 401 })
  }
  revalidateTag('strapi', 'max')
  return Response.json({ revalidated: true })
}
