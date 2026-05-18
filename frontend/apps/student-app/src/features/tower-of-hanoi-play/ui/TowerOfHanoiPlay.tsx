import { Image } from 'expo-image';
import { useMemo } from 'react';
import {
  Animated,
  PanResponder,
  Pressable,
  Text,
  View,
  type ImageSourcePropType,
} from 'react-native';

import hanoiBackgroundImage from '@/assets/images/hanoi/hanoi-background.png';
import hanoiPoleImage from '@/assets/images/hanoi/hanoi-pole-board.png';
import hanoiIntroImage from '@/assets/images/hanoi/hanoi.png';
import hanoiDiskOneImage from '@/assets/images/hanoi/hanoi_1.png';
import hanoiDiskTwoImage from '@/assets/images/hanoi/hanoi_2.png';
import hanoiDiskThreeImage from '@/assets/images/hanoi/hanoi_3.png';
import hanoiDiskFourImage from '@/assets/images/hanoi/hanoi_4.png';
import hanoiDiskFiveImage from '@/assets/images/hanoi/hanoi_5.png';
import introIvoryPaperTextureImage from '@/assets/images/intro/intro-ivory-paper-texture.png';
import leftArrowImage from '@/assets/images/left_arrow.png';
import rightArrowImage from '@/assets/images/right_arrow.png';
import { HiddenMountedImages } from '@/src/shared/assets/HiddenMountedImages';
import { GAME_STAGE_WIDTH, ImageMountGate } from '@/src/shared/ui';

import { styles } from './TowerOfHanoiPlay.styles';
import { POLE_IDS, POLE_LANE_POSITIONS, diskBottom, diskWidth } from '../model/puzzle';
import type { Disk, Level, PoleId, PuzzleState } from '../model/types';
import type { UseTowerOfHanoiPlayResult } from '../model/useTowerOfHanoiPlay';

type ResponsiveStyles = ReturnType<typeof createResponsiveStyles>;

type TowerOfHanoiPlayProps = UseTowerOfHanoiPlayResult & {
  introMode?: 'game' | 'practice';
  practiceCanMove?: boolean;
  practiceGuideStep?: number | null;
  practiceGuideText?: string;
  practiceGuideTitle?: string;
  returnToGame?: () => void;
  startPractice?: () => void;
};

type DraggableDiskProps = {
  canDrag: boolean;
  dragScale: number;
  disk: Disk;
  diskCount: number;
  diskImageSource?: ImageSourcePropType;
  draggingDiskId: string | null;
  isPracticeHint?: boolean;
  level: Level;
  onDragEnd: (moveX: number, moveY: number, translationX?: number) => void;
  onDragStart: () => void;
  phaseCleared: boolean;
  positionIndex: number;
  responsiveStyles: ResponsiveStyles;
  sharedDragPosition: Animated.ValueXY;
};

const RESPONSIVE_BASE_BOARD_WIDTH = 1000;
const MIN_UI_SCALE = 0.66;
const MAX_UI_SCALE = 1.22;
const DISK_TOUCH_HIT_SLOP = {
  bottom: 34,
  left: 46,
  right: 46,
  top: 34,
} as const;
const SOFT_DISK_COLORS = ['#8fd6a0', '#c98be2', '#f29a7b', '#76cfd8'] as const;
const HANOI_DISK_IMAGE_SOURCES: Record<number, ImageSourcePropType> = {
  1: hanoiDiskOneImage,
  2: hanoiDiskTwoImage,
  3: hanoiDiskThreeImage,
  4: hanoiDiskFourImage,
  5: hanoiDiskFiveImage,
};
const HANOI_DISK_IMAGE_METRICS: Record<
  number,
  { diskHeight: number; diskWidth: number; minX: number; minY: number }
> = {
  1: { diskHeight: 269, diskWidth: 805, minX: 322, minY: 406 },
  2: { diskHeight: 331, diskWidth: 1275, minX: 86, minY: 372 },
  3: { diskHeight: 257, diskWidth: 1227, minX: 110, minY: 414 },
  4: { diskHeight: 251, diskWidth: 1153, minX: 148, minY: 412 },
  5: { diskHeight: 211, diskWidth: 1335, minX: 58, minY: 436 },
};
const HANOI_DISK_IMAGE_CANVAS = { height: 1086, width: 1448 } as const;

