/**
 * Original mechanism diagrams for the Production Atlas.
 * Decorative (aria-hidden): the chapter copy carries the meaning, so screen
 * readers are not read a pile of box labels. Labels are sized to stay
 * legible at phone width — the viewBox is narrow and text is large.
 * Colours come from the paper/ink/rust tokens so dark mode follows.
 */

const Box = ({ x, y, w, h, label, sub, hot = false }) => (
  <g>
    <rect
      x={x} y={y} width={w} height={h} rx="9"
      className={hot ? 'fill-rust-500/10 stroke-rust-500' : 'fill-paper-50 stroke-paper-500'}
      strokeWidth={hot ? 2 : 1.5}
    />
    <text
      x={x + w / 2} y={y + h / 2 + (sub ? -3 : 0)}
      textAnchor="middle" dominantBaseline="middle"
      className={`font-mono text-[13px] font-bold ${hot ? 'fill-rust-600' : 'fill-ink'}`}
    >
      {label}
    </text>
    {sub && (
      <text x={x + w / 2} y={y + h / 2 + 15} textAnchor="middle" className="fill-ink-faint font-mono text-[11px]">
        {sub}
      </text>
    )}
  </g>
);

const Arrow = ({ x1, y1, x2, y2 }) => (
  <g className="stroke-rust-500" strokeWidth="2.2">
    <line x1={x1} y1={y1} x2={x2 - 7} y2={y2} />
    <path d={`M${x2 - 8} ${y2 - 5} L${x2} ${y2} L${x2 - 8} ${y2 + 5} Z`} className="fill-rust-500 stroke-none" />
  </g>
);

