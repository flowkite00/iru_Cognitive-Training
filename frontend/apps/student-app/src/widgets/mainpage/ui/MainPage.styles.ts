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
  areaPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
  building: {
    height: '74%',
    width: '66%',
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
    height: '18%',
    left: '35%',
    top: '35%',
    width: '20%',
  },
  topLeftBuilding: {
    transform: [{ rotate: '-2deg' }],
  },
  topRightArea: {
    height: '17%',
    right: '18%',
    top: '44%',
    width: '19%',
  },
  topRightBuilding: {
    transform: [{ rotate: '2deg' }],
  },
  bottomLeftArea: {
    height: '18%',
    left: '17%',
    top: '70%',
    width: '20%',
  },
  bottomLeftBuilding: {
    transform: [{ rotate: '-3deg' }],
  },
  bottomRightArea: {
    height: '19%',
    right: '16%',
    top: '72%',
    width: '20%',
  },
  bottomRightBuilding: {
    transform: [{ rotate: '3deg' }],
  },
});