const INTRO_TEXT = {
  area: '', // 고노고 스타일 인트로에서는 영역 라벨을 노출하지 않습니다.
  title: '원반 이동하기',
  description: '', // 미니 가이드가 설명 역할을 하므로 게임 인트로 상단 설명은 비워둡니다.
  start: '시작하기',
} as const;

const PRACTICE_TEXT = {
  completeBody: '원반 2개를 목표 기둥으로 옮겼어요. 이제 실제 게임으로 돌아갈 수 있어요.',
  completeTitle: '연습 완료',
  description:
    '원반 2개로 하노이 탑을 연습해요. 한 번에 맨 위 원반 하나만 옮기고, 작은 원반 위에는 큰 원반을 올릴 수 없어요.',
  goToGame: '게임으로 돌아가기',
  retry: '다시해보기',
  start: '연습 시작',
  stepOne: '작은 원반을 가운데 기둥으로 옮겨요.',
  stepThree: '작은 원반을 목표 기둥으로 옮겨요.',
  stepTwo: '큰 원반을 목표 기둥으로 옮겨요.',
  timeoutBody: '아직 원반을 모두 옮기지 못했어요. 순서를 보면서 다시 연습해볼 수 있어요.',
  timeoutTitle: '시간 종료',
  title: '하노이 탑 연습문제',
} as const;

