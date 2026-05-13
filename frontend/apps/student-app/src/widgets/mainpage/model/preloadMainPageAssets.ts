import backgroundImage from '@/assets/images/background.png';
import introIvoryPaperTextureImage from '@/assets/images/intro/intro-ivory-paper-texture.png';
import focusSectionImage from '@/assets/images/mainpage/focus-section.png';
import focusSignImage from '@/assets/images/mainpage/focus.png';
import languageSectionImage from '@/assets/images/mainpage/language-section.png';
import languageSignImage from '@/assets/images/mainpage/language.png';
import memorySectionImage from '@/assets/images/mainpage/memory-section.png';
import memorySignImage from '@/assets/images/mainpage/memory.png';
import noBadgeImage from '@/assets/images/mainpage/no.png';
import okBadgeImage from '@/assets/images/mainpage/ok.png';
import problemSolvingSectionImage from '@/assets/images/mainpage/problem-solving-section.png';
import problemSignImage from '@/assets/images/mainpage/problem.png';
import sunImage from '@/assets/images/mainpage/sun.png';
import {
  preloadImageAssets,
  type StaticImageAsset,
} from '@/src/shared/assets';

const MAIN_PAGE_IMAGE_ASSETS: readonly StaticImageAsset[] = [
  backgroundImage,
  introIvoryPaperTextureImage,
  focusSectionImage,
  focusSignImage,
  languageSectionImage,
  languageSignImage,
  memorySectionImage,
  memorySignImage,
  noBadgeImage,
  okBadgeImage,
  problemSolvingSectionImage,
  problemSignImage,
  sunImage,
];

let preloadPromise: Promise<boolean> | null = null;

export function preloadMainPageAssets() {
  if (!preloadPromise) {
    preloadPromise = preloadImageAssets(MAIN_PAGE_IMAGE_ASSETS).then((preloaded) => {
      if (!preloaded) {
        preloadPromise = null;
      }

      return preloaded;
    }).catch(() => {
      preloadPromise = null;

      return false;
    });
  }

  return preloadPromise;
}
