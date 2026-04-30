import { useCallback, useEffect, useRef } from 'react'
import {
  FaceLandmarker,
  FilesetResolver,
  type Classifications,
  type FaceLandmarkerResult,
  type Matrix,
} from '@mediapipe/tasks-vision'

import type { AreaId, GameId } from '../../../entities/training'
import type { LearningSessionId } from '../../session-flow/model/store'
import type {
  MediaPipeFaceResult,
  NormalizedLandmark,
} from '../model/types'
import { useAttentionMonitor } from '../model/useAttentionMonitor'

type AttentionCameraLayerProps = {
  areaId: AreaId
  gameId: GameId
  isActive: boolean
  sessionId: LearningSessionId
}

const ATTENTION_MONITORING_FPS = 4
const MEDIAPIPE_VERSION = '0.10.35'
const VISION_TASKS_WASM_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`
const FACE_LANDMARKER_MODEL_URL = '/face_landmarker.task'

export function AttentionCameraLayer({
  areaId,
  gameId,
  isActive,
  sessionId,
}: AttentionCameraLayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const landmarkerRef = useRef<FaceLandmarker | null>(null)
  const frameRef = useRef<number | null>(null)
  const scanFaceRef = useRef<(() => void) | null>(null)
  const lastProcessedAtRef = useRef(0)
  const isMountedRef = useRef(true)
  const { handleMediaPipeResult } = useAttentionMonitor({ areaId, gameId, sessionId })

  const stopDetection = useCallback(() => {
    if (frameRef.current !== null) {
      window.cancelAnimationFrame(frameRef.current)
      frameRef.current = null
    }
  }, [])

  const stopCamera = useCallback(() => {
    stopDetection()
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
  }, [stopDetection])

  const closeLandmarker = useCallback(() => {
    landmarkerRef.current?.close()
    landmarkerRef.current = null
  }, [])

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
      minFaceDetectionConfidence: 0.5,
      minFacePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
      numFaces: 1,
      outputFaceBlendshapes: true,
      outputFacialTransformationMatrixes: true,
      runningMode: 'VIDEO',
    })

    landmarkerRef.current = landmarker
    return landmarker
  }, [])

  const scheduleNextScan = useCallback(() => {
    frameRef.current = window.requestAnimationFrame(() => {
      scanFaceRef.current?.()
    })
  }, [])

  const scanFace = useCallback(() => {
    const video = videoRef.current
    const landmarker = landmarkerRef.current
    const now = performance.now()

    if (!isActive || !video || !landmarker || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
      scheduleNextScan()
      return
    }

    if (now - lastProcessedAtRef.current < 1000 / ATTENTION_MONITORING_FPS) {
      scheduleNextScan()
      return
    }

    lastProcessedAtRef.current = now

    try {
      const rawResult = landmarker.detectForVideo(video, now)

      if (isMountedRef.current) {
        handleMediaPipeResult(
          toMediaPipeFaceResult(rawResult, {
            frameHeight: video.videoHeight,
            frameWidth: video.videoWidth,
            timestampMs: Date.now(),
          }),
        )
      }
    } catch (error) {
      if (isMountedRef.current) {
        handleMediaPipeResult(createUnavailableResult(error))
      }
    }

    scheduleNextScan()
  }, [handleMediaPipeResult, isActive, scheduleNextScan])

  useEffect(() => {
    scanFaceRef.current = scanFace
  }, [scanFace])

  useEffect(() => {
    isMountedRef.current = true

    if (!isActive) {
      stopCamera()
      closeLandmarker()
      return undefined
    }

    let cancelled = false

    async function startCamera() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: 'user',
            height: { ideal: 720 },
            width: { ideal: 1280 },
          },
        })

        if (cancelled || !isMountedRef.current) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }

        streamRef.current = stream

        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play().catch(() => undefined)
        }

        await loadLandmarker()

        if (!cancelled && isMountedRef.current) {
          scanFaceRef.current?.()
        }
      } catch (error) {
        if (isMountedRef.current) {
          handleMediaPipeResult(createUnavailableResult(error))
        }
      }
    }

    void startCamera()

    return () => {
      cancelled = true
      isMountedRef.current = false
      stopCamera()
      closeLandmarker()
    }
  }, [closeLandmarker, handleMediaPipeResult, isActive, loadLandmarker, scanFace, stopCamera])

  return (
    <video
      aria-hidden="true"
      autoPlay
      muted
      playsInline
      ref={videoRef}
      style={{
        height: 1,
        left: -9999,
        opacity: 0,
        pointerEvents: 'none',
        position: 'fixed',
        top: -9999,
        width: 1,
      }}
    />
  )
}

function toMediaPipeFaceResult(
  result: FaceLandmarkerResult,
  frame: { frameHeight: number; frameWidth: number; timestampMs: number },
): MediaPipeFaceResult {
  const landmarks = (result.faceLandmarks[0] ?? []) as NormalizedLandmark[]
  const blendshapes = blendshapesToRecord(result.faceBlendshapes[0])
  const facialTransformationMatrix = matrixToArray(result.facialTransformationMatrixes[0]) ?? []
  const facePresent = landmarks.length > 0

  return {
    blendshapes,
    confidence: confidenceFromBlendshapes(facePresent, blendshapes),
    faceCount: result.faceLandmarks.length,
    facePresent,
    faces: [
      {
        blendshapes,
        facialTransformationMatrix,
        index: 0,
        landmarks,
      },
    ],
    facialTransformationMatrix,
    frameHeight: frame.frameHeight,
    frameWidth: frame.frameWidth,
    landmarks,
    landmarksCount: landmarks.length,
    pluginStatus: 'ok',
    status: 'ok',
    timestampMs: frame.timestampMs,
  }
}

function createUnavailableResult(error: unknown): MediaPipeFaceResult {
  return {
    blendshapes: {},
    confidence: 0,
    error: error instanceof Error ? error.message : String(error),
    faceCount: 0,
    facePresent: false,
    faces: [],
    landmarks: [],
    landmarksCount: 0,
    pluginStatus: 'error',
    status: 'error',
    timestampMs: Date.now(),
  }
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

function confidenceFromBlendshapes(facePresent: boolean, blendshapes: Record<string, number>) {
  if (!facePresent) {
    return 0
  }

  const neutral = blendshapes.neutral
  return typeof neutral === 'number' ? Math.max(0.5, Math.min(1, neutral + 0.35)) : 0.85
}
