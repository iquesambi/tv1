/**
 * Avisa o site (POST SITE_URL/api/revalidate) quando algo publicado muda pelo
 * painel. Roda antes de responder: na Vercel o container pode ser congelado
 * logo depois da resposta. Sem SITE_URL e REVALIDATE_SECRET, não faz nada.
 */
const ACOES = /\/actions\/(publish|unpublish|bulkPublish|bulkUnpublish|bulkDelete)$/;
const FORA_DO_SITE = ['api::envio-formulario.envio-formulario', 'api::configuracoes-email.configuracoes-email'];

function mudouOSite(strapi: any, metodo: string, caminho: string, idArquivo?: unknown) {
  // Mídia: trocar/editar um arquivo existente ou apagar. Arquivo novo ainda não aparece no site.
  if (metodo === 'POST' && caminho === '/upload' && idArquivo) return true;
  if (metodo === 'DELETE' && caminho.startsWith('/upload/files/')) return true;
  const uid = caminho.match(/^\/content-manager\/(?:collection-types|single-types)\/(api::[^/]+)/)?.[1];
  if (!uid || FORA_DO_SITE.includes(uid) || !['POST', 'PUT', 'DELETE'].includes(metodo)) return false;
  if (metodo === 'DELETE' || ACOES.test(caminho)) return true;
  // Sem rascunho, salvar já é publicar
  return !caminho.includes('/actions/') && !strapi.contentTypes[uid]?.options?.draftAndPublish;
}

export function avisarSite(strapi: any) {
  const site = process.env.SITE_URL?.replace(/\/$/, '');
  const segredo = process.env.REVALIDATE_SECRET;
  if (!site || !segredo) return;

  strapi.server.use(async (ctx: any, next: () => Promise<void>) => {
    await next();
    if (ctx.status >= 300 || !mudouOSite(strapi, ctx.method, ctx.path, ctx.query.id)) return;
    try {
      const res = await fetch(`${site}/api/revalidate`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${segredo}` },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
    } catch (err) {
      strapi.log.warn(`[site] aviso falhou: ${(err as Error).message}`);
    }
  });
}
