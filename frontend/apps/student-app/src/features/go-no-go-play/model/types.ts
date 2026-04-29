export type GoNoGoStimulusType = 'GO' | 'NOGO';

export type GoNoGoTrial = {
  difficultyLevel?: number;
  fixationMs?: number;
  order: number;
  stimulusMs?: number;
  stimulusType: GoNoGoStimulusType;
};

export type GoNoGoPhase = 'intro' | 'fixation' | 'stimulus' | 'feedback' | 'done';
