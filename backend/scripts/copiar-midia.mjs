/**
 * Copia a mídia do Cloudinary pro Vercel Blob e troca os endereços no banco
 * NOVO (Neon). Não mexe no Cloudinary nem no banco antigo. Pode ser repetido:
 * o que já foi copiado fica anotado em .tmp/midia-copiada.json.
 *
 * Uso: node --env-file=.env.vercel scripts/copiar-midia.mjs
 * .env.vercel: DATABASE_URL_UNPOOLED e BLOB_READ_WRITE_TOKEN do destino.
 */
import fs from 'node:fs';
import pg from 'pg';
import { put } from '@vercel/blob';

const { DATABASE_URL_UNPOOLED: banco, BLOB_READ_WRITE_TOKEN: token } = process.env;
if (!banco || !token) throw new Error('Faltam DATABASE_URL_UNPOOLED e BLOB_READ_WRITE_TOKEN.');
if (!new URL(banco).hostname.endsWith('.neon.tech')) throw new Error('O destino não é o Neon. Parei por segurança.');

const ANOTADO = '.tmp/midia-copiada.json';
fs.mkdirSync('.tmp', { recursive: true });
const copiados = fs.existsSync(ANOTADO) ? JSON.parse(fs.readFileSync(ANOTADO, 'utf8')) : {};
const noCloudinary = (url) => url?.includes('res.cloudinary.com');

// O Neon derruba conexão parada: lê, fecha, e abre outra depois da cópia
const leitura = new pg.Client({ connectionString: banco });
await leitura.connect();
const { rows: arquivos } = await leitura.query('select id, url, preview_url, formats from files order by id');
await leitura.end();

const urls = [...new Set(arquivos
  .flatMap((a) => [a.url, a.preview_url, ...Object.values(a.formats ?? {}).map((f) => f?.url)])
  .filter(noCloudinary))];
const fila = urls.filter((u) => !copiados[u]);
console.log(`${urls.length} arquivos no Cloudinary, ${fila.length} por copiar`);

const falhas = [];
let bytes = 0;
async function trabalhar() {
  for (let url; (url = fila.shift()); ) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(300_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const corpo = Buffer.from(await res.arrayBuffer());
      const nome = decodeURIComponent(new URL(url).pathname.split('/').pop());
      const novo = await put(nome, corpo, {
        access: 'public', token, addRandomSuffix: true, cacheControlMaxAge: 31536000,
        contentType: res.headers.get('content-type') ?? undefined,
      });
      copiados[url] = novo.url;
      bytes += corpo.length;
      fs.writeFileSync(ANOTADO, JSON.stringify(copiados));
      if (fila.length % 50 === 0) console.log(`faltam ${fila.length} (${Math.round(bytes / 1e6)} MB copiados)`);
    } catch (err) {
      falhas.push(`${url}: ${err.message}`);
    }
  }
}
await Promise.all(Array.from({ length: 6 }, trabalhar));

const trocar = (url) => copiados[url] ?? url;
const db = new pg.Client({ connectionString: banco });
await db.connect();
await db.query('begin');
for (const a of arquivos) {
  const novaUrl = trocar(a.url);
  if (novaUrl === a.url) continue;
  const formats = a.formats && Object.fromEntries(Object.entries(a.formats).map(([k, f]) => [k, f && { ...f, url: trocar(f.url) }]));
  await db.query(
    "update files set url = $2, preview_url = $3, formats = $4, provider = 'tv1-upload-vercel-blob', provider_metadata = null where id = $1",
    [a.id, novaUrl, trocar(a.preview_url), formats ? JSON.stringify(formats) : null],
  );
}
await db.query('commit');

// Endereços colados no meio de textos: troca os conhecidos e lista o que sobrar
const { rows: colunas } = await db.query(`
  select table_name t, column_name c, data_type d from information_schema.columns
  where table_schema = 'public' and table_name <> 'files' and data_type in ('text', 'character varying', 'jsonb', 'json')`);
for (const { t, c, d } of colunas) {
  const { rows } = await db.query(`select id, "${c}"::text v from "${t}" where "${c}"::text like '%res.cloudinary.com%'`);
  for (const { id, v } of rows) {
    const novo = v.replace(/https?:\/\/res\.cloudinary\.com\/[^\s"'<>)\\]+/g, trocar);
    if (novo !== v) await db.query(`update "${t}" set "${c}" = $2::${d} where id = $1`, [id, novo]);
    if (noCloudinary(novo)) console.log(`ainda aponta pro Cloudinary: ${t}.${c}, id ${id}`);
  }
}
await db.end();
console.log(`${Math.round(bytes / 1e6)} MB copiados agora, ${falhas.length} falhas`);
falhas.forEach((f) => console.log(f));
if (falhas.length) process.exitCode = 1;
