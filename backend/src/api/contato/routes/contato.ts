export default {
  routes: [
    {
      method: 'POST',
      path: '/contato',
      handler: 'contato.enviar',
      config: {
        auth: false,
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/contato/curriculo',
      handler: 'contato.completarCurriculo',
      config: {
        auth: false,
        policies: [],
        middlewares: [],
      },
    },
  ],
};
