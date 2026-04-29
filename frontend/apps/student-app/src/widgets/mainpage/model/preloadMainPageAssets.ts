import { Asset } from 'expo-asset';
import { Image } from 'expo-image';
import { ImageSourcePropType } from 'react-native';

import backgroundImage from '@/assets/images/background.png';
import focusSectionImage from '@/assets/images/mainpage/focus-section.png';
import languageSectionImage from '@/assets/images/mainpage/language-section.png';
import memorySectionImage from '@/assets/images/mainpage/memory-section.png';
import problemSolvingSectionImage from '@/assets/images/mainpage/problem-solving-section.png';
import sunImage from '@/assets/images/mainpage/sun.png';

const MAIN_PAGE_ASSETS: ImageSourcePropType[] = [
  backgroundImage,
  focusSectionImage,
  memorySectionImage,
  languageSectionImage,
  problemSolvingSectionImage,
  sunImage,
];

let preloadPromise: Promise<boolean> | null = null;

export function preloadMainPageAssets() {
  if (!preloadPromise) {
    const imageUris = MAIN_PAGE_ASSETS.map((asset) => Asset.fromModule(asset as number).uri)
      .filter((uri): uri is string => Boolean(uri));

    preloadPromise =
      imageUris.length > 0
        ? Image.prefetch(imageUris, 'memory-disk').then((prefetched) => {
            if (!prefetched) {
              preloadPromise = null;
            }

            return prefetched;
          })
        : Promise.resolve(true);
  }

  return preloadPromise.catch(() => {
    preloadPromise = null;

    return false;
  });
}
