import { randomUUID } from 'node:crypto';

import { createR2Client, type R2Client } from './r2Client';
import { getR2Config } from './r2Config';
import { isOwnedR2Url, isOwnedR2UrlInFolder, parseOwnedR2Url } from './r2Ownership';
import type { R2Settings } from './r2Settings';
import { buildR2ImageUrl, R2_IMAGE_WIDTHS, R2_OG_IMAGE, r2ImageKey, r2VariantName } from './r2Url';
import { createR2Variants, R2_CACHE_CONTROL } from './r2Variants';
import type { AllowedImageFolder, ImageStorageProvider } from './types';

const STORED_NAMES = [...R2_IMAGE_WIDTHS.map(r2VariantName), R2_OG_IMAGE.name];

function requireR2Config(): R2Settings {
  const config = getR2Config();
  if (!config) throw new Error('R2 is not configured.');
  return config;
}

async function removeImage(client: R2Client, folder: AllowedImageFolder, id: string): Promise<boolean> {
  const results = await Promise.allSettled(
    STORED_NAMES.map((name) => client.remove(r2ImageKey(folder, id, name))),
  );
  const errors = results.flatMap((result) => (result.status === 'rejected' ? [String(result.reason)] : []));
  if (errors.length > 0) console.error('[imageStorage] delete falló', { folder, id, errors });
  return errors.length === 0;
}

class R2ImageStorageProvider implements ImageStorageProvider {
  async upload({ buffer, folder }: Parameters<ImageStorageProvider['upload']>[0]): Promise<string> {
    const config = requireR2Config();
    const client = createR2Client(config);
    const variants = await createR2Variants(buffer);
    const id = randomUUID();

    const writes = await Promise.allSettled(
      variants.map(({ body, contentType, name }) =>
        client.put({ key: r2ImageKey(folder, id, name), body, contentType, cacheControl: R2_CACHE_CONTROL }),
      ),
    );
    const failed = writes.find((write) => write.status === 'rejected');
    if (failed) {
      await removeImage(client, folder, id);
      throw failed.reason;
    }

    return buildR2ImageUrl({ origin: config.publicOrigin, folder, id });
  }

  async delete(url: string): Promise<boolean> {
    const owned = parseOwnedR2Url(url);
    if (!owned) {
      console.error('[imageStorage] delete rechazado: la URL no pertenece al storage propio');
      return false;
    }
    return removeImage(createR2Client(requireR2Config()), owned.folder, owned.id);
  }

  async deleteMany(urls: string[]): Promise<boolean> {
    const results = await Promise.all(urls.filter(isOwnedR2Url).map((url) => this.delete(url)));
    return results.every(Boolean);
  }

  isOwnedUrl(url: string): boolean {
    return isOwnedR2Url(url);
  }

  isOwnedUrlInFolder(url: string, folder: AllowedImageFolder): boolean {
    return isOwnedR2UrlInFolder(url, folder);
  }
}

export const r2ImageStorageProvider: ImageStorageProvider = new R2ImageStorageProvider();
