import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';

type PracticeCompletionOverlayProps = {
  backgroundSource: ImageSourcePropType;
  onRetry: () => void;
  onReturnToGame: () => void;
  retryLabel: string;
  returnToGameLabel: string;
  title: string;
};

export function PracticeCompletionOverlay({
  backgroundSource,
  onRetry,
  onReturnToGame,
  retryLabel,
  returnToGameLabel,
  title,
}: PracticeCompletionOverlayProps) {
  return (
    <View style={styles.modalOverlay}>
      <Image
        blurRadius={8}
        cachePolicy="memory-disk"
        contentFit="cover"
        contentPosition="bottom center"
        pointerEvents="none"
        source={backgroundSource}
        style={styles.modalBlurBackground}
        transition={0}
      />
      <View pointerEvents="none" style={styles.modalTint} />
      <View style={[styles.feedbackPanel, styles.correctPanel, styles.completePanel]}>
        <Text style={[styles.feedbackTitle, styles.correctText]}>{title}</Text>
        <View style={styles.actionRow}>
          <Pressable
            accessibilityRole="button"
            onPress={onRetry}
            style={({ pressed }) => [
              styles.secondaryButton,
              styles.completeSecondaryButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.secondaryButtonText}>{retryLabel}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={onReturnToGame}
            style={({ pressed }) => [
              styles.primaryButton,
              styles.completePrimaryButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.primaryButtonText}>{returnToGameLabel}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  actionRow: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 38,
    justifyContent: 'center',
  },
  completePanel: {
    maxWidth: 780,
    minWidth: 660,
    paddingHorizontal: 52,
    paddingVertical: 48,
  },
  completePrimaryButton: {
    backgroundColor: '#f6c85f',
    borderColor: '#d8a840',
    minWidth: 250,
  },
  completeSecondaryButton: {
    minWidth: 250,
  },
  correctPanel: {
    borderColor: '#e2bf62',
  },
  correctText: {
    color: '#242424',
  },
  feedbackPanel: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 22,
    borderWidth: 3,
    elevation: 8,
    justifyContent: 'center',
    maxWidth: 620,
    minHeight: 260,
    minWidth: 470,
    paddingHorizontal: 48,
    paddingVertical: 42,
    shadowColor: '#233322',
    shadowOffset: { height: 8, width: 0 },
    shadowOpacity: 0.18,
    shadowRadius: 14,
  },
  feedbackTitle: {
    fontSize: 40,
    fontWeight: '900',
    lineHeight: 50,
    marginBottom: 24,
    textAlign: 'center',
  },
  modalBlurBackground: {
    ...StyleSheet.absoluteFillObject,
  },
  modalOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTint: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255, 255, 255, 0.34)',
  },
  pressed: {
    opacity: 0.8,
    transform: [{ scale: 0.98 }],
  },
  primaryButton: {
    alignItems: 'center',
    backgroundColor: '#fff7df',
    borderColor: '#e2bf62',
    borderRadius: 18,
    borderWidth: 2,
    elevation: 2,
    minHeight: 74,
    minWidth: 220,
    paddingHorizontal: 34,
    paddingVertical: 18,
    shadowColor: '#b99745',
    shadowOffset: { height: 4, width: 0 },
    shadowOpacity: 0.16,
    shadowRadius: 7,
  },
  primaryButtonText: {
    color: '#242424',
    fontSize: 25,
    fontWeight: '900',
    lineHeight: 32,
    textAlign: 'center',
  },
  secondaryButton: {
    alignItems: 'center',
    backgroundColor: '#fff7df',
    borderColor: '#e2bf62',
    borderRadius: 18,
    borderWidth: 2,
    elevation: 2,
    minHeight: 74,
    minWidth: 220,
    paddingHorizontal: 34,
    paddingVertical: 18,
    shadowColor: '#b99745',
    shadowOffset: { height: 4, width: 0 },
    shadowOpacity: 0.16,
    shadowRadius: 7,
  },
  secondaryButtonText: {
    color: '#242424',
    fontSize: 25,
    fontWeight: '900',
    lineHeight: 32,
    textAlign: 'center',
  },
});
