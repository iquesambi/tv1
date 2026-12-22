# Site TV1 (Next.js)

```
npm install
npm run dev -- -p 5173
```

- `src/app/`: rotas. Cada página busca o conteúdo no servidor e entrega pra uma tela.
- `src/telas/` e `src/components/`: as telas, com as animações e interações.
- `src/lib/conteudo.js`: todas as buscas no Strapi. As páginas são estáticas e se renovam na hora pelo `/api/revalidate`, ou uma vez por dia, por garantia.

Os formulários enviam direto do navegador pro Strapi: o domínio do site precisa estar no CORS dele (`backend/config/middlewares.ts`).

## Variáveis (todas opcionais)

| Nome | Pra quê |
| --- | --- |
| `NEXT_PUBLIC_STRAPI_URL` | Endereço do Strapi. Padrão: `https://cms.tv1.com.br` (produção) |
| `SITE_URL` | Domínio usado no sitemap e no compartilhamento. Padrão: `https://tv1.com.br` |
| `REVALIDATE_SECRET` | Senha do `/api/revalidate` |
| `NOINDEX` | `1` deixa o site fora do Google enquanto é teste |
