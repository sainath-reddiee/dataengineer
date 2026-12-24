// Animated coffee cup: steam rises a few times on load, then rests;
// hover/focus on the parent link replays it. Transform/opacity only,
// fixed 20px box — zero layout shift. Reduced motion: see index.css.
const CoffeeIcon = ({ className = 'h-5 w-5' }) => (
  <svg className={`deh-coffee-icon ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path className="deh-coffee-steam deh-coffee-steam-a" d="M8 2.5c0 1-1 1.4-1 2.5" />
    <path className="deh-coffee-steam deh-coffee-steam-b" d="M12 2.5c0 1-1 1.4-1 2.5" />
    <g className="deh-coffee-cup">
      <path d="M4 9h13v5a5 5 0 0 1-5 5h-3a5 5 0 0 1-5-5V9Z" />
      <path d="M17 10h1.5a2.5 2.5 0 0 1 0 5H17" />
      <path d="M4 21h14" />
    </g>
  </svg>
);
export default CoffeeIcon;
