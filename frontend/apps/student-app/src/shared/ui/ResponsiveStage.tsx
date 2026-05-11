import { PropsWithChildren, useMemo, useState } from 'react';
import {
  LayoutChangeEvent,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';

type ResponsiveStageProps = PropsWithChildren<{
  height: number;
  onStageLayout?: (event: LayoutChangeEvent) => void;
  stageStyle?: StyleProp<ViewStyle>;
  width: number;
}>;

export const GAME_STAGE_HEIGHT = 800;
export const GAME_STAGE_WIDTH = 1280;
export const ONBOARDING_STAGE_HEIGHT = 664;
export const ONBOARDING_STAGE_WIDTH = 1180;

export function ResponsiveStage({
  children,
  height,
  onStageLayout,
  stageStyle,
  width,
}: ResponsiveStageProps) {
  const [containerSize, setContainerSize] = useState({ height: 0, width: 0 });

  const scale = useMemo(() => {
    if (containerSize.width <= 0 || containerSize.height <= 0) {
      return 1;
    }

    return Math.min(containerSize.width / width, containerSize.height / height);
  }, [containerSize.height, containerSize.width, height, width]);

  const handleLayout = (event: LayoutChangeEvent) => {
    const nextWidth = event.nativeEvent.layout.width;
    const nextHeight = event.nativeEvent.layout.height;

    setContainerSize((currentSize) =>
      Math.abs(currentSize.width - nextWidth) > 1 ||
      Math.abs(currentSize.height - nextHeight) > 1
        ? { height: nextHeight, width: nextWidth }
        : currentSize,
    );
  };

  const scaledWidth = width * scale;
  const scaledHeight = height * scale;
  const isMeasured = containerSize.width > 0 && containerSize.height > 0;

  return (
    <View onLayout={handleLayout} style={styles.host}>
      {isMeasured ? (
        <View
          style={[
            styles.viewport,
            {
              height: scaledHeight,
              width: scaledWidth,
            },
          ]}
        >
          <View
            onLayout={onStageLayout}
            style={[
              stageStyle,
              {
                height,
                maxHeight: height,
                maxWidth: width,
                transform: [{ scale }],
                transformOrigin: 'top left',
                width,
              },
            ]}
          >
            {children}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    alignItems: 'center',
    alignSelf: 'stretch',
    flex: 1,
    justifyContent: 'center',
  },
  viewport: {
    overflow: 'hidden',
  },
});
