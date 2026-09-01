import { ActionError, defineAction } from 'astro:actions';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { z } from 'astro/zod';

import { requireUser } from '../lib/auth';
import { enforceRateLimit } from '../lib/rateLimit';

export const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

const UPLOAD_WINDOW_MS = 60 * 60 * 1000;
const UPLOAD_LIMIT = 20;

const uploadInput = z.object({
  file: z
    .file()
    .max(MAX_IMAGE_SIZE, 'Image must be 5 MB or smaller')
    .refine((file) => file.type.toLowerCase().startsWith('image/'), 'Only image files are allowed'),
});

const extensionByMimeType: Record<string, string> = {
  'image/avif': 'avif',
  'image/gif': 'gif',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/svg+xml': 'svg',
  'image/webp': 'webp',
};

function requiredR2Config() {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const bucket = process.env.R2_BUCKET_NAME;
  const publicUrl = process.env.R2_PUBLIC_URL;

  if (!accountId || !accessKeyId || !secretAccessKey || !bucket || !publicUrl) {
    throw new ActionError({
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Image storage is not configured',
    });
  }

  return { accountId, accessKeyId, secretAccessKey, bucket, publicUrl };
}

export const uploadImage = defineAction({
  accept: 'form',
  input: uploadInput,
  handler: async ({ file }, context) => {
    await requireUser(context);
    await enforceRateLimit('uploadImage', context, {
      limit: UPLOAD_LIMIT,
      windowMs: UPLOAD_WINDOW_MS,
    });

    const { accountId, accessKeyId, secretAccessKey, bucket, publicUrl } = requiredR2Config();
    const contentType = file.type.toLowerCase();
    const key = `uploads/${crypto.randomUUID()}.${extensionByMimeType[contentType] ?? 'img'}`;
    const r2 = new S3Client({
      region: 'auto',
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId, secretAccessKey },
    });

    try {
      await r2.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: new Uint8Array(await file.arrayBuffer()),
          ContentLength: file.size,
          ContentType: contentType,
        }),
      );
    } catch (error) {
      console.error('R2 image upload failed', error);
      throw new ActionError({ code: 'INTERNAL_SERVER_ERROR', message: 'Image upload failed' });
    }

    return { url: `${publicUrl.replace(/\/$/, '')}/${key}` };
  },
});
