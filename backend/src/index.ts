import { importarCloudinary } from './cloudinary-import';
import { restaurarEspecialidades } from './restore-especialidades';
import { midiasNaoUsadas } from './midias-nao-usadas';
import { backfillClienteVisivel } from './backfill-cliente-visivel';
import { migrarTextosMarcas } from './migrar-textos-marcas';
import { parearMarcasEspecialidades } from './parear-marcas-especialidades';
import { casesTimelineRoute, invalidarCasesTimelineCache } from './cases-timeline-cache';
import { menuDataRoute, invalidarMenuDataCache } from './menu-data-cache';
import { clientesGridRoute, invalidarClientesGridCache } from './clientes-grid-cache';
import { caseDetailRoute, invalidarCaseDetailCache } from './case-detail-cache';
import { casePreviewRoute } from './case-preview';
import { processarFila } from './fila-emails';
import { avisarSite } from './avisar-site';

export default {
  register({ strapi }) {
    avisarSite(strapi);

    // Uma pasta de API sem content-type não é carregada no Strapi v5, então
    // registramos as rotas utilitárias direto no router do servidor.
    strapi.server.routes([
      {
        method: 'GET',
        path: '/api/importar-cloudinary',
        handler: (ctx) => importarCloudinary(ctx),
        config: { auth: false },
      },
      {
        method: 'GET',
        path: '/api/restaurar-especialidades',
        handler: (ctx) => restaurarEspecialidades(ctx),
        config: { auth: false },
      },
      {
        method: 'GET',
        path: '/api/midias-nao-usadas',
        handler: (ctx) => midiasNaoUsadas(ctx),
        config: { auth: false },
      },
      {
        method: 'GET',
        path: '/api/backfill-cliente-visivel',
        handler: (ctx) => backfillClienteVisivel(ctx),
        config: { auth: false },
      },
      {
        method: 'GET',
        path: '/api/migrar-textos-marcas',
        handler: (ctx) => migrarTextosMarcas(ctx),
        config: { auth: false },
      },
      {
        method: 'GET',
        path: '/api/parear-marcas-especialidades',
        handler: (ctx) => parearMarcasEspecialidades(ctx),
        config: { auth: false },
      },
      {
        method: 'GET',
        path: '/api/cases-timeline',
        handler: (ctx) => casesTimelineRoute(ctx),
        config: { auth: false },
      },
      {
        method: 'GET',
        path: '/api/menu-data',
        handler: (ctx) => menuDataRoute(ctx),
        config: { auth: false },
      },
      {
        method: 'GET',
        path: '/api/clientes-grid',
        handler: (ctx) => clientesGridRoute(ctx),
        config: { auth: false },
      },
      {
        method: 'GET',
        path: '/api/case-detail',
        handler: (ctx) => caseDetailRoute(ctx),
        config: { auth: false },
      },
      {
        method: 'GET',
        path: '/api/case-preview',
        handler: (ctx) => casePreviewRoute(ctx),
        config: { auth: false },
      },
    ]);
  },

  bootstrap({ strapi }) {

    // No plano gratuito do Render o servidor dorme quando ninguém acessa, e
    // o cron não roda dormindo. Ao acordar, já esvazia o que ficou pendente.
    setTimeout(() => processarFila(), 15_000);

    // Invalida o cache da timeline de /cases sempre que algo que ela usa
    // muda — case, especialidade, sub-especialidade ou a navegação (que
    // define quais especialidades aparecem e em que ordem). Automático,
    // sem precisar de nenhuma ação manual no CMS: na próxima visita ao
    // site, o cache é remontado do zero uma única vez.
    strapi.db.lifecycles.subscribe({
      models: [
        'api::case.case',
        'api::especialidade.especialidade',
        'api::sub-especialidade.sub-especialidade',
        'api::navigation.navigation',
      ],
      afterCreate() { invalidarCasesTimelineCache(); },
      afterUpdate() { invalidarCasesTimelineCache(); },
      afterDelete() { invalidarCasesTimelineCache(); },
    });

    // Mesma ideia pro cache combinado do Menu (navegação, logo, agências,
    // redes sociais, 40 anos) — invalida sozinho quando qualquer um desses
    // muda no CMS.
    strapi.db.lifecycles.subscribe({
      models: [
        'api::navigation.navigation',
        'api::logo-site.logo-site',
        'api::agencia.agencia',
        'api::redes-sociais.redes-sociais',
        'api::quarenta-anos.quarenta-anos',
      ],
      afterCreate() { invalidarMenuDataCache(); },
      afterUpdate() { invalidarMenuDataCache(); },
      afterDelete() { invalidarMenuDataCache(); },
    });

    // Mesma ideia pro cache da grade de logos de /clientes. Inclui "case"
    // porque a grade mostra o cliente como clicável só se ele tiver algum
    // case publicado — publicar/despublicar/mudar o cliente de um case
    // muda esse resultado sem tocar no registro do cliente em si.
    strapi.db.lifecycles.subscribe({
      models: ['api::cliente.cliente', 'api::case.case'],
      afterCreate() { invalidarClientesGridCache(); },
      afterUpdate() { invalidarClientesGridCache(); },
      afterDelete() { invalidarClientesGridCache(); },
    });

    // Mesma ideia pro cache do detalhe de cada case (página /:cliente/:case).
    strapi.db.lifecycles.subscribe({
      models: ['api::case.case', 'api::case-quarenta-anos.case-quarenta-anos'],
      afterCreate() { invalidarCaseDetailCache(); },
      afterUpdate() { invalidarCaseDetailCache(); },
      afterDelete() { invalidarCaseDetailCache(); },
    });

    strapi.db.lifecycles.subscribe({
      models: ['api::especialidade.especialidade'],

      async afterCreate(event) {
        try {
          const { result } = event;
          if (!result?.slug) return;
          console.log('🔥 [ESPECIALIDADE CRIADA]', result.nome);

          const nav = await strapi.documents('api::navigation.navigation').findFirst({
            populate: { links: { populate: { sublinks: true } } },
          });

          if (!nav) return console.log('❌ Navigation não encontrada');

          const casesLink = nav.links?.find(l => l.label?.toLowerCase() === 'cases');
          if (!casesLink) return console.log('❌ Link "Cases" não encontrado');

          const jaExiste = casesLink.sublinks?.some(s => s.url === `/cases/${result.slug}`);
          if (jaExiste) return console.log('ℹ️  Sublink já existe');

          casesLink.sublinks = [...(casesLink.sublinks ?? []), {
            label: result.nome,
            url: `/cases/${result.slug}`,
          }];

          await strapi.documents('api::navigation.navigation').update({
            documentId: nav.documentId,
            data: { links: nav.links },
          });

          console.log('✅ Sublink criado:', result.nome);
        } catch (err) {
          console.error('❌ Erro:', err.message);
        }
      },

      async afterUpdate(event) {
        try {
          const { result } = event;
          if (!result?.slug) return;

          const nav = await strapi.documents('api::navigation.navigation').findFirst({
            populate: { links: { populate: { sublinks: true } } },
          });

          if (!nav) return;

          const casesLink = nav.links?.find(l => l.label?.toLowerCase() === 'cases');
          if (!casesLink) return;

          const sublink = casesLink.sublinks?.find(s => s.label === result.nome || s.url?.includes(result.slug));
          if (!sublink) return;

          sublink.label = result.nome;
          sublink.url = `/cases/${result.slug}`;

          await strapi.documents('api::navigation.navigation').update({
            documentId: nav.documentId,
            data: { links: nav.links },
          });

          console.log('✅ Sublink atualizado:', result.nome);
        } catch (err) {
          console.error('❌ Erro:', err.message);
        }
      },
    });

    strapi.db.lifecycles.subscribe({
      models: ['api::pessoa.pessoa'],

      async afterCreate(event) {
        try {
          const { result } = event;
          if (!result?.slug) return;
          console.log('🔥 [PESSOA CRIADA]', result.nome);

          const nav = await strapi.documents('api::navigation.navigation').findFirst({
            populate: { links: { populate: { sublinks: true } } },
          });

          if (!nav) return console.log('❌ Navigation não encontrada');

          const pessoasLink = nav.links?.find(l => l.label?.toLowerCase() === 'pessoas');
          if (!pessoasLink) return console.log('❌ Link "Pessoas" não encontrado');

          const jaExiste = pessoasLink.sublinks?.some(s => s.url?.includes(result.slug));
          if (jaExiste) return console.log('ℹ️  Sublink já existe');

          pessoasLink.sublinks = [...(pessoasLink.sublinks ?? []), {
            label: result.nome,
            url: `/pessoas#${result.slug}`,
          }];

          await strapi.documents('api::navigation.navigation').update({
            documentId: nav.documentId,
            data: { links: nav.links },
          });

          console.log('✅ Sublink criado:', result.nome);
        } catch (err) {
          console.error('❌ Erro:', err.message);
        }
      },

      async afterUpdate(event) {
        try {
          const { result } = event;
          if (!result?.slug) return;

          const nav = await strapi.documents('api::navigation.navigation').findFirst({
            populate: { links: { populate: { sublinks: true } } },
          });

          if (!nav) return;

          const pessoasLink = nav.links?.find(l => l.label?.toLowerCase() === 'pessoas');
          if (!pessoasLink) return;

          const sublink = pessoasLink.sublinks?.find(s => s.url?.includes(result.slug) || s.label === result.nome);
          if (!sublink) return;

          sublink.label = result.nome;
          sublink.url = `/pessoas#${result.slug}`;

          await strapi.documents('api::navigation.navigation').update({
            documentId: nav.documentId,
            data: { links: nav.links },
          });

          console.log('✅ Sublink atualizado:', result.nome);
        } catch (err) {
          console.error('❌ Erro:', err.message);
        }
      },
    });

  },
};
