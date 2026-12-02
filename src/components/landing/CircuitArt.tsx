interface CircuitArtProps {
  className?: string;
  /** `hero` = grand motif de fond, `card` = motif compact. */
  variant?: 'hero' | 'card';
}

/** Illustration PCB vectorielle : aucun asset externe, entièrement stylable. */
export function CircuitArt({ className = '', variant = 'card' }: CircuitArtProps) {
  const traces = [
    'M40 120 H180 V200 H300 V120 H460 V60',
    'M20 260 H140 V340 H260 V260 H420 V200 H560',
    'M60 420 H200 V360 H340 V440 H500 V520',
    'M120 540 H240 V480 H380 V560 H540',
    'M300 40 V160 H400 V300 H520 V400',
    'M80 60 V160 H220 V80',
  ];

  return (
    <svg
      viewBox="0 0 600 600"
      fill="none"
      aria-hidden="true"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <g
        stroke="currentColor"
        strokeWidth={variant === 'hero' ? 2 : 3}
        strokeLinecap="round"
        opacity="0.55"
      >
        {traces.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      <g fill="currentColor" opacity="0.75">
        {[
          [180, 200],
          [300, 120],
          [140, 340],
          [260, 260],
          [420, 200],
          [200, 360],
          [340, 440],
          [240, 480],
          [400, 300],
          [220, 80],
        ].map(([cx, cy]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="7" />
        ))}
      </g>
      <g opacity="0.85">
        <rect
          x="250"
          y="230"
          width="110"
          height="90"
          rx="6"
          stroke="currentColor"
          strokeWidth="3"
        />
        <rect x="268" y="248" width="74" height="54" rx="3" fill="currentColor" opacity="0.18" />
        <rect x="70" y="150" width="70" height="50" rx="4" stroke="currentColor" strokeWidth="2" />
        <rect x="450" y="430" width="80" height="60" rx="4" stroke="currentColor" strokeWidth="2" />
      </g>
      <g fill="currentColor" opacity="0.4">
        {Array.from({ length: 8 }, (_, i) => (
          <rect key={i} x={262 + i * 10} y="216" width="5" height="14" rx="1" />
        ))}
        {Array.from({ length: 8 }, (_, i) => (
          <rect key={`b${i}`} x={262 + i * 10} y="320" width="5" height="14" rx="1" />
        ))}
      </g>
    </svg>
  );
}
