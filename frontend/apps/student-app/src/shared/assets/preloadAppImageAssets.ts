import { Asset } from 'expo-asset';
import { Image as ExpoImage } from 'expo-image';
import { Image as ReactNativeImage, type ImageSourcePropType } from 'react-native';

import backgroundImage from '@/assets/images/background2.png';
import leftEarImage from '@/assets/images/ear_l.png';
import rightEarImage from '@/assets/images/ear_r.png';
import introIvoryPaperTextureImage from '@/assets/images/intro/intro-ivory-paper-texture.png';
import leftArrowImage from '@/assets/images/left_arrow.png';
import loadActiveImage from '@/assets/images/loading/load_1.png';
import loadInactiveImage from '@/assets/images/loading/load_2.png';
import nightImage from '@/assets/images/night.png';
import noseImage from '@/assets/images/nose.png';
import rewardMainMapImage from '@/assets/images/reward/main_map.png';
import rewardMapBaseImage from '@/assets/images/reward/map1.png';
import rewardMapLeftImage from '@/assets/images/reward/map_left.png';
import rewardMapRightImage from '@/assets/images/reward/map_right.png';
import rewardStampImage from '@/assets/images/reward/stamp.png';
import rewardStampCompleteImage from '@/assets/images/reward/stamp_15.png';
import rewardStandImage from '@/assets/images/reward/stand.png';
import rightArrowImage from '@/assets/images/right_arrow.png';
import starElephantImage from '@/assets/images/star-elephant.png';
import picnicImage from '@/assets/images/start/picnic.png';
import startRabbitImage from '@/assets/images/start/rabbit.png';
import soccerBallImage from '@/assets/images/start/soccer-ball.png';
import squirrelImage from '@/assets/images/start/squirrel.png';

export type StaticImageAsset = ImageSourcePropType;

const IMAGE_ASSET_PRELOAD_TIMEOUT_MS = 8000;

const COMMON_APP_IMAGE_ASSETS: readonly StaticImageAsset[] = [
  backgroundImage,
  introIvoryPaperTextureImage,
  leftArrowImage,
  leftEarImage,
  loadActiveImage,
  loadInactiveImage,
  nightImage,
  noseImage,
  picnicImage,
  rewardMainMapImage,
  rewardMapBaseImage,
  rewardMapLeftImage,
  rewardMapRightImage,
  rewardStampImage,
  rewardStampCompleteImage,
  rewardStandImage,
  rightEarImage,
  rightArrowImage,
  soccerBallImage,
  squirrelImage,
  starElephantImage,
  startRabbitImage,
];

export function preloadAppImageAssets() {
  return preloadImageAssets(COMMON_APP_IMAGE_ASSETS);
}

export async function preloadImageAssets(assets: readonly StaticImageAsset[]) {
  let timeout: ReturnType<typeof setTimeout> | null = null;

  return Promise.race([
    preloadImageAssetsWithoutTimeout(assets),
    new Promise<boolean>((resolve) => {
      timeout = setTimeout(() => {
        console.warn('[student-app] image asset preload timed out');
        resolve(false);
      }, IMAGE_ASSET_PRELOAD_TIMEOUT_MS);
    }),
  ]).finally(() => {
    if (timeout) {
      clearTimeout(timeout);
    }
  });
}

export async function preloadImageAssetsWithoutTimeout(assets: readonly StaticImageAsset[]) {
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

