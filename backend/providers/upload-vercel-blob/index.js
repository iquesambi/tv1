'use strict';
/**
 * Guarda os uploads do Strapi no Vercel Blob (store público). Cada envio ganha
 * um endereço único, porque os arquivos ficam um ano em cache.
 */
const { put, del } = require('@vercel/blob');

module.exports = {
  init({ token }) {
    if (!token) throw new Error('Falta BLOB_READ_WRITE_TOKEN pra guardar a mídia no Vercel Blob.');
    const enviar = async (file, corpo) => {
      const pasta = file.path ? `${file.path}/` : '';
      const { url } = await put(`${pasta}${file.hash}${file.ext ?? ''}`, corpo, {
        access: 'public', token, contentType: file.mime, addRandomSuffix: true, cacheControlMaxAge: 31536000,
      });
      file.url = url;
    };
    return {
      upload: (file) => enviar(file, file.buffer),
      async uploadStream(file) {
        const partes = [];
        for await (const p of file.stream) partes.push(Buffer.from(p));
        await enviar(file, Buffer.concat(partes));
      },
      delete: (file) => del(file.url, { token }),
    };
  },
};
