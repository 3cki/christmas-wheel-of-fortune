/** A reindeer running to the right. Its legs carry data-leg and its nose data-nose for the race. */
export function Reindeer({ className }: { className?: string }) {
  return (
    <svg viewBox="0 -10 130 120" className={className} aria-hidden>
      <g stroke="#5d3420" strokeWidth={8} strokeLinecap="round">
        <path data-leg="front" d="M34 68v34" />
        <path data-leg="back" d="M46 68v34" />
        <path data-leg="back" d="M74 68v34" />
        <path data-leg="front" d="M84 68v34" />
      </g>
      <path d="M18 52Q8 44 12 36 24 40 28 48z" fill="#fff" />
      <path
        d="M22 56Q26 42 56 44 74 46 82 30L98 34Q98 62 88 74 60 84 34 78 22 72 22 56z"
        fill="#8a5233"
      />
      <path d="M40 77Q62 84 86 75 88 70 91 62 66 74 40 77z" fill="#b57b52" />
      <path
        d="M80 34Q80 18 96 18 104 18 114 28 122 32 118 40 108 46 94 44 82 44 80 34z"
        fill="#8a5233"
      />
      <path d="M82 24Q70 20 70 12 82 12 88 20z" fill="#b57b52" />
      <circle cx={99} cy={28} r={3} fill="#241019" />
      <circle data-nose cx={118} cy={33} r={7} fill="#e6262f" />
      <path
        d="M90 18Q84 4 88-8M87 2Q78 0 76-8M96 18Q98 4 108-4M100 6Q100-2 96-8"
        fill="none"
        stroke="#5d3420"
        strokeWidth={4}
        strokeLinecap="round"
      />
      <path d="M80 50Q90 56 96 48" fill="none" stroke="#e6262f" strokeWidth={6} />
    </svg>
  );
}
