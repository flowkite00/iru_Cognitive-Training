import { GameLayout } from '@/src/widgets/game-layout';
import { SituationalSpeakingGame } from '@/src/widgets/situational-speaking';

export default function SituationalSpeakingScreen() {
  return (
    <GameLayout activeGameId="situational-speaking" areaId="language">
      <SituationalSpeakingGame />
    </GameLayout>
  );
}
