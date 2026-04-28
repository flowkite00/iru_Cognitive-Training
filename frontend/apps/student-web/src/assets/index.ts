import backgroundImage from './images/background.png'
import blueBalloonImage from './images/games/attention/go_nogo_blue_balloon.png'
import soundTapCandyImage from './images/games/attention/sound-tap/candy.png'
import soundTapIcecreamImage from './images/games/attention/sound-tap/icecream.png'
import redBalloonImage from './images/games/attention/go_nogo_red_balloon.png'
import focusSectionImage from './images/mainpage/focus-section.png'
import languageSectionImage from './images/mainpage/language-section.png'
import memorySectionImage from './images/mainpage/memory-section.png'
import problemSolvingSectionImage from './images/mainpage/problem-solving-section.png'
import shadowLevel1OptionAImage from './images/shadow/level1/option_A_waterdrop.png'
import shadowLevel1OptionBImage from './images/shadow/level1/option_B_heart.png'
import shadowLevel1OptionCImage from './images/shadow/level1/option_C_spade.png'
import shadowLevel1OptionDImage from './images/shadow/level1/option_D_shield.png'
import shadowLevel1ProblemImage from './images/shadow/level1/problem.png'
import shadowLevel2HelperImage from './images/shadow/level2/angle.png'
import shadowLevel2OptionAImage from './images/shadow/level2/option_a.png'
import shadowLevel2OptionBImage from './images/shadow/level2/option_b.png'
import shadowLevel2OptionCImage from './images/shadow/level2/option_c.png'
import shadowLevel2OptionDImage from './images/shadow/level2/option_d.png'
import shadowLevel2ProblemImage from './images/shadow/level2/problem.png'
import shadowLevel4OptionAImage from './images/shadow/level4/option_a.png'
import shadowLevel4OptionBImage from './images/shadow/level4/option_b.png'
import shadowLevel4OptionCImage from './images/shadow/level4/option_c.png'
import shadowLevel4OptionDImage from './images/shadow/level4/option_d.png'
import shadowLevel4ProblemImage from './images/shadow/level4/problem.png'
import hanoiBoardImage from './images/hanoi/hanoi.png'
import learningCenterImage from './images/learning-center.png'
import candyFluffImage from './images/n-back/candy-fluff.png'
import churrosImage from './images/n-back/churros.png'
import popcornImage from './images/n-back/popcorn.png'
import storeImage from './images/n-back/store.png'
import puzzleOption1Image from './images/puzzle/option-1-correct.png'
import puzzleOption2Image from './images/puzzle/option-2.png'
import puzzleOption3Image from './images/puzzle/option-3.png'
import puzzleOption4Image from './images/puzzle/option-4.png'
import puzzleBoardImage from './images/puzzle/question.png'
import ravenBoardImage from './images/raven/raven_lv3_q20_board.png'
import ravenOption1Image from './images/raven/raven_lv3_q20_option_1.png'
import ravenOption2Image from './images/raven/raven_lv3_q20_option_2.png'
import ravenOption3Image from './images/raven/raven_lv3_q20_option_3.png'
import ravenOption4Image from './images/raven/raven_lv3_q20_option_4.png'
import blueStarImage from './images/star-position/blue-star.png'
import greenStarImage from './images/star-position/green-star.png'
import purpleStarImage from './images/star-position/purple-star.png'
import redStarImage from './images/star-position/red-star.png'
import yellowStarImage from './images/star-position/yellow-star.png'
import animalCastReferenceImage from './images/situational-speaking/references/animal-cast-reference.png'

export const mapAssets = {
  background: backgroundImage,
  focusSection: focusSectionImage,
  languageSection: languageSectionImage,
  learningCenter: learningCenterImage,
  memorySection: memorySectionImage,
  problemSolvingSection: problemSolvingSectionImage,
} as const

export const attentionAssets = {
  goNoGo: {
    blueBalloon: blueBalloonImage,
    redBalloon: redBalloonImage,
  },
  soundTap: {
    nonTarget: soundTapIcecreamImage,
    target: soundTapCandyImage,
  },
  shadowMatch: [
    {
      id: 'level1',
      guideText: '\uBB38\uC81C\uC640 \uAC19\uC740 \uBAA8\uC591\uC758 \uADF8\uB9BC\uC790\uB97C \uACE8\uB77C\uC8FC\uC138\uC694.',
      problemImage: shadowLevel1ProblemImage,
      options: [
        { id: 'A', image: shadowLevel1OptionAImage, label: 'A' },
        { id: 'B', image: shadowLevel1OptionBImage, label: 'B' },
        { id: 'C', image: shadowLevel1OptionCImage, label: 'C' },
        { id: 'D', image: shadowLevel1OptionDImage, label: 'D' },
      ],
    },
    {
      id: 'level2',
      guideText: '\uAC01\uB3C4\uB97C \uBCF4\uACE0 \uAC19\uC740 \uBAA8\uC591\uC758 \uADF8\uB9BC\uC790\uB97C \uACE8\uB77C\uC8FC\uC138\uC694.',
      helperImage: shadowLevel2HelperImage,
      helperImagePosition: 'side',
      problemImage: shadowLevel2ProblemImage,
      options: [
        { id: 'A', image: shadowLevel2OptionAImage, label: 'A' },
        { id: 'B', image: shadowLevel2OptionBImage, label: 'B' },
        { id: 'C', image: shadowLevel2OptionCImage, label: 'C' },
        { id: 'D', image: shadowLevel2OptionDImage, label: 'D' },
      ],
    },
    {
      id: 'level4',
      guideText: '\uB3CC\uB824\uC11C \uBCF4\uACE0 \uAC19\uC740 \uBAA8\uC591\uC758 \uADF8\uB9BC\uC790\uB97C \uACE8\uB77C\uC8FC\uC138\uC694.',
      problemImage: shadowLevel4ProblemImage,
      options: [
        { id: 'A', image: shadowLevel4OptionAImage, label: 'A' },
        { id: 'B', image: shadowLevel4OptionBImage, label: 'B' },
        { id: 'C', image: shadowLevel4OptionCImage, label: 'C' },
        { id: 'D', image: shadowLevel4OptionDImage, label: 'D' },
      ],
    },
  ],
} as const

export const memoryAssets = {
  nBack: {
    store: storeImage,
    snacks: [candyFluffImage, popcornImage, candyFluffImage, churrosImage, churrosImage, popcornImage],
  },
  starPosition: {
    stars: [yellowStarImage, blueStarImage, redStarImage, greenStarImage, purpleStarImage],
  },
} as const

export const problemSolvingAssets = {
  hanoi: {
    board: hanoiBoardImage,
  },
  puzzle: {
    board: puzzleBoardImage,
    options: [puzzleOption1Image, puzzleOption2Image, puzzleOption3Image, puzzleOption4Image],
    answer: puzzleOption1Image,
  },
  raven: {
    board: ravenBoardImage,
    options: [ravenOption1Image, ravenOption2Image, ravenOption3Image, ravenOption4Image],
    answer: ravenOption1Image,
  },
} as const

export const languageAssets = {
  situationalSpeaking: {
    animalCast: animalCastReferenceImage,
  },
} as const
