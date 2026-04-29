import { useCallback, useEffect, useRef, useState } from 'react'
import {
  FaceLandmarker,
  FilesetResolver,
  type Classifications,
  type FaceLandmarkerResult,
  type Matrix,
  type NormalizedLandmark,
} from '@mediapipe/tasks-vision'

import { router } from '../../router'

type CameraStatus =
  | 'idle'
  | 'loading'
  | 'model-error'
  | 'scanning'
  | 'aligning'
  | 'authenticating'
  | 'authenticated'
  | 'blocked'
  | 'done'

type HeadPose = {
  pitch?: number
  roll?: number
  yaw?: number
}

type FaceBox = {
  height: number
  width: number
  x: number
  y: number
}

type CalibrationState = {
  acceptedSamples: number
  baselineEAR: number | null
  calibrationGazeDeviation: number | null
  startedAtMs: number | null
  updatedAtMs: number | null
}

type MotionSnapshot = {
  area: number
  centerX: number
  centerY: number
  headPose: HeadPose
  landmarks: NormalizedLandmark[]
  timestampMs: number
}

type FaceSample = {
  avgEAR: number | null
  confidence: number
  faceCenteredScore: number
  faceCount: number
  facePresent: boolean
  gazeDeviation: number | null
  headAway: boolean
  headPose: HeadPose
  inputQualityScore: number
  landmarksCount: number
  selectedFaceArea: number
  timestampMs: number
}

type MediaPipeFaceResult = {
  blendshapes: Record<string, number>
  confidence: number
  faceCount: number
  facePresent: boolean
  facialTransformationMatrix?: number[]
  frameHeight: number
  frameWidth: number
  landmarks: NormalizedLandmark[]
  landmarksCount: number
  timestampMs: number
}

type MotionEvaluation = {
  level: 'stable' | 'warn' | 'moving'
  reasons: string[]
}

