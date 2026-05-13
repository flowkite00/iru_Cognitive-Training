import { Asset } from 'expo-asset';
import { Image as ExpoImage } from 'expo-image';
import { Image as ReactNativeImage, type ImageSourcePropType } from 'react-native';

export type StaticImageAsset = ImageSourcePropType;

export function preloadAppImageAssets() {
  return Promise.resolve(true);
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

  await Promise.all(
    prefetchUris.flatMap((uri) => [
      ExpoImage.prefetch(uri, 'memory-disk').catch(() => false),
      ReactNativeImage.prefetch(uri).catch(() => false),
    ]),
  );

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

