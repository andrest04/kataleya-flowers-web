const LOCAL_ASSET_SRC = /^\/(?![/\\])[^?#\\]*$/;

export function isLocalAssetSrc(src: string): boolean {
  return LOCAL_ASSET_SRC.test(src);
}
