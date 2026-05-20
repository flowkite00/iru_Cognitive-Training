import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';

type GameStartOverlayProps = {
  backgroundSource: ImageSourcePropType;
  showStartCue: boolean;
};

type GameStartOverlayHostProps = GameStartOverlayProps & {
  children: ReactNode;
  isActive: boolean;
};

export function GameStartOverlayHost({
  backgroundSource,
  children,
  isActive,
  showStartCue,
}: GameStartOverlayHostProps) {
  return (
    <View style={styles.host}>
      {children}
      {isActive ? (
        <GameStartOverlay
          backgroundSource={backgroundSource}
          showStartCue={showStartCue}
        />
      ) : null}
    </View>
  );
}

export function GameStartOverlay({
  backgroundSource,
  showStartCue,
}: GameStartOverlayProps) {
  return (
    <View style={styles.overlay}>
      <Image
        blurRadius={10}
        cachePolicy="memory-disk"
        contentFit="cover"
        pointerEvents="none"
        source={backgroundSource}
        style={styles.background}
        transition={0}
      />
      <View pointerEvents="none" style={styles.tint} />
      <View style={styles.cuePanel}>
        <Text
          adjustsFontSizeToFit
          minimumFontScale={0.82}
          numberOfLines={2}
          style={styles.cueText}
        >
          {showStartCue ? '시작!' : '이제 게임을 시작할게요'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    flex: 1,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    elevation: 1000,
    justifyContent: 'center',
    zIndex: 1000,
  },
  background: {
    ...StyleSheet.absoluteFillObject,
  },
  tint: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255, 255, 255, 0.32)',
  },
  cuePanel: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 251, 239, 0.98)',
    borderColor: '#e2c47d',
    borderRadius: 24,
    borderWidth: 3,
    justifyContent: 'center',
    minHeight: 150,
    minWidth: 520,
    paddingHorizontal: 44,
    paddingVertical: 32,
    shadowColor: '#927344',
    shadowOffset: { height: 8, width: 0 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
  },
  cueText: {
    color: '#242424',
    fontSize: 38,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 48,
    textAlign: 'center',
  },
});
