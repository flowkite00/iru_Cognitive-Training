import type { AttentionFrameSample } from './types';
import {
  ATTENTION_RUNTIME_CONFIG,
  createCalibrationState,
  isCalibrationReady,
  type CalibrationState,
  updateCalibrationState,
} from './model/attentionRuntimeModel';

export type AttentionCalibrationState = CalibrationState;

export const ATTENTION_CALIBRATION_ACCEPTED_SAMPLES =
  ATTENTION_RUNTIME_CONFIG.calibrationMinAcceptedSamples;

export const createInitialAttentionCalibration = (): AttentionCalibrationState =>
  createCalibrationState();

export const updateAttentionCalibration = (
  current: AttentionCalibrationState,
  sample: AttentionFrameSample,
): AttentionCalibrationState =>
  updateCalibrationState(current, {
    timestampMs: sample.timestampMs,
    facePresent: sample.facePresent,
    avgEAR: sample.avgEAR,
    gazeDeviation: sample.gazeDeviation,
    faceDetectedScore: sample.faceDetectedScore,
    headPose_yaw: sample.headPose.yaw ?? 0,
    headPose_pitch: sample.headPose.pitch ?? 0,
    headPose_roll: sample.headPose.roll ?? 0,
    faceCenteredScore: sample.faceCenteredScore,
    selectedFaceArea: sample.selectedFaceArea,
    frameMotion: sample.opticalFlowMean ?? 0,
    brightness: sample.brightnessMean ?? 0,
  });

export const isAttentionCalibrationReady = (
  calibration: AttentionCalibrationState,
  nowMs: number,
): boolean => isCalibrationReady(calibration.startedAtMs, calibration, nowMs);