export function TowerOfHanoiPlay({
  boardRef,
  boardDragScale,
  diskCount,
  draggingDiskId,
  dragPosition,
  finishDrag,
  handleBoardLayout,
  level,
  minMoves,
  moveCount,
  phase,
  phaseCleared,
  practiceCanMove = true,
  practiceGuideStep,
  practiceGuideText,
  practiceGuideTitle,
  puzzle,
  returnToGame,
  startGame,
  startDiskDrag,
  startPractice,
  introMode = 'game',
  warningMessage,
}: TowerOfHanoiPlayProps) {
  const responsiveStyles = useMemo(
    () => createResponsiveStyles(GAME_STAGE_WIDTH),
    [],
  );
  const practiceHint = useMemo(
    () => (introMode === 'practice' ? getPracticeMoveHint(puzzle) : null),
    [introMode, puzzle],
  );
  const imageSources = useMemo(
    () => [
      hanoiBackgroundImage,
      hanoiPoleImage,
      ...Array.from(
        { length: diskCount },
        (_unused, index) => HANOI_DISK_IMAGE_SOURCES[index + 1],
      ).filter((source): source is ImageSourcePropType => source != null),
    ],
    [diskCount],
  );

  if (phase === 'cleared' && introMode === 'practice') {
    return <View style={[styles.gameShell, responsiveStyles.gameShell]} />;
  }

  if (phase === 'timed-out' && introMode === 'practice') {
    return <View style={[styles.gameShell, responsiveStyles.gameShell]} />;
  }

  if (phase === 'cleared' || phase === 'timed-out') {
    return <View style={[styles.gameShell, responsiveStyles.gameShell]} />;
  }

  if (phase === 'intro') {
    return (
      <View style={[styles.gameShell, responsiveStyles.gameShell]}>
        <HiddenMountedImages
          sources={imageSources}
        />
        <View style={styles.centerContent}>
          <Text style={styles.areaText}>{INTRO_TEXT.area}</Text>
          <Text style={styles.title}>
            {introMode === 'practice' ? PRACTICE_TEXT.title : INTRO_TEXT.title}
          </Text>
          <Text style={styles.description}>
            {introMode === 'practice' ? PRACTICE_TEXT.description : INTRO_TEXT.description}
          </Text>
          {introMode === 'practice' ? <PracticeHanoiGuide /> : <MiniHanoiGuide />}

          <View style={styles.introButtonRow}>
            {introMode === 'practice' && returnToGame ? (
              <Pressable
                accessibilityRole="button"
                onPress={returnToGame}
                style={({ pressed }) => [styles.arrowButton, pressed && styles.buttonPressed]}
              >
                <Image
                  contentFit="contain"
                  pointerEvents="none"
                  source={leftArrowImage}
                  style={styles.arrowButtonImage}
                />
                <Text style={styles.arrowButtonLabel}>{PRACTICE_TEXT.goToGame}</Text>
              </Pressable>
            ) : null}
            {introMode === 'game' && startPractice ? (
              <Pressable
                accessibilityRole="button"
                onPress={startPractice}
                style={({ pressed }) => [styles.arrowButton, pressed && styles.buttonPressed]}
              >
                <Image
                  contentFit="contain"
                  pointerEvents="none"
                  source={leftArrowImage}
                  style={styles.arrowButtonImage}
                />
                <Text style={styles.arrowButtonLabel}>연습문제</Text>
              </Pressable>
            ) : null}
            <Pressable
              accessibilityLabel="start tower of hanoi session"
              accessibilityRole="button"
              onPress={startGame}
              style={({ pressed }) => [
                styles.arrowButton,
                pressed && styles.buttonPressed,
              ]}
            >
              <Image
                contentFit="contain"
                pointerEvents="none"
                source={rightArrowImage}
                style={styles.arrowButtonImage}
              />
              <Text style={styles.arrowButtonLabel}>
                {introMode === 'practice' ? PRACTICE_TEXT.start : INTRO_TEXT.start}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  return (
    <ImageMountGate
      sources={imageSources}
      style={[styles.gameShell, responsiveStyles.gameShell]}
    >
      <View
        ref={boardRef}
        onLayout={handleBoardLayout}
        style={[styles.board, responsiveStyles.board]}
      >
        <View style={[styles.topRow, responsiveStyles.topRow]}>
          <View style={[styles.centerInfo, responsiveStyles.centerInfo]}>
            <Text style={[styles.infoText, responsiveStyles.infoText]}>이동 {moveCount}</Text>
            <Text style={[styles.infoText, responsiveStyles.infoText]}>
              최소 {minMoves}
            </Text>
          </View>
        </View>

        {warningMessage ? (
          <View
            style={[
              styles.warningBanner,
              responsiveStyles.warningBanner,
              introMode === 'practice' && styles.practiceWarningBanner,
            ]}
          >
            <Text style={[styles.warningText, responsiveStyles.warningText]}>{warningMessage}</Text>
          </View>
        ) : null}

        {introMode === 'practice' ? (
          <PracticePlayingGuide
            guideText={practiceGuideText}
            moveCount={moveCount}
            stepNumber={practiceGuideStep}
            title={practiceGuideTitle}
          />
        ) : null}

        <Image
          contentFit="contain"
          contentPosition="bottom center"
          pointerEvents="none"
          source={hanoiPoleImage}
          style={styles.poleBoardImage}
        />

        {POLE_IDS.map((poleId) => {
          const isSource = poleId === puzzle.sourcePole;
          const isTarget = poleId === puzzle.targetPole;

          if (!isSource && !isTarget) {
            return null;
          }

          return (
            <View
              key={`${poleId}-label`}
              style={[styles.poleLabel, POLE_LANE_POSITIONS[poleId]]}
            >
              <Text style={[styles.poleHint, responsiveStyles.poleHint]}>
                {isSource ? '시작' : '도착'}
              </Text>
            </View>
          );
        })}

        {POLE_IDS.map((poleId) => {
          const stack = puzzle.poles[poleId];
          const topDiskId = stack[stack.length - 1]?.id;

          return (
            <View
              key={poleId}
              style={[styles.poleLane, POLE_LANE_POSITIONS[poleId]]}
            >
              <View style={styles.diskStack}>
                {practiceHint?.targetPole === poleId ? (
                  <HintDisk
                    disk={practiceHint.disk}
                    diskCount={diskCount}
                    diskImageSource={
                      introMode === 'practice'
                        ? HANOI_DISK_IMAGE_SOURCES[practiceHint.disk.size]
                        : undefined
                    }
                    level={level}
                    positionIndex={stack.length}
                    responsiveStyles={responsiveStyles}
                  />
                ) : null}
                {stack.map((disk, index) => {
                  const isTop = disk.id === topDiskId;

                  return (
                    <DraggableDisk
                      key={disk.id}
                      canDrag={
                        isTop &&
                        (introMode !== 'practice' ||
                          (practiceCanMove && practiceHint?.disk.id === disk.id))
                      }
                      dragScale={boardDragScale}
                      disk={disk}
                      diskCount={diskCount}
                      diskImageSource={HANOI_DISK_IMAGE_SOURCES[disk.size]}
                      draggingDiskId={draggingDiskId}
                      isPracticeHint={practiceHint?.disk.id === disk.id && isTop}
                      level={level}
                      onDragEnd={finishDrag}
                      onDragStart={() => startDiskDrag(poleId, disk.id)}
                      phaseCleared={phaseCleared}
                      positionIndex={index}
                      responsiveStyles={responsiveStyles}
                      sharedDragPosition={dragPosition}
                    />
                  );
                })}
              </View>
            </View>
          );
        })}
      </View>
    </ImageMountGate>
  );

}

function MiniHanoiGuide() {
  return (
    <View style={styles.guideWrap}>
      <View style={styles.miniBoard}>
        <Image
          contentFit="cover"
          pointerEvents="none"
          source={introIvoryPaperTextureImage}
          style={styles.miniBoardBackground}
        />
        <View pointerEvents="none" style={styles.hanoiIntroContent}>
          <Image
            contentFit="contain"
            pointerEvents="none"
            source={hanoiIntroImage}
            style={styles.hanoiIntroImage}
          />
          <View style={styles.hanoiIntroLabelRow}>
            <Text style={styles.hanoiIntroLabel}>시작</Text>
            <Text style={[styles.hanoiIntroLabel, styles.hanoiIntroMiddleLabel]}>중간</Text>
            <Text style={[styles.hanoiIntroLabel, styles.hanoiIntroTargetLabel]}>도착</Text>
          </View>
        </View>
      </View>

    </View>
  );
}

function PracticeHanoiGuide() {
  return (
    <View style={styles.practiceGuideWrap}>
      <View style={styles.practiceRuleCard}>
        <Text style={styles.practiceRuleTitle}>원반 2개는 3번 움직이면 끝나요.</Text>
        <Text style={styles.practiceRuleText}>작은 원반을 잠깐 다른 기둥에 두고, 큰 원반을 먼저 목표 기둥으로 옮겨요.</Text>
      </View>

      <View style={styles.practiceStepRow}>
        <PracticeStep number="1" text={PRACTICE_TEXT.stepOne} />
        <PracticeStep number="2" text={PRACTICE_TEXT.stepTwo} />
        <PracticeStep number="3" text={PRACTICE_TEXT.stepThree} />
      </View>
    </View>
  );
}

function PracticeStep({ number, text }: { number: string; text: string }) {
  return (
    <View style={styles.practiceStepCard}>
      <View style={styles.practiceStepBadge}>
        <Text style={styles.practiceStepNumber}>{number}</Text>
      </View>
      <Text style={styles.practiceStepText}>{text}</Text>
    </View>
  );
}

function PracticePlayingGuide({
  guideText: providedGuideText,
  moveCount,
  stepNumber,
  title,
}: {
  guideText?: string;
  moveCount: number;
  stepNumber?: number | null;
  title?: string;
}) {
  const currentStep = Math.min(moveCount, 2);
  const guideText = [
    '작은 원반을 가운데 기둥으로 옮겨요.',
    '큰 원반을 목표 기둥으로 옮겨요.',
    '작은 원반을 목표 기둥으로 옮겨요.',
  ][currentStep];
  const displayedGuideText = providedGuideText ?? guideText;
  const displayedStepNumber = stepNumber == null ? '!' : stepNumber;

  return (
    <View pointerEvents="none" style={styles.practicePlayingGuide}>
      <View style={styles.practicePlayingBadge}>
        <Text style={styles.practicePlayingBadgeText}>{displayedStepNumber}</Text>
      </View>
      <View style={styles.practicePlayingCopy}>
        <Text style={styles.practicePlayingTitle}>{title ?? '이번에 옮길 원반'}</Text>
        <Text style={styles.practicePlayingStepText}>{displayedGuideText}</Text>
      </View>
    </View>
  );
}

function HintDisk({
  disk,
  diskCount,
  diskImageSource,
  level,
  positionIndex,
  responsiveStyles,
}: {
  disk: Disk;
  diskCount: number;
  diskImageSource?: ImageSourcePropType;
  level: Level;
  positionIndex: number;
  responsiveStyles: ResponsiveStyles;
}) {
  const diskPixelWidth = diskWidth(disk.size, diskCount, responsiveStyles.scale);
  const diskPixelHeight = scaleValue(30, responsiveStyles.scale);

  return (
    <View
      pointerEvents="none"
      style={[
        styles.disk,
        styles.practiceGhostDisk,
        {
          backgroundColor: diskImageSource ? 'transparent' : getDiskDisplayColor(disk),
          bottom: diskBottom(positionIndex, level, responsiveStyles.scale),
          width: diskPixelWidth,
        },
        responsiveStyles.disk,
        diskImageSource ? styles.imageDisk : null,
      ]}
    >
      {diskImageSource ? (
        <HanoiDiskImage
          diskSize={disk.size}
          height={diskPixelHeight}
          source={diskImageSource}
          width={diskPixelWidth}
        />
      ) : (
        <View style={[styles.diskHole, responsiveStyles.diskHole]} />
      )}
    </View>
  );
}

function getPracticeMoveHint(puzzle: PuzzleState) {
  const targetPole: PoleId = 'c';
  const largeDisk = findDiskBySize(puzzle, 2);
  const smallDisk = findDiskBySize(puzzle, 1);

  if (!largeDisk || !smallDisk) {
    return null;
  }

  if (largeDisk.pole !== targetPole) {
    if (smallDisk.pole === largeDisk.pole || smallDisk.pole === targetPole) {
      return {
        disk: smallDisk.disk,
        targetPole: getSparePole(largeDisk.pole, targetPole),
      };
    }

    return {
      disk: largeDisk.disk,
      targetPole,
    };
  }

  if (smallDisk.pole !== targetPole) {
    return {
      disk: smallDisk.disk,
      targetPole,
    };
  }

  return null;
}

function findDiskBySize(puzzle: PuzzleState, size: number) {
  for (const poleId of POLE_IDS) {
    const disk = puzzle.poles[poleId].find((currentDisk) => currentDisk.size === size);

    if (disk) {
      return { disk, pole: poleId };
    }
  }

  return null;
}

function getSparePole(firstPole: PoleId, secondPole: PoleId) {
  return POLE_IDS.find((poleId) => poleId !== firstPole && poleId !== secondPole) ?? 'b';
}

function DraggableDisk({
  canDrag,
  dragScale,
  disk,
  diskCount,
  diskImageSource,
  draggingDiskId,
  isPracticeHint,
  level,
  onDragEnd,
  onDragStart,
  phaseCleared,
  positionIndex,
  responsiveStyles,
  sharedDragPosition,
}: DraggableDiskProps) {
  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => canDrag && !phaseCleared,
        onMoveShouldSetPanResponder: (_event, gestureState) =>
          canDrag &&
          !phaseCleared &&
          (Math.abs(gestureState.dx) > 4 || Math.abs(gestureState.dy) > 4),
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          onDragStart();
        },
        onPanResponderMove: (_event, gestureState) => {
          const coordinateScale = dragScale > 0 ? dragScale : 1;
          sharedDragPosition.setValue({
            x: gestureState.dx / coordinateScale,
            y: gestureState.dy / coordinateScale,
          });
        },
        onPanResponderRelease: (_event, gestureState) => {
          onDragEnd(gestureState.moveX, gestureState.moveY, gestureState.dx);
        },
        onPanResponderTerminate: (_event, gestureState) => {
          onDragEnd(gestureState.moveX, gestureState.moveY, gestureState.dx);
        },
      }),
    [canDrag, dragScale, onDragEnd, onDragStart, phaseCleared, sharedDragPosition],
  );

  const diskPixelWidth = diskWidth(disk.size, diskCount, responsiveStyles.scale);
  const diskPixelHeight = scaleValue(30, responsiveStyles.scale);

  return (
    <Animated.View
      {...(canDrag ? responder.panHandlers : {})}
      hitSlop={DISK_TOUCH_HIT_SLOP}
      style={[
        styles.disk,
        {
          backgroundColor: diskImageSource ? 'transparent' : getDiskDisplayColor(disk),
          bottom: diskBottom(positionIndex, level, responsiveStyles.scale),
          width: diskPixelWidth,
        },
        responsiveStyles.disk,
        diskImageSource ? styles.imageDisk : null,
        isPracticeHint && styles.practiceHintDisk,
        canDrag && styles.draggableDisk,
        canDrag && responsiveStyles.draggableDisk,
        draggingDiskId === disk.id && {
          transform: sharedDragPosition.getTranslateTransform(),
          zIndex: 20,
        },
      ]}
    >
      {diskImageSource ? (
        <HanoiDiskImage
          diskSize={disk.size}
          height={diskPixelHeight}
          source={diskImageSource}
          width={diskPixelWidth}
        />
      ) : (
        <>
          <View style={[styles.diskShade, responsiveStyles.diskShade]} />
          <View style={[styles.diskGloss, responsiveStyles.diskGloss]} />
          <View style={[styles.diskHole, responsiveStyles.diskHole]} />
          <View style={[styles.diskHoleInner, responsiveStyles.diskHoleInner]} />
        </>
      )}
    </Animated.View>
  );
}

