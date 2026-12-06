import { useEffect, useState } from 'react';

interface KuyaCeeMascotProps {
  mode: 'walk' | 'ask' | 'onboarding';
  outfit?: 'csu-green' | 'golden-sun' | 'midnight-blue' | 'crimson-scholar';
  className?: string;
}

const WALK_FRAMES = [
  '/assets/figma/kuya-walk-a.svg',
  '/assets/figma/kuya-walk-b.svg',
  '/assets/figma/kuya-walk-c.svg',
  '/assets/figma/kuya-walk-d.svg',
];

const OUTFIT_FILTERS: Record<NonNullable<KuyaCeeMascotProps['outfit']>, string> = {
  'csu-green': 'none',
  'golden-sun': 'hue-rotate(-95deg) saturate(1.15)',
  'midnight-blue': 'hue-rotate(55deg) saturate(1.1)',
  'crimson-scholar': 'hue-rotate(155deg) saturate(1.1)',
};

export function KuyaCeeMascot({
  mode,
  outfit = 'csu-green',
  className = '',
}: KuyaCeeMascotProps) {
  const [frameIdx, setFrameIdx] = useState(0);

  // Per Figma component spec: Walk A-B-C-D plays at 8fps (125ms per frame)
  useEffect(() => {
    if (mode !== 'walk') {
      setFrameIdx(0);
      return;
    }
    const timer = window.setInterval(() => {
      setFrameIdx((prev) => (prev + 1) % WALK_FRAMES.length);
    }, 125);
    return () => window.clearInterval(timer);
  }, [mode]);

  const src =
    mode === 'onboarding'
      ? '/assets/figma/kuya-onboarding.svg'
      : mode === 'ask'
        ? '/assets/figma/kuya-ask-wave.svg'
        : WALK_FRAMES[frameIdx];

  return (
    <img
      src={src}
      alt="Kuya Cee mascot"
      draggable={false}
      style={{ filter: OUTFIT_FILTERS[outfit] }}
      className={`select-none object-contain drop-shadow-[0_10px_14px_rgba(13,51,38,0.28)] ${
        mode === 'walk' ? 'animate-walk-bob' : ''
      } ${className}`}
    />
  );
}
