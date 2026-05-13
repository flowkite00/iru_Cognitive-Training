import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

type AssetLoadingOverlayProps = {
  message?: string;
};

export function AssetLoadingOverlay({
  message = '잠시만 기다려주세요',
}: AssetLoadingOverlayProps) {
  return (
    <View
      accessibilityLabel={message}
      accessibilityRole="progressbar"
      pointerEvents="auto"
      style={styles.overlay}
    >
      <View style={styles.panel}>
        <ActivityIndicator color="#2f6b1f" size="large" />
        <Text style={styles.message}>{message}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  message: {
    color: '#2f3a25',
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 28,
    textAlign: 'center',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    backgroundColor: 'rgba(255, 246, 230, 0.72)',
    justifyContent: 'center',
    zIndex: 100,
  },
  panel: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    borderColor: '#7baa4e',
    borderRadius: 8,
    borderWidth: 2,
    gap: 14,
    minWidth: 260,
    paddingHorizontal: 28,
    paddingVertical: 24,
    shadowColor: '#6e7f45',
    shadowOffset: { height: 4, width: 0 },
    shadowOpacity: 0.16,
    shadowRadius: 10,
  },
});