const CALIBRATION_MS = 6000
const CALIBRATION_MIN_ACCEPTED_SAMPLES = 45
const MAX_CALIBRATION_SAMPLE_GAP_MS = 1500
const MIN_RECOGNITION_LANDMARKS = 478
const RECOGNITION_CONFIDENCE_THRESHOLD = 0.55
const MIN_ACCEPTED_EAR = 0.15
const MAX_ACCEPTED_GAZE_DEVIATION = 0.6
const MIN_ACCEPTED_FACE_AREA = 0.012
const MIN_INPUT_QUALITY_SCORE = 52
const MIN_FACE_DETECTED_SCORE = 45
const MIN_FACE_PRESENT_SCORE = 0.65
const MIN_ACCEPTED_FACE_CENTER_SCORE = 28
const MAX_ACCEPTED_CENTER_DELTA = 0.18
const MAX_ACCEPTED_HEAD_POSE_DELTA = 20
const MAX_ACCEPTED_LANDMARK_JITTER = 0.09
const MIN_RECOGNITION_PROGRESS = 0.08
const MEDIAPIPE_VERSION = '0.10.35'
const VISION_TASKS_WASM_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`
const FACE_LANDMARKER_MODEL_URL = '/face_landmarker.task'

const LEFT_EYE = [33, 160, 158, 133, 153, 144] as const
const RIGHT_EYE = [362, 385, 387, 263, 373, 380] as const
const LEFT_IRIS = [468, 469, 470, 471, 472] as const
const RIGHT_IRIS = [473, 474, 475, 476, 477] as const
const MOTION_STABILITY_LANDMARKS = [1, 10, 33, 133, 263, 362, 152, 234, 454] as const

export function FaceCheckPage() {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const landmarkerRef = useRef<FaceLandmarker | null>(null)
  const frameRef = useRef<number | null>(null)
  const scanFaceRef = useRef<() => void>(() => undefined)
  const updateAuthenticationStateRef = useRef<(result: MediaPipeFaceResult) => void>(
    () => undefined,
  )
  const calibrationRef = useRef(createInitialCalibrationState())
  const previousSampleRef = useRef<FaceSample | null>(null)
  const previousMotionSnapshotRef = useRef<MotionSnapshot | null>(null)
  const calibrationAnchorSnapshotRef = useRef<MotionSnapshot | null>(null)
  const lastAcceptedSampleAtRef = useRef<number | null>(null)
  const lastDebugLogAtRef = useRef(0)
  const isMountedRef = useRef(true)
  const [status, setStatus] = useState<CameraStatus>('idle')
  const [progress, setProgress] = useState(0)
  const [sampleStatusText, setSampleStatusText] = useState('0/45')
  const [statusText, setStatusText] = useState('카메라를 준비하고 있어요.')

  const resetCalibration = useCallback(() => {
    calibrationRef.current = createInitialCalibrationState()
    previousSampleRef.current = null
    previousMotionSnapshotRef.current = null
    calibrationAnchorSnapshotRef.current = null
    lastAcceptedSampleAtRef.current = null
    sessionStorage.removeItem('faceCheckLiveDebug')
    setProgress(0)
    setSampleStatusText('0/45')
  }, [])

  const stopDetection = useCallback(() => {
    if (frameRef.current !== null) {
      window.cancelAnimationFrame(frameRef.current)
      frameRef.current = null
    }
    resetCalibration()
  }, [resetCalibration])

  const closeLandmarker = useCallback(() => {
    landmarkerRef.current?.close()
    landmarkerRef.current = null
  }, [])

  const stopCamera = useCallback(() => {
    stopDetection()
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
  }, [stopDetection])

  const scanFace = useCallback(() => {
    const video = videoRef.current
    const landmarker = landmarkerRef.current

    if (!video || !landmarker || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
      frameRef.current = window.requestAnimationFrame(() => scanFaceRef.current())
      return
    }

    try {
      const rawResult = landmarker.detectForVideo(video, performance.now())

      if (!isMountedRef.current) {
        return
      }

      updateAuthenticationStateRef.current(
        toMediaPipeFaceResult(rawResult, {
          frameHeight: video.videoHeight,
          frameWidth: video.videoWidth,
          timestampMs: performance.now(),
        }),
      )
    } catch {
      if (isMountedRef.current) {
        setStatus('model-error')
        setStatusText('얼굴 인식 모델 실행 중 문제가 생겼어요. 다시 시도해주세요.')
      }
      return
    }

    frameRef.current = window.requestAnimationFrame(() => scanFaceRef.current())
  }, [])

  useEffect(() => {
    scanFaceRef.current = scanFace
  }, [scanFace])

  useEffect(() => {
    updateAuthenticationStateRef.current = updateAuthenticationState
  })

  const loadLandmarker = useCallback(async () => {
    if (landmarkerRef.current) {
      return landmarkerRef.current
    }

    const vision = await FilesetResolver.forVisionTasks(VISION_TASKS_WASM_URL)
    const landmarker = await FaceLandmarker.createFromOptions(vision, {
      baseOptions: {
        delegate: 'GPU',
        modelAssetPath: FACE_LANDMARKER_MODEL_URL,
      },
      minFaceDetectionConfidence: 0.55,
      minFacePresenceConfidence: 0.55,
      minTrackingConfidence: 0.55,
      numFaces: 1,
      outputFaceBlendshapes: true,
      outputFacialTransformationMatrixes: true,
      runningMode: 'VIDEO',
    })

    landmarkerRef.current = landmarker
    return landmarker
  }, [])

  const startCamera = useCallback(async () => {
    stopCamera()
    closeLandmarker()
    setStatus('loading')
    setStatusText('카메라와 얼굴 인식 모델을 불러오는 중이에요.')

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: 'user',
          height: { ideal: 720 },
          width: { ideal: 1280 },
        },
      })

      streamRef.current = stream

      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play().catch(() => undefined)
      }

      await loadLandmarker()

      if (!isMountedRef.current) {
        return
      }

      setStatus('scanning')
      setStatusText('얼굴을 화면 가운데에 맞춰주세요.')
      scanFace()
    } catch (error) {
      if (!isMountedRef.current) {
        return
      }

      if (error instanceof DOMException && error.name === 'NotAllowedError') {
        setStatus('blocked')
        setStatusText('카메라 권한이 필요해요. 브라우저에서 카메라를 허용해주세요.')
        return
      }

      setStatus('model-error')
      setStatusText('얼굴 인식 모델을 불러오지 못했어요. 인터넷 연결을 확인한 뒤 다시 시도해주세요.')
    }
  }, [closeLandmarker, loadLandmarker, scanFace, stopCamera])

  useEffect(() => {
    isMountedRef.current = true
    const startTimer = window.setTimeout(() => {
      void startCamera()
    }, 0)

    return () => {
      isMountedRef.current = false
      window.clearTimeout(startTimer)
      stopCamera()
      closeLandmarker()
    }
  }, [closeLandmarker, startCamera, stopCamera])

  const complete = () => {
    if (status !== 'authenticated') {
      return
    }

    const checkedAt = Date.now()
    const source = 'mediapipe-face-landmarker'
    const calibration = calibrationRef.current

    sessionStorage.setItem('faceCheckedAt', String(checkedAt))
    sessionStorage.setItem('faceCheckSource', source)
    sessionStorage.setItem(
      'faceCheckResult',
      JSON.stringify({
        acceptedSamples: calibration.acceptedSamples,
        baselineEAR: calibration.baselineEAR,
        calibrationGazeDeviation: calibration.calibrationGazeDeviation,
        calibrationMs: CALIBRATION_MS,
        checkedAt,
        progress,
        source,
      }),
    )
    setStatus('done')
    setStatusText('확인 완료!')
    stopCamera()
    closeLandmarker()
    window.setTimeout(() => router.navigate({ to: '/main' }), 450)
  }

  const canContinue = status === 'authenticated'

  return (
    <section className="screen camera-screen">
      <div className="camera-frame">
        <video autoPlay muted playsInline ref={videoRef} />
        <div
          className={`face-guide ${
            status === 'authenticating' || status === 'authenticated' ? 'is-detected' : ''
          }`}
        />
        {status === 'loading' || status === 'idle' ? <span>Camera</span> : null}
      </div>
      <div className={`prompt-box ${status === 'done' ? 'complete' : ''}`}>
        {statusText}
      </div>
      <div className="camera-status-pill" data-status={status}>
        {getStatusLabel(status)}
      </div>
      <div className="face-progress" aria-hidden="true">
        <span style={{ width: `${progress}%` }} />
      </div>
      <div className="face-sample-pill">{sampleStatusText}</div>
      <div className="action-row">
        <button className="secondary-button" onClick={startCamera} type="button">
          다시 인식
        </button>
        <button className="primary-button" disabled={!canContinue} onClick={complete} type="button">
          확인 완료
        </button>
      </div>
    </section>
  )

  function updateAuthenticationState(result: MediaPipeFaceResult) {
    if (status === 'authenticated') {
      return
    }

    if (!result.facePresent) {
      resetCalibration()
      setStatus('scanning')
      setStatusText('얼굴을 찾고 있어요.')
      return
    }

    const sample = createFaceSample(result)
    const previousAcceptedSamples = calibrationRef.current.acceptedSamples
    calibrationRef.current = updateCalibrationState(calibrationRef.current, sample)
    previousSampleRef.current = sample

    const faceBox = getLandmarkBounds(result.landmarks)
    const motionSnapshot =
      faceBox == null
        ? null
        : createMotionSnapshot({
            area: sample.selectedFaceArea,
            box: faceBox,
            headPose: sample.headPose,
            landmarks: result.landmarks,
            timestampMs: result.timestampMs,
          })
    const frameMotionState: MotionEvaluation =
      motionSnapshot == null
        ? { level: 'moving', reasons: ['no_motion_snapshot'] }
        : evaluateMotionState(previousMotionSnapshotRef.current, motionSnapshot)
    const anchorMotionState =
      motionSnapshot == null
        ? frameMotionState
        : evaluateMotionState(calibrationAnchorSnapshotRef.current, motionSnapshot)
    const motionState = stricterMotionState(frameMotionState, anchorMotionState)
    previousMotionSnapshotRef.current = motionSnapshot

    const distanceReasons = getDistanceBlockingReasons(sample)
    const sampleAccepted =
      calibrationRef.current.acceptedSamples > previousAcceptedSamples &&
      sample.landmarksCount >= MIN_RECOGNITION_LANDMARKS &&
      distanceReasons.length === 0 &&
      motionState.level !== 'moving' &&
      !sample.headAway

    writeFaceCheckDebug({
      accepted: sampleAccepted,
      distanceReasons,
      motionReasons: motionState.reasons,
      sample,
    })

    if (!sampleAccepted) {
      handleRejectedSample({ distanceReasons, motionState, sample })
      return
    }

    const lastAcceptedAt = lastAcceptedSampleAtRef.current
    if (lastAcceptedAt != null && result.timestampMs - lastAcceptedAt > MAX_CALIBRATION_SAMPLE_GAP_MS) {
      calibrationRef.current = createInitialCalibrationState()
      previousSampleRef.current = null
      calibrationAnchorSnapshotRef.current = null
      previousMotionSnapshotRef.current = motionSnapshot
      setProgress(0)
      setSampleStatusText('0/45')
      setStatus('aligning')
      setStatusText('기준에서 벗어나 다시 6초 동안 봐주세요.')
      return
    }

    const calibrationStartedAt =
      calibrationRef.current.startedAtMs ?? result.timestampMs
    calibrationRef.current.startedAtMs = calibrationStartedAt
    calibrationAnchorSnapshotRef.current ??= motionSnapshot
    lastAcceptedSampleAtRef.current = result.timestampMs

    const elapsedMs = result.timestampMs - calibrationStartedAt
    const elapsedProgress = elapsedMs / CALIBRATION_MS
    const sampleProgress = calibrationRef.current.acceptedSamples / CALIBRATION_MIN_ACCEPTED_SAMPLES
    const nextProgress = Math.max(
      Math.round(Math.min(elapsedProgress, sampleProgress) * 100),
      MIN_RECOGNITION_PROGRESS * 100,
    )

    setProgress(Math.min(100, nextProgress))
    setSampleStatusText(
      `${Math.min(calibrationRef.current.acceptedSamples, CALIBRATION_MIN_ACCEPTED_SAMPLES)}/${CALIBRATION_MIN_ACCEPTED_SAMPLES}`,
    )

    if (isCalibrationReady(calibrationRef.current, result.timestampMs)) {
      setProgress(100)
      setStatus('authenticated')
      setStatusText('얼굴 확인이 완료됐어요. 확인 완료를 눌러주세요.')
      return
    }

    setStatus('authenticating')
    setStatusText(
      `좋아요. ${Math.max(0, Math.ceil((CALIBRATION_MS - elapsedMs) / 1000))}초만 그대로 있어주세요.`,
    )
  }

  function handleRejectedSample({
    distanceReasons,
    motionState,
    sample,
  }: {
    distanceReasons: string[]
    motionState: MotionEvaluation
    sample: FaceSample
  }) {
    const lastAcceptedAt = lastAcceptedSampleAtRef.current
    if (lastAcceptedAt != null && sample.timestampMs - lastAcceptedAt > MAX_CALIBRATION_SAMPLE_GAP_MS) {
      resetCalibration()
      setStatus('aligning')
      setStatusText('기준에서 벗어나 다시 6초 동안 봐주세요.')
      return
    }

    setProgress(
      Math.max(
        progress,
        Math.min(
          96,
          Math.round((calibrationRef.current.acceptedSamples / CALIBRATION_MIN_ACCEPTED_SAMPLES) * 100),
        ),
      ),
    )
    setSampleStatusText(
      `${Math.min(calibrationRef.current.acceptedSamples, CALIBRATION_MIN_ACCEPTED_SAMPLES)}/${CALIBRATION_MIN_ACCEPTED_SAMPLES}`,
    )
    setStatus('aligning')
    setStatusText(firstBlockingReason({ distanceReasons, motionState, sample }))
  }

  function writeFaceCheckDebug({
    accepted,
    distanceReasons,
    motionReasons,
    sample,
  }: {
    accepted: boolean
    distanceReasons: string[]
    motionReasons: string[]
    sample: FaceSample
  }) {
    const calibration = calibrationRef.current
    const payload = {
      accepted,
      acceptedSamples: calibration.acceptedSamples,
      distanceReasons,
      metrics: {
        avgEAR: sample.avgEAR,
        confidence: sample.confidence,
        faceCenteredScore: sample.faceCenteredScore,
        gazeDeviation: sample.gazeDeviation,
        headAway: sample.headAway,
        inputQualityScore: sample.inputQualityScore,
        landmarksCount: sample.landmarksCount,
        selectedFaceArea: sample.selectedFaceArea,
      },
      motionReasons,
      requiredSamples: CALIBRATION_MIN_ACCEPTED_SAMPLES,
      status,
      timestampMs: Math.round(sample.timestampMs),
    }

    sessionStorage.setItem('faceCheckLiveDebug', JSON.stringify(payload))

    if (!import.meta.env.DEV || sample.timestampMs - lastDebugLogAtRef.current < 700) {
      return
    }

    lastDebugLogAtRef.current = sample.timestampMs
    console.debug('[face-check]', payload)
  }
}

function createInitialCalibrationState(): CalibrationState {
  return {
    acceptedSamples: 0,
    baselineEAR: null,
    calibrationGazeDeviation: null,
    startedAtMs: null,
    updatedAtMs: null,
  }
}

function updateCalibrationState(calibration: CalibrationState, sample: FaceSample): CalibrationState {
  const canUse =
    sample.facePresent &&
    sample.avgEAR != null &&
    sample.avgEAR >= MIN_ACCEPTED_EAR &&
    sample.gazeDeviation != null &&
    sample.gazeDeviation <= MAX_ACCEPTED_GAZE_DEVIATION &&
    sample.faceCenteredScore >= MIN_ACCEPTED_FACE_CENTER_SCORE &&
    sample.faceCount === 1

  if (!canUse) {
    return calibration
  }

  const acceptedSamples = calibration.acceptedSamples + 1
  const weight = acceptedSamples === 1 ? 1 : 1 / acceptedSamples

  return {
    acceptedSamples,
    baselineEAR: blendAverage(calibration.baselineEAR, sample.avgEAR, weight),
    calibrationGazeDeviation: blendAverage(
      calibration.calibrationGazeDeviation,
      sample.gazeDeviation,
      weight,
    ),
    startedAtMs: calibration.startedAtMs ?? sample.timestampMs,
    updatedAtMs: sample.timestampMs,
  }
}

function isCalibrationReady(calibration: CalibrationState, nowMs: number) {
  return (
    calibration.startedAtMs != null &&
    nowMs - calibration.startedAtMs >= CALIBRATION_MS &&
    calibration.acceptedSamples >= CALIBRATION_MIN_ACCEPTED_SAMPLES
  )
}

function toMediaPipeFaceResult(
  result: FaceLandmarkerResult,
  frame: { frameHeight: number; frameWidth: number; timestampMs: number },
): MediaPipeFaceResult {
  const landmarks = result.faceLandmarks[0] ?? []
  const blendshapes = blendshapesToRecord(result.faceBlendshapes[0])
  const facePresent = landmarks.length > 0

  return {
    blendshapes,
    confidence: confidenceFromBlendshapes(facePresent, blendshapes),
    faceCount: result.faceLandmarks.length,
    facePresent,
    facialTransformationMatrix: matrixToArray(result.facialTransformationMatrixes[0]),
    frameHeight: frame.frameHeight,
    frameWidth: frame.frameWidth,
    landmarks,
    landmarksCount: landmarks.length,
    timestampMs: frame.timestampMs,
  }
}

function createFaceSample(result: MediaPipeFaceResult): FaceSample {
  const leftEAR = result.facePresent ? calculateEAR(result.landmarks, LEFT_EYE) : null
  const rightEAR = result.facePresent ? calculateEAR(result.landmarks, RIGHT_EYE) : null
  const avgEAR =
    leftEAR != null && rightEAR != null ? round((leftEAR + rightEAR) / 2, 4) : null
  const gazeDeviation = result.facePresent
    ? gazeDeviationFromIris(result.landmarks) ?? gazeDeviationFromBlendshapes(result.blendshapes)
    : null
  const faceBox = getLandmarkBounds(result.landmarks)
  const selectedFaceArea = faceBox == null ? 0 : round(faceBox.width * faceBox.height, 4)
  const faceCenteredScore = score100(faceCenteredFromBox(faceBox))
  const faceDetectedScore = result.facePresent ? 100 : 0
  const inputQualityScore = inputQualityScoreFromMetrics({
    faceCenteredScore,
    faceDetectedScore,
  })
  const headPose = headPoseFromMatrix(result.facialTransformationMatrix)
  const headAway = isHeadAway(headPose)

  return {
    avgEAR,
    confidence: result.confidence,
    faceCenteredScore,
    faceCount: result.faceCount,
    facePresent: result.facePresent,
    gazeDeviation,
    headAway,
    headPose,
    inputQualityScore,
    landmarksCount: result.landmarksCount,
    selectedFaceArea,
    timestampMs: result.timestampMs,
  }
}

function getDistanceBlockingReasons(sample: FaceSample) {
  const reasons: string[] = []

  if (sample.selectedFaceArea < MIN_ACCEPTED_FACE_AREA) reasons.push('face_too_small')
  if (sample.inputQualityScore < MIN_INPUT_QUALITY_SCORE) reasons.push('low_quality')
  if (sample.facePresent ? 100 < MIN_FACE_DETECTED_SCORE : true) reasons.push('low_face_detection')
  if ((sample.facePresent ? 1 : 0) < MIN_FACE_PRESENT_SCORE) reasons.push('face_not_stable')
  if (sample.faceCenteredScore < MIN_ACCEPTED_FACE_CENTER_SCORE) reasons.push('bad_framing')

  return reasons
}

function firstBlockingReason({
  distanceReasons,
  motionState,
  sample,
}: {
  distanceReasons: string[]
  motionState: MotionEvaluation
  sample: FaceSample
}) {
  if (!sample.facePresent) return '얼굴을 찾고 있어요.'
  if (sample.landmarksCount < MIN_RECOGNITION_LANDMARKS) {
    return `얼굴 좌표를 충분히 받는 중이에요. ${sample.landmarksCount}/${MIN_RECOGNITION_LANDMARKS}`
  }
  if (distanceReasons.includes('face_too_small')) return '조금 더 가까이 와주세요.'
  if (distanceReasons.includes('bad_framing')) return '얼굴을 화면 가운데에 맞춰주세요.'
  if (motionState.level === 'moving') return '움직임이 커요. 잠시만 가만히 있어주세요.'
  if (sample.avgEAR == null || sample.avgEAR < MIN_ACCEPTED_EAR) return '눈을 편하게 떠주세요.'
  if (sample.gazeDeviation == null || sample.gazeDeviation > MAX_ACCEPTED_GAZE_DEVIATION) {
    return '화면 가운데를 바라봐주세요.'
  }
  if (sample.headAway) return '고개를 화면 쪽으로 돌려주세요.'
  if (sample.confidence < RECOGNITION_CONFIDENCE_THRESHOLD) return '얼굴이 조금 더 또렷하게 보이게 해주세요.'

  return '좋아요. 6초 동안 그대로 있어주세요.'
}

function createMotionSnapshot({
  area,
  box,
  headPose,
  landmarks,
  timestampMs,
}: {
  area: number
  box: FaceBox
  headPose: HeadPose
  landmarks: NormalizedLandmark[]
  timestampMs: number
}): MotionSnapshot {
  return {
    area,
    centerX: box.x + box.width / 2,
    centerY: box.y + box.height / 2,
    headPose,
    landmarks,
    timestampMs,
  }
}

function evaluateMotionState(
  previous: MotionSnapshot | null,
  current: MotionSnapshot,
): MotionEvaluation {
  if (previous == null || current.timestampMs - previous.timestampMs > 350) {
    return { level: 'stable', reasons: [] }
  }

  const scale = Math.max(Math.sqrt(Math.max(current.area, previous.area)), 0.12)
  const centerDelta =
    Math.sqrt((current.centerX - previous.centerX) ** 2 + (current.centerY - previous.centerY) ** 2) /
    scale
  const headPoseDelta = Math.max(
    Math.abs((current.headPose.yaw ?? 0) - (previous.headPose.yaw ?? 0)),
    Math.abs((current.headPose.pitch ?? 0) - (previous.headPose.pitch ?? 0)),
    Math.abs((current.headPose.roll ?? 0) - (previous.headPose.roll ?? 0)),
  )
  const landmarkJitter = landmarkJitterFromSnapshots(previous, current)
  const reasons: string[] = []

  if (centerDelta > MAX_ACCEPTED_CENTER_DELTA) reasons.push('face_moved')
  if (headPoseDelta > MAX_ACCEPTED_HEAD_POSE_DELTA) reasons.push('head_moved')
  if (landmarkJitter > MAX_ACCEPTED_LANDMARK_JITTER) reasons.push('landmark_jitter')

  return reasons.length > 0 ? { level: 'moving', reasons } : { level: 'stable', reasons: [] }
}

function stricterMotionState(first: MotionEvaluation, second: MotionEvaluation): MotionEvaluation {
  if (first.level === 'moving' || second.level === 'moving') {
    return {
      level: 'moving',
      reasons: Array.from(new Set([...first.reasons, ...second.reasons])),
    }
  }

  if (first.level === 'warn' || second.level === 'warn') {
    return {
      level: 'warn',
      reasons: Array.from(new Set([...first.reasons, ...second.reasons])),
    }
  }

  return first
}

function landmarkJitterFromSnapshots(previous: MotionSnapshot, current: MotionSnapshot) {
  const scale = Math.max(Math.sqrt(Math.max(current.area, previous.area)), 0.12)
  const centerDeltaX = current.centerX - previous.centerX
  const centerDeltaY = current.centerY - previous.centerY
  let sum = 0
  let count = 0

  MOTION_STABILITY_LANDMARKS.forEach((index) => {
    const previousPoint = previous.landmarks[index]
    const currentPoint = current.landmarks[index]

    if (!previousPoint || !currentPoint) {
      return
    }

    const dx = currentPoint.x - previousPoint.x - centerDeltaX
    const dy = currentPoint.y - previousPoint.y - centerDeltaY
    sum += (dx * dx + dy * dy) / (scale * scale)
    count += 1
  })

  return count === 0 ? 0 : Math.sqrt(sum / count)
}

function getLandmarkBounds(landmarks: NormalizedLandmark[]): FaceBox | null {
  if (landmarks.length === 0) {
    return null
  }

  const bounds = landmarks.reduce(
    (nextBounds, landmark) => ({
      maxX: Math.max(nextBounds.maxX, landmark.x),
      maxY: Math.max(nextBounds.maxY, landmark.y),
      minX: Math.min(nextBounds.minX, landmark.x),
      minY: Math.min(nextBounds.minY, landmark.y),
    }),
    {
      maxX: 0,
      maxY: 0,
      minX: 1,
      minY: 1,
    },
  )

  return {
    height: clamp01(bounds.maxY - bounds.minY),
    width: clamp01(bounds.maxX - bounds.minX),
    x: clamp01(bounds.minX),
    y: clamp01(bounds.minY),
  }
}

function faceCenteredFromBox(box: FaceBox | null) {
  if (!box) {
    return 0
  }

  const centerX = box.x + box.width / 2
  const centerY = box.y + box.height / 2
  const centerDistance = Math.sqrt((centerX - 0.5) ** 2 + (centerY - 0.5) ** 2)
  const sizeScore = clamp01((box.width * box.height - 0.04) / 0.18)
  return clamp01((1 - centerDistance / 0.45) * 0.75 + sizeScore * 0.25)
}

function calculateEAR(
  landmarks: NormalizedLandmark[],
  indexes: readonly [number, number, number, number, number, number],
) {
  const [p1, p2, p3, p4, p5, p6] = indexes.map((index) => landmarks[index])
  const horizontal = distance(p1, p4)

  if (!p1 || !p2 || !p3 || !p4 || !p5 || !p6 || horizontal <= 0) {
    return null
  }

  return round((distance(p2, p6) + distance(p3, p5)) / (2 * horizontal), 4)
}

function gazeDeviationFromIris(landmarks: NormalizedLandmark[]) {
  if (landmarks.length < MIN_RECOGNITION_LANDMARKS) {
    return null
  }

  const leftIris = averageLandmarks(landmarks, LEFT_IRIS)
  const rightIris = averageLandmarks(landmarks, RIGHT_IRIS)
  const leftOuter = landmarks[33]
  const leftInner = landmarks[133]
  const rightInner = landmarks[362]
  const rightOuter = landmarks[263]

  if (!leftIris || !rightIris || !leftOuter || !leftInner || !rightInner || !rightOuter) {
    return null
  }

  const leftEyeCenter = {
    x: (leftOuter.x + leftInner.x) / 2,
    y: (leftOuter.y + leftInner.y) / 2,
  }
  const rightEyeCenter = {
    x: (rightInner.x + rightOuter.x) / 2,
    y: (rightInner.y + rightOuter.y) / 2,
  }
  const leftEyeWidth = Math.max(distance(leftOuter, leftInner), 0.0001)
  const rightEyeWidth = Math.max(distance(rightInner, rightOuter), 0.0001)
  const leftDeviation =
    Math.sqrt((leftIris.x - leftEyeCenter.x) ** 2 + (leftIris.y - leftEyeCenter.y) ** 2) /
    leftEyeWidth
  const rightDeviation =
    Math.sqrt((rightIris.x - rightEyeCenter.x) ** 2 + (rightIris.y - rightEyeCenter.y) ** 2) /
    rightEyeWidth

  return round(clamp01((leftDeviation + rightDeviation) / 2 / 0.42), 4)
}

function gazeDeviationFromBlendshapes(blendshapes: Record<string, number>) {
  const horizontal = Math.max(
    blendshape(blendshapes, 'eyeLookOutLeft'),
    blendshape(blendshapes, 'eyeLookOutRight'),
    blendshape(blendshapes, 'eyeLookInLeft'),
    blendshape(blendshapes, 'eyeLookInRight'),
  )
  const vertical = Math.max(
    blendshape(blendshapes, 'eyeLookUpLeft'),
    blendshape(blendshapes, 'eyeLookUpRight'),
    blendshape(blendshapes, 'eyeLookDownLeft'),
    blendshape(blendshapes, 'eyeLookDownRight'),
  )

  return round(Math.max(horizontal, vertical), 4)
}

function headPoseFromMatrix(matrix: number[] | undefined): HeadPose {
  if (!matrix || matrix.length < 16) {
    return {}
  }

  const r00 = matrix[0]
  const r10 = matrix[1]
  const r11 = matrix[5]
  const r12 = matrix[9]
  const r20 = matrix[2]
  const r21 = matrix[6]
  const r22 = matrix[10]
  const sy = Math.sqrt(r00 * r00 + r10 * r10)
  const singular = sy < 1e-6
  const radiansToDegrees = 180 / Math.PI

  if (singular) {
    return {
      pitch: round(Math.atan2(-r12, r11) * radiansToDegrees, 1),
      roll: 0,
      yaw: round(Math.atan2(-r20, sy) * radiansToDegrees, 1),
    }
  }

  return {
    pitch: round(Math.atan2(r21, r22) * radiansToDegrees, 1),
    roll: round(Math.atan2(r10, r00) * radiansToDegrees, 1),
    yaw: round(Math.atan2(-r20, sy) * radiansToDegrees, 1),
  }
}

function isHeadAway(pose: HeadPose) {
  return (
    Math.abs(pose.yaw ?? 0) >= 30 ||
    Math.abs(pose.pitch ?? 0) >= 20 ||
    Math.abs(pose.roll ?? 0) >= 25
  )
}

function inputQualityScoreFromMetrics({
  faceCenteredScore,
  faceDetectedScore,
}: {
  faceCenteredScore: number
  faceDetectedScore: number
}) {
  return score100(
    clamp01(
      (faceDetectedScore / 100) * 0.3 +
        (faceCenteredScore / 100) * 0.2 +
        0.8 * 0.2 +
        1 * 0.15 +
        1 * 0.1 +
        1 * 0.05,
    ),
  )
}

function confidenceFromBlendshapes(facePresent: boolean, blendshapes: Record<string, number>) {
  if (!facePresent) {
    return 0
  }

  const neutral = blendshapes.neutral
  return typeof neutral === 'number' ? Math.max(0.5, Math.min(1, neutral + 0.35)) : 0.85
}

function blendshapesToRecord(classifications: Classifications | undefined) {
  return (
    classifications?.categories.reduce<Record<string, number>>((nextBlendshapes, category) => {
      nextBlendshapes[category.categoryName] = category.score
      return nextBlendshapes
    }, {}) ?? {}
  )
}

function matrixToArray(matrix: Matrix | undefined) {
  return matrix?.data ? [...matrix.data] : undefined
}

function averageLandmarks(landmarks: NormalizedLandmark[], indexes: readonly number[]) {
  const points = indexes
    .map((index) => landmarks[index])
    .filter((point): point is NormalizedLandmark => point != null)

  if (points.length === 0) {
    return undefined
  }

  return {
    x: points.reduce((sum, point) => sum + point.x, 0) / points.length,
    y: points.reduce((sum, point) => sum + point.y, 0) / points.length,
    z: points.reduce((sum, point) => sum + (point.z ?? 0), 0) / points.length,
  }
}

function distance(a?: NormalizedLandmark, b?: NormalizedLandmark) {
  if (!a || !b) {
    return 0
  }

  const dz = (a.z ?? 0) - (b.z ?? 0)
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2 + dz ** 2)
}

function blendshape(blendshapes: Record<string, number>, name: string) {
  return clamp01(blendshapes[name] ?? 0)
}

function blendAverage(current: number | null, incoming: number | null, weight: number) {
  if (incoming == null) {
    return current
  }

  return round(current == null ? incoming : current * (1 - weight) + incoming * weight, 4)
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

function clamp01(value: number) {
  return clamp(value, 0, 1)
}

function round(value: number, digits = 3) {
  const scale = 10 ** digits
  return Math.round(value * scale) / scale
}

function score100(value: number) {
  return Math.round(clamp01(value) * 100)
}

function getStatusLabel(status: CameraStatus) {
  switch (status) {
    case 'authenticated':
      return 'FACE OK'
    case 'authenticating':
      return '6 SEC CHECK'
    case 'blocked':
      return 'CAMERA BLOCKED'
    case 'model-error':
      return 'MODEL ERROR'
    default:
      return 'CHECKING'
  }
}
