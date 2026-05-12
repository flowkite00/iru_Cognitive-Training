import { Asset } from 'expo-asset';
import { Image } from 'expo-image';
import type { ImageSourcePropType } from 'react-native';

export type StaticImageAsset = ImageSourcePropType;

type RequireContext = {
  (id: string): { default?: unknown } | unknown;
  keys: () => string[];
};

declare const require: {
  context: (directory: string, useSubdirectories: boolean, regExp: RegExp) => RequireContext;
};

const appImageContext = require.context('../../../assets/images', true, /\.(png|jpe?g|webp)$/);

const APP_IMAGE_ASSETS = appImageContext
  .keys()
  .map((key) => normalizeImageModule(appImageContext(key)))
  .filter((asset): asset is StaticImageAsset => asset != null);

let preloadPromise: Promise<boolean> | null = null;

export function preloadAppImageAssets() {
  if (!preloadPromise) {
    preloadPromise = preloadImageAssets(APP_IMAGE_ASSETS).catch(() => {
      preloadPromise = null;

      return false;
    });
  }

  return preloadPromise;
}

export async function preloadImageAssets(assets: readonly StaticImageAsset[]) {
  const uniqueAssets = Array.from(new Set(assets));

  if (uniqueAssets.length === 0) {
    return true;
  }

  const prefetchUris = (
    await Promise.all(uniqueAssets.map((asset) => resolveImageUri(asset).catch(() => null)))
  ).filter((uri): uri is string => Boolean(uri));

  if (prefetchUris.length === 0) {
    return true;
  }

  await Promise.all(prefetchUris.map((uri) => Image.prefetch(uri, 'memory-disk').catch(() => false)));

  return true;
}

async function resolveImageUri(asset: StaticImageAsset) {
  if (typeof asset === 'string') {
    return asset;
  }

  if (typeof asset === 'object' && asset != null && 'uri' in asset) {
    return typeof asset.uri === 'string' ? asset.uri : null;
  }

  if (typeof asset !== 'number') {
    return null;
  }

  const imageAsset = Asset.fromModule(asset);
  await imageAsset.downloadAsync();

  return imageAsset.localUri ?? imageAsset.uri ?? null;
}

function normalizeImageModule(moduleValue: { default?: unknown } | unknown) {
  const value =
    moduleValue &&
    typeof moduleValue === 'object' &&
    'default' in moduleValue &&
    moduleValue.default != null
      ? moduleValue.default
      : moduleValue;

  if (typeof value === 'number' || typeof value === 'string') {
    return value;
  }

  if (value && typeof value === 'object' && 'uri' in value) {
    return value as StaticImageAsset;
  }

  return null;
}
