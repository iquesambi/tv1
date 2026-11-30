/**
 * Leva pro CMS os títulos e descrições das marcas que hoje só existem no
 * código do site.
 *
 * O bloco "Nossas Marcas" (home e Quem Somos) e o topo da timeline de cases
 * mostram esses textos desde sempre, mas os campos `titulo` e `texto` da
 * coleção "Agência / Marca" estão vazios: o frontend cai num fallback em
 * utils/marcas.js. Resultado prático — a cliente abre o painel, vê os campos
 * em branco e não tem como editar o que está na tela. Esta rota copia os
 * textos do fallback pros campos, uma vez, e a partir daí o CMS manda.
 *
 * Uso: GET /api/migrar-textos-marcas?token=SEGREDO
 *   - token comparado com a env CLOUDINARY_IMPORT_TOKEN (a mesma das outras
 *     rotas utilitárias; ver backfill-cliente-visivel.ts).
 *   - &dry=1 só relata o que faria, sem gravar nada. Vale rodar antes.
 *
 * Idempotente e não destrutiva: só escreve em campo VAZIO. Rodar de novo não
 * muda nada, e o que a cliente já tiver escrito no painel nunca é sobrescrito
 * — nem que o texto dela seja diferente do da arte.
 *
 * Escreve pela camada db (e não pela de documentos) de propósito: com
 * draft & publish ligado, cada marca tem uma linha de rascunho e uma de
 * publicado, e aqui as duas são tratadas igual — cada uma recebe o texto se
 * estiver vazia. Pela camada de documentos seria preciso publicar o
 * documento, o que levaria junto pro ar qualquer rascunho pendente que
 * alguém tenha deixado no painel.
 */

import { invalidarMenuDataCache } from './menu-data-cache';

// Mesma chave do frontend (utils/marcas.js): "Pixel.Prompt" → "pixelprompt",
// "x.lab" → "xlab". É o nome limpo, não o slug — o slug de uma marca no CMS
// pode ser qualquer coisa (o da Pixel.Prompt é "agencia").
const chaveMarca = (nome: string) =>
  (nome || '').toLowerCase().replace(/[^a-z0-9]/g, '');

// Os textos da arte, iguais aos de frontend/src/utils/marcas.js. Se um dia
// divergirem, o CMS é que vale — depois desta migração o fallback do
// frontend não aparece mais em marca nenhuma.
const TEXTOS: Record<string, { titulo: string; texto: string }> = {
  tv1live: {
    titulo: 'Plataformas vivas de marca',
    texto: 'Live Marketing que gera inteligência de negócios a partir de plataformas de dados e relacionamento.',
  },
  curious: {
    titulo: 'Creative Intelligence',
    texto: 'Criatividade orientada por dados articulando comportamento, cultura e negócios.',
  },
  xlab: {
    titulo: 'Disrupting Digital',
    texto: 'Tecnologias para humanizar e revolucionar o marketing.',
  },
  atlasone: {
    titulo: 'Crafting Memories',
    texto: 'Marketing de incentivos, trade e loyalty para construir relacionamentos de valor.',
  },
  pixelprompt: {
    titulo: 'Experience Technology',
    texto: 'Tecnologias que vão do imersivo ao vídeo com IA e realidade estendida para transformar narrativas de marca em experiências inspiradoras.',
  },
  fire: {
    titulo: 'Marketplace Excellence',
    texto: 'Tecnologia proprietária para investimentos de mídia em marketplaces que potencializam ativos e maximizam retornos.',
  },
};

const vazio = (v: unknown) => v === null || v === undefined || String(v).trim() === '';

export async function migrarTextosMarcas(ctx: any) {
  const tokenEsperado = process.env.CLOUDINARY_IMPORT_TOKEN;
  if (!tokenEsperado) return ctx.badRequest('CLOUDINARY_IMPORT_TOKEN não configurado no servidor.');
  if (ctx.query.token !== tokenEsperado) return ctx.unauthorized('Token inválido.');

  const simulacao = ctx.query.dry === '1' || ctx.query.dry === 'true';

  try {
    // findMany na camada db devolve rascunho E publicado como linhas
    // separadas, que é justamente o que queremos preencher.
    //
    // Sem `select`: a tabela tem seis linhas, não há o que economizar, e um
    // nome de coluna escrito errado ali derrubaria a rota inteira só na hora
    // de rodar — que é o pior momento pra descobrir.
    const linhas: any[] = await strapi.db.query('api::agencia.agencia').findMany({});

    const relatorio: any[] = [];
    let gravadas = 0;

    for (const linha of linhas) {
      const chave = chaveMarca(linha.Nome);
      const arte = TEXTOS[chave];
      const versao = linha.publishedAt ? 'publicado' : 'rascunho';

      if (!arte) {
        relatorio.push({ nome: linha.Nome, versao, acao: 'sem texto no mapa' });
        continue;
      }

      const data: Record<string, string> = {};
      if (vazio(linha.titulo)) data.titulo = arte.titulo;
      if (vazio(linha.texto)) data.texto = arte.texto;

      if (Object.keys(data).length === 0) {
        relatorio.push({ nome: linha.Nome, versao, acao: 'já preenchido, intacto' });
        continue;
      }

      if (!simulacao) {
        await strapi.db.query('api::agencia.agencia').update({
          where: { id: linha.id },
          data,
        });
      }
      gravadas++;
      relatorio.push({ nome: linha.Nome, versao, acao: 'preenchido', campos: Object.keys(data) });
    }

    // O menu-data serve as agências em cache; sem isto o site continuaria
    // servindo os campos vazios até o cache expirar sozinho.
    if (!simulacao && gravadas > 0) invalidarMenuDataCache();

    ctx.body = { ok: true, simulacao, linhas: linhas.length, gravadas, relatorio };
  } catch (e: any) {
    strapi.log.error(`[migrar-textos-marcas] ${e.stack || e.message}`);
    ctx.status = 500;
    ctx.body = { ok: false, erro: e.message };
  }
}
