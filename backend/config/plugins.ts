import type { Core } from '@strapi/strapi';

const config = ({ env }: Core.Config.Shared.ConfigParams): Core.Config.Plugin => ({
  upload: {
    config: env.bool('NA_VERCEL', false)
      ? {
          provider: 'tv1-upload-vercel-blob',
          providerOptions: { token: env('BLOB_READ_WRITE_TOKEN') },
          // A Vercel recusa requisições acima de 4,5 MB antes de chegarem aqui
          sizeLimit: 4 * 1024 * 1024,
        }
      : {
          provider: 'cloudinary',
          providerOptions: {
            cloud_name: env('CLOUDINARY_NAME'),
            api_key: env('CLOUDINARY_KEY'),
            api_secret: env('CLOUDINARY_SECRET'),
          },
          actionOptions: {
            upload: {},
            uploadStream: {},
            delete: {},
          },
        },
  },
});

export default config;
