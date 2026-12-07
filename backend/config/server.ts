import type { Core } from '@strapi/strapi';
import cronTasks from './cron-tasks';

const config = ({ env }: Core.Config.Shared.ConfigParams): Core.Config.Server => ({
  host: env('HOST', '0.0.0.0'),
  port: env.int('PORT', 1337),
  // Atrás do HTTPS da Vercel: sem isso o painel não grava o cookie de login
  ...(env.bool('NA_VERCEL', false) ? { proxy: { koa: true } } : {}),
  app: {
    keys: env.array('APP_KEYS'),
  },
  cron: {
    enabled: true,
    tasks: cronTasks,
  },
});

export default config;