function HanoiDiskImage({
  diskSize,
  height,
  source,
  width,
}: {
  diskSize: number;
  height: number;
  source: ImageSourcePropType;
  width: number;
}) {
  const metrics = HANOI_DISK_IMAGE_METRICS[diskSize];

  if (!metrics) {
    return null;
  }

  return (
    <Image
      contentFit="fill"
      pointerEvents="none"
      source={source}
      style={[
        styles.diskImage,
        {
          height: height * (HANOI_DISK_IMAGE_CANVAS.height / metrics.diskHeight),
          left: -metrics.minX * (width / metrics.diskWidth),
          top: -metrics.minY * (height / metrics.diskHeight),
          width: width * (HANOI_DISK_IMAGE_CANVAS.width / metrics.diskWidth),
        },
      ]}
    />
  );
}

function getDiskDisplayColor(disk: Disk) {
  return SOFT_DISK_COLORS[disk.size - 1] ?? disk.color;
}


function createResponsiveStyles(boardWidth: number) {
  const scale =
    boardWidth > 0
      ? clamp(boardWidth / RESPONSIVE_BASE_BOARD_WIDTH, MIN_UI_SCALE, MAX_UI_SCALE)
      : 1;

  return {
    scale,
    board: {
      borderRadius: scaleValue(8, scale),
    },
    centerInfo: {
      gap: scaleValue(10, scale),
    },
    disk: {
      borderWidth: Math.max(1, scaleValue(2.5, scale)),
      height: scaleValue(30, scale),
    },
    diskGloss: {
      height: scaleValue(7, scale),
      left: scaleValue(10, scale),
      right: scaleValue(10, scale),
      top: scaleValue(4, scale),
    },
    diskHole: {
      height: scaleValue(10, scale),
      width: scaleValue(30, scale),
    },
    diskHoleInner: {
      height: scaleValue(4, scale),
      width: scaleValue(18, scale),
    },
    diskShade: {
      bottom: scaleValue(1, scale),
      left: scaleValue(6, scale),
      right: scaleValue(6, scale),
      top: scaleValue(10, scale),
    },
    draggableDisk: {
      shadowRadius: scaleValue(5, scale),
    },
    gameShell: {
      padding: 0,
    },
    infoText: {
      fontSize: scaleValue(13, scale),
    },
    introArea: {
      fontSize: scaleValue(17, scale),
    },
    introCard: {
      borderRadius: scaleValue(18, scale),
      paddingHorizontal: scaleValue(28, scale),
      paddingVertical: scaleValue(24, scale),
    },
    introDescription: {
      fontSize: scaleValue(17, scale),
      lineHeight: scaleValue(25, scale),
      marginBottom: scaleValue(22, scale),
    },
    introTitle: {
      fontSize: scaleValue(30, scale),
      marginBottom: scaleValue(12, scale),
    },
    poleHint: {
      fontSize: scaleValue(21, scale),
    },
    startButton: {
      borderRadius: scaleValue(12, scale),
      minWidth: scaleValue(140, scale),
      paddingHorizontal: scaleValue(20, scale),
      paddingVertical: scaleValue(12, scale),
    },
    startButtonText: {
      fontSize: scaleValue(16, scale),
    },
    topRow: {
      gap: scaleValue(12, scale),
      minHeight: scaleValue(40, scale),
    },
    warningBanner: {
      borderRadius: scaleValue(14, scale),
      borderWidth: Math.max(1, scaleValue(2, scale)),
      paddingHorizontal: scaleValue(14, scale),
      paddingVertical: scaleValue(8, scale),
      top: scaleValue(52, scale),
    },
    warningText: {
      fontSize: scaleValue(13, scale),
    },
  };
}

function scaleValue(value: number, scale: number) {
  return Math.round(value * scale);
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(value, max));
}
