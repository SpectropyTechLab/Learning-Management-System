import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const MIN_IMAGE_SAVING_RATIO = 0.95;
const MIN_MODEL_SAVING_RATIO = 0.98;

const imageDeliveryVariant = async (file) => {
  const metadata = await sharp(file.buffer, { animated: true }).metadata();
  const animated = Number(metadata.pages || 1) > 1;
  const { data, info } = await sharp(file.buffer, { animated })
    .rotate()
    .resize({ width: 2560, height: 2560, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 85, alphaQuality: 90, effort: 4, smartSubsample: true })
    .toBuffer({ resolveWithObject: true });
  const thumbnail = await sharp(file.buffer, { page: 0 })
    .rotate()
    .resize({ width: 480, height: 480, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 78, alphaQuality: 85, effort: 4 })
    .toBuffer();
  return {
    optimized: data.length < file.buffer.length * MIN_IMAGE_SAVING_RATIO ? {
      buffer: data,
      extension: 'webp',
      mimeType: 'image/webp',
      width: info.width,
      height: animated ? info.pageHeight : info.height,
      animated,
      optimization: 'bounded-webp',
    } : null,
    thumbnail: {
      buffer: thumbnail,
      extension: 'webp',
      mimeType: 'image/webp',
    },
  };
};

const modelDeliveryVariant = async (file) => {
  await MeshoptEncoder.ready;
  await MeshoptDecoder.ready;
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({
      'meshopt.encoder': MeshoptEncoder,
      'meshopt.decoder': MeshoptDecoder,
    });
  const document = await io.readBinary(new Uint8Array(file.buffer));
  await document.transform(
    dedup(),
    weld(),
    prune(),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
  );
  const output = Buffer.from(await io.writeBinary(document));
  if (output.length >= file.buffer.length * MIN_MODEL_SAVING_RATIO) return null;
  return {
    buffer: output,
    extension: 'glb',
    mimeType: 'model/gltf-binary',
    optimization: 'meshopt-medium',
  };
};

export const createResourceDeliveryVariants = async ({ resourceType, file }) => {
  if (!file?.buffer?.length) return { optimized: null, thumbnail: null };
  try {
    if (['image', 'animation'].includes(resourceType) &&
        String(file.mimetype || '').startsWith('image/') &&
        file.mimetype !== 'image/svg+xml') {
      return await imageDeliveryVariant(file);
    }
    if (resourceType === 'model_3d' && String(file.originalname || '').toLowerCase().endsWith('.glb')) {
      return { optimized: await modelDeliveryVariant(file), thumbnail: null };
    }
  } catch (error) {
    // Optimization must never make an otherwise valid original upload fail.
    console.warn(`Studio Resource optimization skipped for ${file.originalname || resourceType}:`, error.message);
  }
  return { optimized: null, thumbnail: null };
};
