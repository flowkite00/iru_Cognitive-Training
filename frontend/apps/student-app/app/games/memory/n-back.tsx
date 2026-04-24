import { useEffect, useState } from 'react';
import {
  Image,
  ImageBackground,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from 'react-native';

import { GameLayout } from '@/src/widgets/game-layout';

const TOTAL_QUESTIONS = 30;
const SHOW_DURATION_MS = 2000;
const BLANK_DURATION_MS = 1000;
const SHOW_DEBUG_BORDERS = true;

const SNACK_KEYS = ['candy-fluff', 'churros', 'popcorn'] as const;

type SnackKey = (typeof SNACK_KEYS)[number];
type Phase = 'show' | 'blank' | 'finished';

const STORE_IMAGE = require('../../../assets/images/n-back/store.png');
const BUTTON_IMAGE = require('../../../assets/images/n-back/button.png');

const SNACK_IMAGES: Record<SnackKey, ImageSourcePropType> = {
  'candy-fluff': require('../../../assets/images/n-back/candy-fluff.png'),
  churros: require('../../../assets/images/n-back/churros.png'),
  popcorn: require('../../../assets/images/n-back/popcorn.png'),
};

function createMockSequence(): SnackKey[] {
  return Array.from(
    { length: TOTAL_QUESTIONS },
    () => SNACK_KEYS[Math.floor(Math.random() * SNACK_KEYS.length)],
  );
}

export default function NBackScreen() {
  const [sequence] = useState<SnackKey[]>(() => createMockSequence());
  const [currentIndex, setCurrentIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>('show');
  const [didPressSame, setDidPressSame] = useState(false);

  const currentSnack = sequence[currentIndex] ?? null;
  const isFinished = phase === 'finished';

  useEffect(() => {
    if (phase === 'finished' || !currentSnack) {
      return;
    }

    if (phase === 'show') {
      const showTimer = setTimeout(() => {
        setPhase('blank');
      }, SHOW_DURATION_MS);

      return () => clearTimeout(showTimer);
    }

    const blankTimer = setTimeout(() => {
      if (currentIndex >= TOTAL_QUESTIONS - 1) {
        setPhase('finished');
        return;
      }

      setCurrentIndex((prev) => prev + 1);
      setDidPressSame(false);
      setPhase('show');
    }, BLANK_DURATION_MS);

    return () => clearTimeout(blankTimer);
  }, [currentIndex, currentSnack, phase]);

  const handlePressSame = () => {
    if (phase !== 'show' || didPressSame || isFinished) {
      return;
    }

    setDidPressSame(true);
  };

  return (
    <GameLayout
      activeGameId="n-back"
      areaId="memory"
      playAreaContent={
        <ImageBackground
          imageStyle={styles.storeImage}
          resizeMode="contain"
          source={STORE_IMAGE}
          style={[styles.playAreaContent, SHOW_DEBUG_BORDERS && styles.debugPlayArea]}
        >
          <View style={[styles.overlay, SHOW_DEBUG_BORDERS && styles.debugOverlay]}>
            <View style={[styles.snackStage, SHOW_DEBUG_BORDERS && styles.debugSnackStage]}>
              {phase === 'show' && currentSnack ? (
                <Image
                  source={SNACK_IMAGES[currentSnack]}
                  style={[styles.snackImage, SHOW_DEBUG_BORDERS && styles.debugSnackImage]}
                />
              ) : (
                <View style={[styles.blankStage, SHOW_DEBUG_BORDERS && styles.debugBlankStage]} />
              )}
            </View>

            <View style={[styles.bottomPanel, SHOW_DEBUG_BORDERS && styles.debugBottomPanel]}>
              <Pressable
                accessibilityLabel="same as previous snack"
                accessibilityRole="button"
                onPress={handlePressSame}
                style={({ pressed }) => [
                  styles.sameButtonPressable,
                  SHOW_DEBUG_BORDERS && styles.debugButtonPressable,
                  pressed && styles.sameButtonPressed,
                ]}
              >
                <ImageBackground
                  imageStyle={styles.sameButtonImage}
                  resizeMode="stretch"
                  source={BUTTON_IMAGE}
                  style={[styles.sameButton, SHOW_DEBUG_BORDERS && styles.debugButton]}
                >
                  <Text style={[styles.sameButtonText, didPressSame && styles.sameButtonTextActive]}>
                    {didPressSame ? '입력 완료' : '같아요'}
                  </Text>
                </ImageBackground>
              </Pressable>
            </View>
          </View>
        </ImageBackground>
      }
    />
  );
}

const styles = StyleSheet.create({
  playAreaContent: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'flex-end',
    paddingBottom: '0%',
    paddingHorizontal: '0%',
    paddingTop: '0%',
  },
  storeImage: {
    transform: [{ scaleX: 1.12 }, { scaleY: 1.04 }],
  },
  overlay: {
    alignItems: 'center',
    flex: 1,
    width: '100%',
  },
  snackStage: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'flex-start',
    paddingTop: '10%',
    width: '100%',
  },
  snackImage: {
    height: 220,
    width: 220,
    resizeMode: 'contain',
    transform: [{ scale: 2 }],
  },
  blankStage: {
    height: 220,
    width: 220,
  },
  bottomPanel: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    minHeight: '36%',
    paddingBottom: '-16%',
    width: '100%',
  },
  sameButtonPressable: {
    maxWidth: 620,
    width: '58%',
  },
  sameButton: {
    alignItems: 'center',
    height: 160,
    justifyContent: 'center',
    width: '100%',
  },
  sameButtonImage: {
    resizeMode: 'stretch',
  },
  sameButtonPressed: {
    opacity: 0.78,
  },
  sameButtonText: {
    color: '#6a4118',
    fontSize: 38,
    fontWeight: '800',
    paddingBottom: 10,
  },
  sameButtonTextActive: {
    color: '#8a4b00',
  },
  debugPlayArea: {
    borderColor: '#ff4d4f',
    borderWidth: 2,
  },
  debugOverlay: {
    borderColor: '#1677ff',
    borderWidth: 2,
  },
  debugSnackStage: {
    borderColor: '#52c41a',
    borderWidth: 2,
  },
  debugSnackImage: {
    borderColor: '#fa8c16',
    borderWidth: 2,
  },
  debugBlankStage: {
    borderColor: '#faad14',
    borderWidth: 2,
  },
  debugBottomPanel: {
    borderColor: '#722ed1',
    borderWidth: 2,
  },
  debugButtonPressable: {
    borderColor: '#eb2f96',
    borderWidth: 2,
  },
  debugButton: {
    borderColor: '#13c2c2',
    borderWidth: 2,
  },
});
