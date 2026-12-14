/** @type {import('next').NextConfig} */
export default {
  // Há outro package-lock acima desta pasta; sem isto o Next adivinha a raiz.
  turbopack: { root: import.meta.dirname },

  // Larguras usadas por cloudinary() (src/utils/strapi.js) com mídia no Blob
  images: {
    deviceSizes: [320, 800, 1200, 1600],
    imageSizes: [],
    minimumCacheTTL: 31536000,
    remotePatterns: [{ protocol: 'https', hostname: '*.public.blob.vercel-storage.com' }],
  },

  async redirects() {
    return [
      // A antiga página de vagas foi removida; links antigos caem no formulário.
      { source: '/contato/trabalhe-conosco', destination: '/contato/trabalhe-conosco/formulario', permanent: false },
      // O painel do Strapi mora no subdomínio (projeto tv1-strapi na Vercel).
      { source: '/admin', destination: 'https://cms.tv1.com.br/admin', permanent: false },
      { source: '/admin/:caminho*', destination: 'https://cms.tv1.com.br/admin/:caminho*', permanent: false },
    ]
  },

  async rewrites() {
    return {
      // Link de preview do Strapi (?documentId=…&status=…&token=…): vai pra uma
      // rota própria, sempre fresca. As páginas de case são estáticas e não
      // conhecem rascunhos.
      beforeFiles: [
        { source: '/:caminho*', has: [{ type: 'query', key: 'documentId' }], destination: '/preview-case' },
      ],
    }
  },

  async headers() {
    return [
      // Os nomes levam versão (camera-1): ao trocar o arquivo, suba o número.
      { source: '/camera/:arquivo', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      // Site em teste (NOINDEX=1) fica fora do Google. Pra lançar, apague a variável.
      ...(process.env.NOINDEX
        ? [{ source: '/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] }]
        : []),
    ]
  },
}
