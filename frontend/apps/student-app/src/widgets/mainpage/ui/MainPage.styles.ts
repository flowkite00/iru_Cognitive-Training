import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  screen: {
    alignItems: 'center',
    backgroundColor: '#efe6d1',
    flex: 1,
    justifyContent: 'center',
  },
  stage: {
    aspectRatio: 16 / 10,
    maxHeight: '100%',
    maxWidth: '100%',
    overflow: 'hidden',
    width: '100%',
  },
  map: {
    flex: 1,
    position: 'relative',
  },
  area: {
    alignItems: 'center',
    justifyContent: 'flex-start',
    position: 'absolute',
  },
  areaActive: {
    shadowColor: '#f0b429',
    shadowOffset: { height: 0, width: 0 },
    shadowOpacity: 0.48,
    shadowRadius: 16,
  },
  areaDisabled: {
    opacity: 0.42,
  },
  areaPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
  building: {
    height: '94%',
    width: '108%',
  },
  areaLabel: {
    backgroundColor: 'rgba(255, 255, 255, 0.82)',
    borderColor: '#5e8f35',
    borderRadius: 12,
    borderWidth: 1,
    color: '#244315',
    fontSize: 16,
    fontWeight: '800',
    lineHeight: 22,
    marginTop: -6,
    minWidth: 72,
    overflow: 'hidden',
    paddingHorizontal: 12,
    paddingVertical: 3,
    textAlign: 'center',
  },
  areaLabelDisabled: {
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    borderColor: '#8d8d8d',
    color: '#6b6b6b',
  },
  loginDebugButton: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderColor: '#2b2b2b',
    borderRadius: 999,
    borderWidth: 2,
    justifyContent: 'center',
    minWidth: 96,
    paddingHorizontal: 18,
    paddingVertical: 10,
    position: 'absolute',
    right: 18,
    top: 18,
  },
  loginDebugButtonPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }],
  },
  loginDebugButtonText: {
    color: '#2b2b2b',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 22,
    textAlign: 'center',
  },
  topLeftArea: {
    height: '29%',
    left: '30%',
    top: '26%',
    width: '30%',
  },
  topLeftBuilding: {
    transform: [{ rotate: '-2deg' }],
  },
  topRightArea: {
    height: '28%',
    right: '12%',
    top: '35%',
    width: '29%',
  },
  topRightBuilding: {
    transform: [{ rotate: '2deg' }],
  },
  bottomLeftArea: {
    height: '29%',
    left: '10%',
    top: '60%',
    width: '30%',
  },
  bottomLeftBuilding: {
    transform: [{ rotate: '-3deg' }],
  },
  bottomRightArea: {
    height: '30%',
    right: '9%',
    top: '62%',
    width: '31%',
  },
  bottomRightBuilding: {
    transform: [{ rotate: '3deg' }],
  },
});
