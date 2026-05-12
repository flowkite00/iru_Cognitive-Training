import { Image } from 'expo-image';
import { useMemo, type ReactNode } from 'react';
import {
  Animated,
  PanResponder,
  Pressable,  Text,
  View,
} from 'react-native';

import hanoiBackgroundImage from '@/assets/images/hanoi/hanoi-background.png';
import hanoiPoleBlueImage from '@/assets/images/hanoi/hanoi-pole-blue.png';
import hanoiPoleLavenderImage from '@/assets/images/hanoi/hanoi-pole-lavender.png';
import hanoiPolePeachImage from '@/assets/images/hanoi/hanoi-pole-peach.png';
import hanoiRibbonLabelImage from '@/assets/images/hanoi/hanoi-ribbon-label.png';
import { GAME_STAGE_WIDTH } from '@/src/shared/ui';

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
  draggingDiskId: string | null;
  isPracticeHint?: boolean;
  level: Level;
  onDragEnd: (moveX: number, moveY: number) => void;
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
  bottom: 18,
  left: 28,
  right: 28,
  top: 18,
} as const;
const SOFT_DISK_COLORS = ['#8fd6a0', '#c98be2', '#f29a7b', '#76cfd8'] as const;
const POLE_IMAGES = {
  a: hanoiPoleBlueImage,
  b: hanoiPoleLavenderImage,
  c: hanoiPolePeachImage,
} as const;

