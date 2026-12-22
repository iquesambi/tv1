# TV1

Site institucional da TV1: front em Next.js e conteúdo no Strapi, os dois na Vercel.

| O quê | Endereço |
|---|---|
| Site | https://tv1.com.br (`www` redireciona pra cá) |
| Painel | https://cms.tv1.com.br/admin |

## Onde cada coisa mora

| Parte | Tecnologia | Onde |
|---|---|---|
| Site (`frontend/`) | Next.js 16, React 19 | Vercel, projeto `tv1-site` |
| Painel e API (`backend/`) | Strapi 5, em container (`Dockerfile.vercel`) | Vercel, projeto `tv1-strapi` |
| Banco de dados | Postgres | Neon, `tv1-strapi-db` (São Paulo) |
| Imagens e vídeos | Vercel Blob | `tv1-midia` |
| E-mails dos formulários | Resend | variável `RESEND_API_KEY` no `tv1-strapi` |
| Domínio | Cloudflare | só DNS (nuvem cinza) |
| Banner de cookies | Cookiebot | `frontend/src/app/layout.jsx` |

Os dois projetos ficam no time `tv-1` da Vercel. O site já foi hospedado no Firebase, com Strapi no Render e mídia no Cloudinary; nada disso é mais usado em produção.

## Rodar no computador

Precisa de Node 20 ou mais novo.

### Site

```bash
cd frontend
npm install
npm run dev -- -p 5173
```

Abre em `http://localhost:5173`, com o conteúdo de produção. A porta importa: é uma das que o Strapi aceita.

> **Cuidado:** sem mudar `NEXT_PUBLIC_STRAPI_URL`, um formulário enviado daqui vai pro painel de verdade e manda e-mail de verdade.

### Painel

```bash
cd backend
npm install
cp .env.example .env
npm run develop
```

Abre em `http://localhost:1337/admin`, com um banco SQLite próprio e vazio. Preencha o `.env` com valores quaisquer. Sem `RESEND_API_KEY`, nenhum e-mail sai. O envio de mídia não funciona fora da Vercel, porque o código local ainda aponta pro Cloudinary.

Pra ligar o site a esse painel, rode o front com `NEXT_PUBLIC_STRAPI_URL=http://localhost:1337` e libere a leitura dos tipos em **Settings → Users & Permissions → Roles → Public**.

## Publicar

**Enviar pro GitHub não publica nada.** A publicação é manual, pela CLI da Vercel, a partir do que está commitado na `main`. Na raiz do projeto:

```bash
PASTA=$(mktemp -d)
git archive main:frontend | tar -x -C "$PASTA"
cd "$PASTA"
npx vercel@latest link --scope tv-1 --project tv1-site --yes
npx vercel@latest deploy --scope tv-1 --prod
```

Pro painel, troque `main:frontend` por `main:backend` e `tv1-site` por `tv1-strapi`. Se a mudança mexe nos dois, publique o painel primeiro.

A cópia numa pasta temporária garante que só vai o que está commitado, sem arquivos locais nem o endereço do repositório.

## Como o conteúdo chega ao site

As páginas são estáticas. Elas se renovam na hora em que alguém publica no painel, que avisa o site em `/api/revalidate`, e uma vez por dia, por garantia. Não encurte esse prazo sem precisar: cada busca acorda o Strapi, que é o maior custo na Vercel. Se o Strapi cair, o site continua no ar com a última versão boa.

O menu acompanha sozinho os clientes, pessoas e especialidades: ver [SYNC_NAVIGATION.md](SYNC_NAVIGATION.md).

A Vercel recusa requisições acima de 4,5 MB, então o painel aceita arquivos de até 4 MB.

## Formulários

Seja Cliente, Trabalhe Conosco e Outros Assuntos enviam do navegador pro Strapi (`POST /api/contato`). O código está em `backend/src/api/contato` e `backend/src/fila-emails.ts`.

1. O envio é salvo no banco como `pendente`.
2. O Strapi manda o e-mail pelo Resend. Os destinatários ficam nas configurações de e-mail do painel, separados por vírgula ou ponto e vírgula.
3. Quando o Resend confirma a entrega, o registro é apagado do banco.

Só continuam guardados:

- os que passaram da cota diária do Resend (100 no plano gratuito), que saem quando a cota volta;
- os que voltaram ou deram erro (`erro`), pra ninguém perder o contato;
- os que o Resend ainda não confirmou.

A `RESEND_API_KEY` precisa ser do tipo **Full access**. Com uma chave só de envio os e-mails saem, mas o Strapi não consegue confirmar a entrega e **nada é apagado**.

O currículo pode ter até 5 MB. Acima de uns 2,8 MB ele vai em duas requisições, por causa do limite da Vercel. Se a segunda não chegar em 15 minutos, o e-mail sai sem o PDF e com um aviso.

## Variáveis na Vercel

As do site estão em [frontend/README.md](frontend/README.md). As do `tv1-strapi`:

| Nome | Pra quê |
|---|---|
| `DATABASE_URL` | Banco no Neon (criada pela integração, junto com as `POSTGRES_*` e `PG*`) |
| `BLOB_READ_WRITE_TOKEN` | Guardar a mídia |
| `RESEND_API_KEY` | Enviar e confirmar os e-mails |
| `SITE_URL`, `REVALIDATE_SECRET` | Avisar o site quando o conteúdo muda. A senha é a mesma nos dois projetos |
| `CLIENT_URL`, `PREVIEW_SECRET` | Botão de preview dos cases |
| `APP_KEYS`, `ADMIN_JWT_SECRET`, `JWT_SECRET`, `API_TOKEN_SALT`, `TRANSFER_TOKEN_SALT`, `ENCRYPTION_KEY` | Segredos do Strapi |

Mudou uma variável? Só vale depois de publicar de novo.

## DNS no Cloudflare

Todas as entradas do site em **DNS only**:

| Tipo | Nome | Valor |
|---|---|---|
| A | `@` | `216.198.79.1` |
| A | `@` | `64.29.17.1` |
| CNAME | `www` | `17f0177eb9bae631.vercel-dns-017.com` |
| CNAME | `cms` | `bbf1630afdd3ddeb.vercel-dns-017.com` |

Não apague `resend._domainkey` nem `send`: sem eles os formulários param de enviar.
