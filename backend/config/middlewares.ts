import type { Core } from '@strapi/strapi';

// Origens que podem chamar a API.
const ORIGENS = [
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:5175',
  'https://tv1-site.web.app',
  'https://tv1-site.firebaseapp.com',
  'https://tv1.com.br',
  'https://www.tv1.com.br',
  'https://slacking-stylized-scheme.ngrok-free.dev',
];

// Canais de preview do Firebase deste projeto — ver a nota no CORS abaixo.
const PREVIEW_FIREBASE = /^https:\/\/tv1-site--[a-z0-9-]+\.web\.app$/;
// Front Next na Vercel do cliente (time tv-1): endereço de produção e previews
const FRONT_VERCEL = /^https:\/\/tv1-site-(chi|[a-z0-9]+-tv-1)\.vercel\.app$/;

const config: Core.Config.Middlewares = [
  'strapi::logger',
  'strapi::errors',
  // Na Vercel, respostas acima de 4,5 MB são recusadas
  ...(process.env.NA_VERCEL ? ['strapi::compression' as const] : []),

  {
    name: 'strapi::security',
    config: {
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          // Mídia vem do Cloudinary — sem isso, o CSP padrão do Strapi só
          // libera market-assets.strapi.io e as miniaturas no admin (media
          // library, listagem de Cases etc.) ficam quebradas.
          'img-src': ["'self'", 'data:', 'blob:', 'market-assets.strapi.io', 'res.cloudinary.com', 'https://*.public.blob.vercel-storage.com'],
          'media-src': ["'self'", 'data:', 'blob:', 'res.cloudinary.com', 'https://*.public.blob.vercel-storage.com'],
        },
      },
    },
  },

  {
    name: 'strapi::cors',
    config: {
      // Função em vez de lista fixa por causa dos canais de preview do
      // Firebase (tv1-site--<canal>-<hash>.web.app), usados pra revisão com o
      // cliente. O sufixo NÃO é estável como se supunha aqui antes: ele é
      // sorteado de novo toda vez que o canal expira e é recriado, e foi o que
      // aconteceu com o canal "cliente" — a URL listada na mão virou letra
      // morta e o preview parou de conseguir falar com a API. Agora qualquer
      // canal DESTE site é aceito, e só dele.
      origin: (ctx: any) => {
        const origem = ctx?.request?.header?.origin ?? '';
        return PREVIEW_FIREBASE.test(origem) || FRONT_VERCEL.test(origem) ? [...ORIGENS, origem] : ORIGENS;
      },
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      headers: '*',
      credentials: true,
    },
  },

  'strapi::poweredBy',
  'strapi::query',
  { name: 'strapi::body', config: { jsonLimit: '10mb', formLimit: '10mb' } },
  'strapi::session',
  'strapi::favicon',
  'strapi::public',
];

export default config;