const DIAGRAMS = {
  layers: (
    <>
      <Box x={30} y={14} w={240} h={32} label="BI · AI · APPS" />
      <Box x={30} y={56} w={240} h={32} label="GOLD — gated, modelled" hot />
      <Box x={30} y={98} w={240} h={32} label="SILVER — cleaned, keyed" />
      <Box x={30} y={140} w={240} h={32} label="BRONZE — raw, replayable" />
    </>
  ),
  iceberg: (
    <>
      <Box x={20} y={58} w={120} h={64} label="PARQUET" sub="data files" />
      <Arrow x1={146} y1={90} x2={176} y2={90} />
      <Box x={182} y={20} w={108} h={40} label="SNAPSHOT" hot />
      <Box x={182} y={70} w={108} h={40} label="MANIFESTS" />
      <Box x={182} y={120} w={108} h={40} label="METADATA" />
      <text x={80} y={38} textAnchor="middle" className="fill-rust-600 font-mono text-[13px] font-bold">
        time travel ↺
      </text>
    </>
  ),
  mesh: (
    <>
      <Box x={8} y={62} w={84} h={52} label="DOMAIN A" />
      <Box x={108} y={14} w={84} h={52} label="DOMAIN B" hot />
      <Box x={108} y={110} w={84} h={52} label="DOMAIN C" />
      <Box x={208} y={62} w={84} h={52} label="PRODUCTS" />
      <Arrow x1={92} y1={80} x2={150} y2={44} />
      <Arrow x1={92} y1={96} x2={150} y2={132} />
      <Arrow x1={192} y1={44} x2={240} y2={80} />
      <Arrow x1={192} y1={132} x2={240} y2={96} />
    </>
  ),
  star: (
    <>
      <Box x={112} y={62} w={84} h={56} label="FACT" sub="grain set" hot />
      <Box x={8} y={12} w={80} h={42} label="date" />
      <Box x={8} y={126} w={80} h={42} label="product" />
      <Box x={212} y={12} w={80} h={42} label="customer" />
      <Box x={212} y={126} w={80} h={42} label="store" />
      <g className="stroke-rust-300" strokeWidth="2">
        <line x1={88} y1={36} x2={118} y2={68} />
        <line x1={88} y1={144} x2={118} y2={112} />
        <line x1={212} y1={36} x2={190} y2={68} />
        <line x1={212} y1={144} x2={190} y2={112} />
      </g>
    </>
  ),
  cdc: (
    <>
      <Box x={6} y={64} w={78} h={52} label="SOURCE" sub="OLTP" />
      <Arrow x1={88} y1={90} x2={118} y2={90} />
      <path d="M122 90 q14 -34 28 0 q14 34 28 0" fill="none" className="stroke-rust-500" strokeWidth="2.5" />
      <text x={150} y={44} textAnchor="middle" className="fill-rust-600 font-mono text-[13px] font-bold">
        insert · update · delete
      </text>
      <Arrow x1={182} y1={90} x2={212} y2={90} />
      <Box x={216} y={64} w={78} h={52} label="TARGET" sub="merged" hot />
    </>
  ),
  dag: (
    <>
      <Box x={8} y={70} w={72} h={44} label="EXTRACT" />
      <Box x={114} y={16} w={72} h={44} label="MODEL" hot />
      <Box x={114} y={122} w={72} h={44} label="TEST" />
      <Box x={220} y={70} w={72} h={44} label="PUBLISH" />
      <Arrow x1={80} y1={84} x2={120} y2={44} />
      <Arrow x1={80} y1={100} x2={120} y2={138} />
      <Arrow x1={186} y1={44} x2={246} y2={84} />
      <Arrow x1={186} y1={138} x2={246} y2={100} />
    </>
  ),
  gate: (
    <>
      <Box x={6} y={64} w={84} h={52} label="UPSTREAM" />
      <Arrow x1={94} y1={90} x2={124} y2={90} />
      <path d="M150 48 L188 90 L150 132 L112 90 Z" className="fill-rust-500/10 stroke-rust-500" strokeWidth="2" />
      <text x={150} y={86} textAnchor="middle" className="fill-rust-600 font-mono text-[13px] font-bold">CONTRACT</text>
      <text x={150} y={103} textAnchor="middle" className="fill-rust-600 font-mono text-[13px] font-bold">GATE ✓</text>
      <Arrow x1={192} y1={90} x2={216} y2={90} />
      <Box x={220} y={64} w={74} h={52} label="GOLD" hot />
    </>
  ),
  fan: (
    <>
      <Box x={8} y={64} w={92} h={52} label="GOLD TABLE" sub="one grain" hot />
      <Arrow x1={104} y1={90} x2={136} y2={90} />
      <Box x={140} y={64} w={66} h={52} label="SEMANTIC" sub="metrics" />
      <Arrow x1={210} y1={76} x2={238} y2={34} />
      <Arrow x1={210} y1={90} x2={238} y2={90} />
      <Arrow x1={210} y1={104} x2={238} y2={146} />
      <Box x={242} y={14} w={56} h={40} label="BI" />
      <Box x={242} y={70} w={56} h={40} label="AI" />
      <Box x={242} y={126} w={56} h={40} label="API" />
    </>
  ),
  scan: (
    <>
      <rect x={24} y={20} width={252} height={140} rx="10" className="fill-paper-50 stroke-paper-500" strokeWidth="1.5" />
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <line key={i} x1={24} y1={20 + i * 20} x2={276} y2={20 + i * 20} className="stroke-paper-500" strokeWidth="2" />
      ))}
      <rect x={24} y={80} width={252} height={20} className="fill-rust-500/25" />
      <text x={150} y={94} textAnchor="middle" className="fill-rust-600 font-mono text-[13px] font-bold">
        pruned: the rest is never scanned
      </text>
    </>
  ),
  loop: (
    <>
      <circle cx={150} cy={90} r={58} fill="none" className="stroke-rust-300" strokeWidth="3" strokeDasharray="7 6" />
      <path d="M196 52 A58 58 0 0 1 208 92" fill="none" className="stroke-rust-500" strokeWidth="3" />
      <path d="M200 82 L209 95 L196 96 Z" className="fill-rust-500" />
      <Box x={102} y={68} w={96} h={44} label="SHIP → LEARN" hot />
    </>
  ),
  fanout: (
    <>
      <Box x={6} y={18} w={110} h={48} label="ORDERS" sub="one row" />
      <Box x={6} y={114} w={110} h={48} label="ITEMS" sub="many rows" />
      <Arrow x1={120} y1={42} x2={168} y2={78} />
      <Arrow x1={120} y1={138} x2={168} y2={102} />
      <Box x={172} y={64} w={122} h={52} label="SUM INFLATED ✕" sub="fanned out" hot />
    </>
  ),
};

export function GroupDiagram({ kind, className = '' }) {
  const body = DIAGRAMS[kind];
  if (!body) return null;
  return (
    <div
      aria-hidden="true"
      data-story="pop"
      className={`rounded-2xl border border-paper-500 bg-gradient-to-br from-paper-50 to-rust-500/10 px-2 pb-1 pt-2.5 ${className}`}
    >
      <svg viewBox="0 0 300 180" className="block h-auto w-full" focusable="false">
        {body}
      </svg>
    </div>
  );
}
