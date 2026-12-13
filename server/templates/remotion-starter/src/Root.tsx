import React from 'react';
import { Composition } from 'remotion';
import { MainVideo } from './MainVideo';

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="MainVideo"
      component={MainVideo}
      durationInFrames={__DURATION_FRAMES__}
      fps={30}
      width={__WIDTH__}
      height={__HEIGHT__}
    />
  );
};