const INTRO_TEXT = {
  area: '문제해결',
  title: '하노이 탑 - 원반 옮기기',
  description: '원반을 하나씩 옮겨요. 모든 원반을 오른쪽 도착 기둥에 차곡차곡 쌓아보세요.',
  ruleMove: '하나씩 옮겨요',
  ruleSmall: '작은 원반 위에 큰 원반은 안 돼요',
  ruleGoal: '도착 기둥에 모두 모아요',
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

  if (phase === 'cleared' && introMode === 'practice') {
    return (
      <View style={[styles.gameShell, responsiveStyles.gameShell]}>
        <View style={styles.centerContent}>
          <Text style={styles.areaText}>{INTRO_TEXT.area}</Text>
          <Text style={styles.title}>{PRACTICE_TEXT.completeTitle}</Text>
          <Text style={styles.description}>{PRACTICE_TEXT.completeBody}</Text>
          <View style={styles.actionRow}>
            <Pressable
              accessibilityRole="button"
              onPress={startGame}
              style={({ pressed }) => [styles.secondaryButton, pressed && styles.buttonPressed]}
            >
              <Text style={styles.secondaryButtonText}>{PRACTICE_TEXT.retry}</Text>
            </Pressable>
            {returnToGame ? (
              <Pressable
                accessibilityRole="button"
                onPress={returnToGame}
                style={({ pressed }) => [styles.startButton, pressed && styles.buttonPressed]}
              >
                <Text style={styles.startButtonText}>{PRACTICE_TEXT.goToGame}</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>
    );
  }

  if (phase === 'timed-out' && introMode === 'practice') {
    return (
      <View style={[styles.gameShell, responsiveStyles.gameShell]}>
        <View style={styles.centerContent}>
          <Text style={styles.areaText}>{INTRO_TEXT.area}</Text>
          <Text style={styles.title}>{PRACTICE_TEXT.timeoutTitle}</Text>
          <Text style={styles.description}>{PRACTICE_TEXT.timeoutBody}</Text>
          <View style={styles.actionRow}>
            <Pressable
              accessibilityRole="button"
              onPress={startGame}
              style={({ pressed }) => [styles.secondaryButton, pressed && styles.buttonPressed]}
            >
              <Text style={styles.secondaryButtonText}>{PRACTICE_TEXT.retry}</Text>
            </Pressable>
            {returnToGame ? (
              <Pressable
                accessibilityRole="button"
                onPress={returnToGame}
                style={({ pressed }) => [styles.startButton, pressed && styles.buttonPressed]}
              >
                <Text style={styles.startButtonText}>{PRACTICE_TEXT.goToGame}</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>
    );
  }

  if (phase === 'cleared' || phase === 'timed-out') {
    return <View style={[styles.gameShell, responsiveStyles.gameShell]} />;
  }

  if (phase === 'intro') {
    return (
      <View style={[styles.gameShell, responsiveStyles.gameShell]}>
        <View style={styles.centerContent}>
          <Text style={styles.areaText}>{INTRO_TEXT.area}</Text>
          <Text style={styles.title}>
            {introMode === 'practice' ? PRACTICE_TEXT.title : INTRO_TEXT.title}
          </Text>
          <Text style={styles.description}>
            {introMode === 'practice' ? PRACTICE_TEXT.description : INTRO_TEXT.description}
          </Text>
          {introMode === 'practice' ? <PracticeHanoiGuide /> : <MiniHanoiGuide />}

          <View style={styles.actionRow}>
            {introMode === 'practice' && returnToGame ? (
              <Pressable
                accessibilityRole="button"
                onPress={returnToGame}
                style={({ pressed }) => [styles.secondaryButton, pressed && styles.buttonPressed]}
              >
                <Text style={styles.secondaryButtonText}>{PRACTICE_TEXT.goToGame}</Text>
              </Pressable>
            ) : null}
            {introMode === 'game' && startPractice ? (
              <Pressable
                accessibilityRole="button"
                onPress={startPractice}
                style={({ pressed }) => [styles.secondaryButton, pressed && styles.buttonPressed]}
              >
                <Text style={styles.secondaryButtonText}>연습문제</Text>
              </Pressable>
            ) : null}
            <Pressable
              accessibilityLabel="start tower of hanoi session"
              accessibilityRole="button"
              onPress={startGame}
              style={({ pressed }) => [
                styles.startButton,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text style={styles.startButtonText}>
                {introMode === 'practice' ? PRACTICE_TEXT.start : INTRO_TEXT.start}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.gameShell, responsiveStyles.gameShell]}>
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

        <Image
          contentFit="cover"
          contentPosition="bottom center"
          pointerEvents="none"
          source={hanoiBackgroundImage}
          style={styles.boardImage}
        />

        {POLE_IDS.map((poleId) => (
          <View
            key={`${poleId}-pole-image`}
            pointerEvents="none"
            style={[styles.poleAssetSlot, POLE_LANE_POSITIONS[poleId]]}
          >
            <Image
              contentFit="contain"
              contentPosition="bottom center"
              source={POLE_IMAGES[poleId]}
              style={styles.poleAssetImage}
            />
          </View>
        ))}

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
              <Image
                contentFit="contain"
                pointerEvents="none"
                source={hanoiRibbonLabelImage}
                style={styles.poleRibbonImage}
              />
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
    </View>
  );

}

function MiniHanoiGuide() {
  return (
    <View style={styles.guideWrap}>
      <View style={styles.miniBoard}>
        <View style={styles.guideExamples}>
          <View style={[styles.ruleExample, styles.correctExample]}>
            <Text style={styles.exampleTitle}>좋아요!</Text>
            <MiniPole>
              <MiniDisk color={SOFT_DISK_COLORS[2]} width={132} />
              <MiniDisk color={SOFT_DISK_COLORS[1]} width={100} />
              <MiniDisk color={SOFT_DISK_COLORS[0]} width={68} />
            </MiniPole>
            <Text style={styles.exampleCaption}>작은 원반이 위!</Text>
          </View>

          <View style={[styles.ruleExample, styles.wrongExample]}>
            <Text style={styles.exampleTitle}>안 돼요!</Text>
            <MiniPole>
              <MiniDisk color={SOFT_DISK_COLORS[0]} width={68} />
              <MiniDisk color={SOFT_DISK_COLORS[2]} width={132} />
            </MiniPole>
            <Text style={styles.exampleCaption}>큰 원반은 위에 안 돼요.</Text>
          </View>

          <View style={[styles.ruleExample, styles.completeExample]}>
            <Text style={styles.exampleTitle}>완성!</Text>
            <MiniPole variant="target">
              <MiniDisk color={SOFT_DISK_COLORS[2]} width={132} />
              <MiniDisk color={SOFT_DISK_COLORS[1]} width={100} />
              <MiniDisk color={SOFT_DISK_COLORS[0]} width={68} />
            </MiniPole>
            <Text style={styles.exampleCaption}>도착 기둥에 모아요.</Text>
          </View>
        </View>
      </View>

      <View style={styles.ruleRow}>
        <Text style={styles.ruleText}>{INTRO_TEXT.ruleMove}</Text>
        <Text style={styles.ruleText}>{INTRO_TEXT.ruleSmall}</Text>
        <Text style={styles.ruleText}>{INTRO_TEXT.ruleGoal}</Text>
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
  level,
  positionIndex,
  responsiveStyles,
}: {
  disk: Disk;
  level: Level;
  positionIndex: number;
  responsiveStyles: ResponsiveStyles;
}) {
  return (
    <View
      pointerEvents="none"
      style={[
        styles.disk,
        styles.practiceGhostDisk,
        {
          backgroundColor: getDiskDisplayColor(disk),
          bottom: diskBottom(positionIndex, level, responsiveStyles.scale),
          width: diskWidth(disk.size, level, responsiveStyles.scale),
        },
        responsiveStyles.disk,
      ]}
    >
      <View style={[styles.diskHole, responsiveStyles.diskHole]} />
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

type MiniPoleProps = {
  children?: ReactNode;
  label?: string;
  variant?: 'source' | 'target';
};

function MiniPole({ children, label, variant }: MiniPoleProps) {
  return (
    <View style={[styles.miniPole, variant === 'target' && styles.targetPole]}>
      <View style={styles.miniRod} />
      <View style={styles.miniDiskStack}>{children}</View>
      <View style={styles.miniBase} />
      {label ? (
        <Text style={[styles.miniPoleLabel, variant === 'target' && styles.targetPoleLabel]}>
          {label}
        </Text>
      ) : null}
    </View>
  );
}

type MiniDiskProps = {
  color: string;
  width: number;
};

function MiniDisk({ color, width }: MiniDiskProps) {
  return (
    <View
      style={[
        styles.miniDisk,
        {
          backgroundColor: color,
          width,
        },
      ]}
    >
      <View style={styles.miniDiskGloss} />
    </View>
  );
}

function DraggableDisk({
  canDrag,
  dragScale,
  disk,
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
          onDragEnd(gestureState.moveX, gestureState.moveY);
        },
        onPanResponderTerminate: (_event, gestureState) => {
          onDragEnd(gestureState.moveX, gestureState.moveY);
        },
      }),
    [canDrag, dragScale, onDragEnd, onDragStart, phaseCleared, sharedDragPosition],
  );

  return (
    <Animated.View
      {...(canDrag ? responder.panHandlers : {})}
      hitSlop={DISK_TOUCH_HIT_SLOP}
      style={[
        styles.disk,
        {
          backgroundColor: getDiskDisplayColor(disk),
          bottom: diskBottom(positionIndex, level, responsiveStyles.scale),
          width: diskWidth(disk.size, level, responsiveStyles.scale),
        },
        responsiveStyles.disk,
        isPracticeHint && styles.practiceHintDisk,
        canDrag && styles.draggableDisk,
        canDrag && responsiveStyles.draggableDisk,
        draggingDiskId === disk.id && {
          transform: sharedDragPosition.getTranslateTransform(),
          zIndex: 20,
        },
      ]}
    >
      <View style={[styles.diskShade, responsiveStyles.diskShade]} />
      <View style={[styles.diskGloss, responsiveStyles.diskGloss]} />
      <View style={[styles.diskHole, responsiveStyles.diskHole]} />
      <View style={[styles.diskHoleInner, responsiveStyles.diskHoleInner]} />
    </Animated.View>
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
      fontSize: scaleValue(15, scale),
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
