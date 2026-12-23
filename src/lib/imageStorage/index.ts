import { appwriteImageStorageProvider } from './appwriteProvider';
import { getR2Config } from './r2Config';
import { r2ImageStorageProvider } from './r2Provider';
import type { ImageStorageProvider } from './types';

function providerForUrl(url: string): ImageStorageProvider {
  return r2ImageStorageProvider.isOwnedUrl(url) ? r2ImageStorageProvider : appwriteImageStorageProvider;
}

export const imageStorage: ImageStorageProvider = {
  async upload(input) {
    const provider = getR2Config() ? r2ImageStorageProvider : appwriteImageStorageProvider;
    return provider.upload(input);
  },
  async delete(url) {
    return providerForUrl(url).delete(url);
  },
  async deleteMany(urls) {
    const results = await Promise.all([
      r2ImageStorageProvider.deleteMany(urls),
      appwriteImageStorageProvider.deleteMany(urls),
    ]);
    return results.every(Boolean);
  },
  isOwnedUrl(url) {
    return providerForUrl(url).isOwnedUrl(url);
  },
  isOwnedUrlInFolder(url, folder) {
    return providerForUrl(url).isOwnedUrlInFolder(url, folder);
  },
};

export type { AllowedImageFolder, ImageStorageProvider } from './types';
export { ALLOWED_IMAGE_FOLDERS, isAllowedImageFolder } from './types';
