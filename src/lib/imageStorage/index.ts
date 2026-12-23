import { r2ImageStorageProvider } from './r2Provider';
import type { ImageStorageProvider } from './types';

export const imageStorage: ImageStorageProvider = r2ImageStorageProvider;

export type { AllowedImageFolder, ImageStorageProvider } from './types';
export { ALLOWED_IMAGE_FOLDERS, isAllowedImageFolder } from './types';
