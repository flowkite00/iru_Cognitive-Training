import {
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'

import {
  DigitSpanMemoryGameScreen,
  GoNoGoGameScreen,
  InferenceSpeakingGameScreen,
  NBackGameScreen,
  PuzzleMatchGame,
  RavenGame,
  ShadowMatchGameScreen,
  SituationalSpeakingGameScreen,
  SoundTapGameScreen,
  StarPositionMemoryGameScreen,
  TowerOfHanoiGame,
  VocabularyContextGameScreen,
} from './features/games'
import { AgeEntryPage } from './pages/age-entry/AgeEntryPage'
import { AreaPage } from './pages/area/AreaPage'
import { CompletePage } from './pages/complete/CompletePage'
import { FaceCheckPage } from './pages/face-check/FaceCheckPage'
import { MainPage } from './pages/main/MainPage'
import { SessionPage } from './pages/session/SessionPage'
import { RootLayout } from './shared/layout'

const rootRoute = createRootRoute({ component: RootLayout })

const routes = [
  createRoute({ getParentRoute: () => rootRoute, path: '/', component: AgeEntryPage }),
  createRoute({ getParentRoute: () => rootRoute, path: '/session', component: SessionPage }),
  createRoute({ getParentRoute: () => rootRoute, path: '/face-check', component: FaceCheckPage }),
  createRoute({ getParentRoute: () => rootRoute, path: '/main', component: MainPage }),
  createRoute({ getParentRoute: () => rootRoute, path: '/complete', component: CompletePage }),
  createRoute({ getParentRoute: () => rootRoute, path: '/areas/attention', component: () => <AreaPage areaId="attention" /> }),
  createRoute({ getParentRoute: () => rootRoute, path: '/areas/memory', component: () => <AreaPage areaId="memory" /> }),
  createRoute({ getParentRoute: () => rootRoute, path: '/areas/language', component: () => <AreaPage areaId="language" /> }),
  createRoute({ getParentRoute: () => rootRoute, path: '/areas/problem-solving', component: () => <AreaPage areaId="problem-solving" /> }),
  createRoute({ getParentRoute: () => rootRoute, path: '/games/attention/go-no-go', component: GoNoGoGameScreen }),
  createRoute({ getParentRoute: () => rootRoute, path: '/games/attention/sound-tap', component: SoundTapGameScreen }),
  createRoute({ getParentRoute: () => rootRoute, path: '/games/attention/shadow-match', component: ShadowMatchGameScreen }),
  createRoute({ getParentRoute: () => rootRoute, path: '/games/memory/n-back', component: NBackGameScreen }),
  createRoute({ getParentRoute: () => rootRoute, path: '/games/memory/star-position', component: StarPositionMemoryGameScreen }),
  createRoute({ getParentRoute: () => rootRoute, path: '/games/memory/digit-span', component: DigitSpanMemoryGameScreen }),
  createRoute({ getParentRoute: () => rootRoute, path: '/games/language/vocabulary-context', component: VocabularyContextGameScreen }),
  createRoute({ getParentRoute: () => rootRoute, path: '/games/language/inference-speaking', component: InferenceSpeakingGameScreen }),
  createRoute({ getParentRoute: () => rootRoute, path: '/games/language/situational-speaking', component: SituationalSpeakingGameScreen }),
  createRoute({ getParentRoute: () => rootRoute, path: '/games/problem-solving/tower-of-hanoi', component: TowerOfHanoiGame }),
  createRoute({ getParentRoute: () => rootRoute, path: '/games/problem-solving/raven-matrices', component: RavenGame }),
  createRoute({ getParentRoute: () => rootRoute, path: '/games/problem-solving/puzzle-match', component: PuzzleMatchGame }),
]

export const router = createRouter({ routeTree: rootRoute.addChildren(routes) })

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
