import { Image } from 'expo-image';
import { useEffect, useMemo } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import mainMapImage from '@/assets/images/reward/main_map.png';
import mapBaseImage from '@/assets/images/reward/map1.png';
import mapLeftImage from '@/assets/images/reward/map_left.png';
import mapRightImage from '@/assets/images/reward/map_right.png';
import stampImage from '@/assets/images/reward/stamp.png';
import stampCompleteImage from '@/assets/images/reward/stamp_15.png';

import { styles } from './TreasureMap.styles';

type TreasureMapProps = {
  highlightedStampId?: number | null;
  onImageLoaded?: (imageId: string) => void;
  stampCount: number;
};

type StampPosition = {
  id: number;
  x: number;
  y: number;
};

const STAMP_POSITIONS: StampPosition[] = [
  { id: 1, x: 0.254, y: 0.282 },
  { id: 2, x: 0.396, y: 0.282 },
  { id: 3, x: 0.542, y: 0.282 },
  { id: 4, x: 0.686, y: 0.282 },
  { id: 5, x: 0.83, y: 0.282 },
  { id: 6, x: 0.807, y: 0.517 },
  { id: 7, x: 0.67, y: 0.517 },
  { id: 8, x: 0.526, y: 0.517 },
  { id: 9, x: 0.385, y: 0.517 },
  { id: 10, x: 0.239, y: 0.517 },
  { id: 11, x: 0.166, y: 0.766 },
  { id: 12, x: 0.317, y: 0.766 },
  { id: 13, x: 0.464, y: 0.766 },
  { id: 14, x: 0.615, y: 0.766 },
  { id: 15, x: 0.763, y: 0.766 },
] as const;

const MAP_WIDTH = 960;
const MAP_HEIGHT = 720;
const STAMP_SIZE = 150;
const FINAL_STAMP_SIZE = 180;
const STAGE_WIDTH = 1080;
const STAGE_HEIGHT = 780;
const MAP_TOP = 34;
const MAP_LEFT = (STAGE_WIDTH - MAP_WIDTH) / 2;
const ROLL_IMAGE_WIDTH = 971;
const ROLL_IMAGE_HEIGHT = 1619;
const ROLL_ASPECT_RATIO = ROLL_IMAGE_WIDTH / ROLL_IMAGE_HEIGHT;
const OPEN_ROLL_HEIGHT = MAP_HEIGHT * 1.02;
const OPEN_ROLL_WIDTH = OPEN_ROLL_HEIGHT * ROLL_ASPECT_RATIO;
const LEFT_ROLL_MAP_OVERLAP_RATIO = 0.46;
const RIGHT_ROLL_MAP_OVERLAP_RATIO = 0.48;

