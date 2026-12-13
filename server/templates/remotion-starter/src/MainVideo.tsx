import React from 'react';
import { AbsoluteFill } from 'remotion';

export const MainVideo: React.FC = () => {
  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#F2F2EE',
        color: '#0A0A0A',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: 'sans-serif',
        fontSize: 48,
        fontWeight: 800
      }}
    >
      Motion Director Studio · Ready
    </AbsoluteFill>
  );
};
