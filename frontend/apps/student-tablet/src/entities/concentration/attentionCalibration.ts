import type { AttentionFrameSample } from './types';

export type AttentionCalibrationState = {
  baselineEAR: number | null;
  calibrationGazeDeviation: number | null;
  acceptedSamples: number;
  startedAtMs: number | null;
  updatedAtMs: number | null;
};

export const createInitialAttentionCalibration = (): AttentionCalibrationState => ({
  baselineEAR: null,
  calibrationGazeDeviation: null,
  acceptedSamples: 0,
  startedAtMs: null,
  updatedAtMs: null,
});

export const updateAttentionCalibration = (
  current: AttentionCalibrationState,
  sample: AttentionFrameSample,
): AttentionCalibrationState => {
  const avgEAR = sample.avgEAR;
  const gazeDeviation = sample.gazeDeviation;
  const canUseSample =
    sample.facePresent &&
    avgEAR != null &&
    avgEAR >= 0.18 &&
    gazeDeviation != null &&
    gazeDeviation <= 0.4 &&
    sample.attentionState !== 'AWAY' &&
    sample.pluginStatus === 'ok';

  if (!canUseSample || current.acceptedSamples >= 150) {
    return current;
  }

  if (avgEAR == null || gazeDeviation == null) {
    return current;
  }

  const acceptedSamples = current.acceptedSamples + 1;
  const weight = acceptedSamples === 1 ? 1 : 1 / acceptedSamples;
  const baselineEAR =
    current.baselineEAR == null
      ? avgEAR
      : current.baselineEAR * (1 - weight) + avgEAR * weight;
  const calibrationGazeDeviation =
    current.calibrationGazeDeviation == null
      ? gazeDeviation
      : current.calibrationGazeDeviation * (1 - weight) +
        gazeDeviation * weight;

  return {
    baselineEAR: Math.round(baselineEAR * 10000) / 10000,
    calibrationGazeDeviation: Math.round(calibrationGazeDeviation * 10000) / 10000,
    acceptedSamples,
    startedAtMs: current.startedAtMs ?? sample.timestampMs,
    updatedAtMs: sample.timestampMs,
  };
};
