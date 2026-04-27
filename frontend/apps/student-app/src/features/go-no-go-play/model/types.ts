export type GoNoGoStimulusType = 'GO' | 'NOGO';

export type GoNoGoTrial = {
  order: number;
  stimulusType: GoNoGoStimulusType;
};

export type GoNoGoPhase = 'intro' | 'fixation' | 'stimulus' | 'feedback' | 'done';
