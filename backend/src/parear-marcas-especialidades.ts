/**
 * Liga cada especialidade à marca responsável por ela no CMS
 * (Especialidade → "Agência / Marca").
 *
 * É esse campo que diz qual logo e qual descrição aparecem no topo da
 * timeline de /cases enquanto a seção da especialidade está na tela. Ele
 * estava vazio em todas: quem decidia era um mapa no código
 * (MARCA_PADRAO_DA_ESPECIALIDADE, em CasesTimeline.jsx), e a cliente não
 * tinha como ver nem trocar o pareamento no painel. Esta rota copia o mapa
 * pros campos, uma vez, e a partir daí o CMS manda.
 *
 * Uso: GET /api/parear-marcas-especialidades?token=SEGREDO
 *   - token comparado com a env CLOUDINARY_IMPORT_TOKEN (a mesma das outras
 *     rotas utilitárias).
 *   - &dry=1 só relata o que faria, sem gravar nada.
 *
 * Idempotente e não destrutiva: só escreve em campo VAZIO. Um pareamento que
 * alguém já tenha feito no painel nunca é sobrescrito.
 *
 * Pela camada db, como em migrar-textos-marcas.ts: rascunho e publicado são
 * linhas separadas e cada uma é ligada à linha da marca no MESMO estado
 * (rascunho com rascunho, publicado com publicado), que é como o Strapi 5
 * guarda as relações. Assim nada precisa ser republicado e nenhum rascunho
 * pendente vai pro ar junto.
 */

import { invalidarCasesTimelineCache } from './cases-timeline-cache';

// slug da especialidade → slug da marca. Mesmo mapa de CasesTimeline.jsx.
const PAREAMENTO: Record<string, string> = {
  'live-marketing': 'tv1-live',
  'conteudo': 'curious',
  'advertising': 'curious',
  'incentivos': 'atlas-one',
  'tecnologia': 'x-lab',
  'retail-media': 'fire',
};

const slugDe = (linha: any) => linha?.slug ?? linha?.Slug ?? null;

export async function parearMarcasEspecialidades(ctx: any) {
  const tokenEsperado = process.env.CLOUDINARY_IMPORT_TOKEN;
  if (!tokenEsperado) return ctx.badRequest('CLOUDINARY_IMPORT_TOKEN não configurado no servidor.');
  if (ctx.query.token !== tokenEsperado) return ctx.unauthorized('Token inválido.');

  const simulacao = ctx.query.dry === '1' || ctx.query.dry === 'true';

  try {
    const marcas: any[] = await strapi.db.query('api::agencia.agencia').findMany({});
    const especialidades: any[] = await strapi.db
      .query('api::especialidade.especialidade')
      .findMany({ populate: { agencia: true } });

    // A linha da marca no mesmo estado (rascunho/publicado) da especialidade.
    const marcaPara = (slug: string, publicado: boolean) =>
      marcas.find(m => slugDe(m) === slug && Boolean(m.publishedAt) === publicado) ?? null;

    const relatorio: any[] = [];
    let gravadas = 0;

    for (const esp of especialidades) {
      const versao = esp.publishedAt ? 'publicado' : 'rascunho';
      const alvo = PAREAMENTO[esp.slug];

      if (!alvo) {
        relatorio.push({ especialidade: esp.slug, versao, acao: 'sem marca no mapa' });
        continue;
      }
      if (esp.agencia) {
        relatorio.push({ especialidade: esp.slug, versao, acao: 'já pareada, intacta', marca: slugDe(esp.agencia) });
        continue;
      }

      const marca = marcaPara(alvo, Boolean(esp.publishedAt));
      if (!marca) {
        relatorio.push({ especialidade: esp.slug, versao, acao: `marca "${alvo}" não encontrada nesse estado` });
        continue;
      }

      if (!simulacao) {
        await strapi.db.query('api::especialidade.especialidade').update({
          where: { id: esp.id },
          data: { agencia: marca.id },
        });
      }
      gravadas++;
      relatorio.push({ especialidade: esp.slug, versao, acao: 'pareada', marca: alvo });
    }

    // A timeline serve o pareamento em cache; sem isto o site continuaria
    // vendo os campos vazios até o cache expirar sozinho.
    if (!simulacao && gravadas > 0) invalidarCasesTimelineCache();

    ctx.body = { ok: true, simulacao, especialidades: especialidades.length, gravadas, relatorio };
  } catch (e: any) {
    strapi.log.error(`[parear-marcas-especialidades] ${e.stack || e.message}`);
    ctx.status = 500;
    ctx.body = { ok: false, erro: e.message };
  }
}