export function TreasureMap({
  highlightedStampId = null,
  onImageLoaded,
  stampCount,
}: TreasureMapProps) {
  const unfoldAnimation = useMemo(() => new Animated.Value(0), []);
  const stampPopAnimation = useMemo(() => new Animated.Value(1), []);
  const visibleStamps = STAMP_POSITIONS.slice(0, Math.max(0, Math.min(stampCount, 15)));

  useEffect(() => {
    unfoldAnimation.setValue(0);
    Animated.timing(unfoldAnimation, {
      duration: 1050,
      easing: Easing.out(Easing.cubic),
      toValue: 1,
      useNativeDriver: true,
    }).start();
  }, [unfoldAnimation]);

  useEffect(() => {
    if (highlightedStampId == null) {
      stampPopAnimation.setValue(1);
      return;
    }

    stampPopAnimation.setValue(0);
    Animated.timing(stampPopAnimation, {
      duration: 320,
      easing: Easing.out(Easing.back(1.35)),
      toValue: 1,
      useNativeDriver: true,
    }).start();
  }, [highlightedStampId, stampPopAnimation]);

  const mapOpacity = unfoldAnimation.interpolate({
    inputRange: [0, 0.52, 0.9, 1],
    outputRange: [0, 0, 1, 1],
  });
  const leftRollTranslateX = unfoldAnimation.interpolate({
    inputRange: [0, 1],
    outputRange: [
      0,
      MAP_LEFT - OPEN_ROLL_WIDTH * LEFT_ROLL_MAP_OVERLAP_RATIO -
        (STAGE_WIDTH / 2 - OPEN_ROLL_WIDTH / 2),
    ],
  });
  const rightRollTranslateX = unfoldAnimation.interpolate({
    inputRange: [0, 1],
    outputRange: [
      0,
      MAP_LEFT + MAP_WIDTH - OPEN_ROLL_WIDTH * RIGHT_ROLL_MAP_OVERLAP_RATIO -
        (STAGE_WIDTH / 2 - OPEN_ROLL_WIDTH / 2),
    ],
  });
  const highlightedStampStyle = {
    opacity: stampPopAnimation,
    transform: [
      {
        scale: stampPopAnimation.interpolate({
          inputRange: [0, 1],
          outputRange: [0.35, 1],
        }),
      },
    ],
  };

  return (
    <View style={[styles.stage, { height: STAGE_HEIGHT, width: STAGE_WIDTH }]}>
      <Animated.View
        style={[
          styles.mapLayer,
          {
            height: MAP_HEIGHT,
            left: MAP_LEFT,
            opacity: mapOpacity,
            top: MAP_TOP,
            width: MAP_WIDTH,
          },
        ]}
      >
        <Image
          contentFit="fill"
          onError={() => onImageLoaded?.('map-base')}
          onLoad={() => onImageLoaded?.('map-base')}
          source={mapBaseImage}
          style={StyleSheet.absoluteFill}
        />
        <Image
          contentFit="fill"
          onError={() => onImageLoaded?.('main-map')}
          onLoad={() => onImageLoaded?.('main-map')}
          source={mainMapImage}
          style={StyleSheet.absoluteFill}
        />
        {visibleStamps.map((stamp) => {
          const isFinalStamp = stamp.id === 15;
          const isHighlighted = stamp.id === highlightedStampId;
          const stampSize = isFinalStamp ? FINAL_STAMP_SIZE : STAMP_SIZE;

          return (
            <Animated.View
              key={stamp.id}
              style={[
                styles.stamp,
                {
                  height: stampSize,
                  left: stamp.x * MAP_WIDTH - stampSize / 2,
                  top: stamp.y * MAP_HEIGHT - stampSize / 2,
                  width: stampSize,
                },
                isHighlighted && highlightedStampStyle,
              ]}
            >
              <Image
                contentFit="contain"
                onError={() => onImageLoaded?.(isFinalStamp ? 'stamp-complete' : 'stamp')}
                onLoad={() => onImageLoaded?.(isFinalStamp ? 'stamp-complete' : 'stamp')}
                source={isFinalStamp ? stampCompleteImage : stampImage}
                style={StyleSheet.absoluteFill}
              />
            </Animated.View>
          );
        })}
      </Animated.View>

      <Animated.View
        style={[
          styles.leftRoll,
          {
            height: OPEN_ROLL_HEIGHT,
            left: STAGE_WIDTH / 2 - OPEN_ROLL_WIDTH / 2,
            top: MAP_TOP - (OPEN_ROLL_HEIGHT - MAP_HEIGHT) / 2,
            transform: [{ translateX: leftRollTranslateX }],
            width: OPEN_ROLL_WIDTH,
          },
        ]}
      >
        <Image
          contentFit="contain"
          onError={() => onImageLoaded?.('map-left')}
          onLoad={() => onImageLoaded?.('map-left')}
          source={mapLeftImage}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>

      <Animated.View
        style={[
          styles.rightRoll,
          {
            height: OPEN_ROLL_HEIGHT,
            left: STAGE_WIDTH / 2 - OPEN_ROLL_WIDTH / 2,
            top: MAP_TOP - (OPEN_ROLL_HEIGHT - MAP_HEIGHT) / 2,
            transform: [{ translateX: rightRollTranslateX }],
            width: OPEN_ROLL_WIDTH,
          },
        ]}
      >
        <Image
          contentFit="contain"
          onError={() => onImageLoaded?.('map-right')}
          onLoad={() => onImageLoaded?.('map-right')}
          source={mapRightImage}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  );
}
