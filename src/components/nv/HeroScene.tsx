/** Scène d'événement dessinée (projecteurs, scène, public), sous la photo du bandeau. */
const CROWD = Array.from({ length: 26 }, (_, i) => ({
  x: i * 33 - 10 + ((i * 17) % 13),
  y: 470 + ((i * 29) % 46),
  r: 17 + ((i * 7) % 7),
  hands: i % 4 === 1,
}));

export default function HeroScene() {
  return (
    <svg className="nv-hero-scene" viewBox="0 0 800 600" preserveAspectRatio="xMidYMax slice">
      <defs>
        <linearGradient id="nvh-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#27143F" />
          <stop offset="0.75" stopColor="#4B267A" />
          <stop offset="1" stopColor="#6B3FA0" />
        </linearGradient>
        <linearGradient id="nvh-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#E6C775" stopOpacity="0.75" />
          <stop offset="1" stopColor="#E6C775" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="nvh-lav" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F5F1FA" stopOpacity="0.5" />
          <stop offset="1" stopColor="#F5F1FA" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="800" height="600" fill="url(#nvh-sky)" />
      <path d="M240 78 60 470h190z" fill="url(#nvh-lav)" />
      <path d="M340 78 250 480h190z" fill="url(#nvh-gold)" />
      <path d="M460 78 400 480h190z" fill="url(#nvh-lav)" />
      <path d="M570 78 560 480h210z" fill="url(#nvh-gold)" />
      <path d="M150 66h520M150 90h520" stroke="#160A26" strokeWidth="7" />
      <path d="M150 90l24-24 24 24 24-24 24 24 24-24 24 24 24-24 24 24 24-24 24 24 24-24 24 24 24-24 24 24 24-24 24 24 24-24 24 24 24-24 24 24 24-24" fill="none" stroke="#160A26" strokeWidth="4" />
      {[240, 340, 460, 570].map((x) => (
        <path key={x} d={`M${x - 14} 90h28l7 24h-42z`} fill="#160A26" />
      ))}
      <path d="M160 66v380M660 66v380" stroke="#160A26" strokeWidth="11" />
      <path d="M110 420h600v50H110z" fill="#1B0D2E" />
      <path d="M110 420h600" stroke="#E6C775" strokeWidth="3" />
      {/* Artiste au micro */}
      <g fill="#12071F">
        <circle cx="405" cy="292" r="20" />
        <path d="M377 420l6-96q22-18 44 0l6 96z" />
        <path d="M425 330l40-34-8-10-44 30zM385 330l-38 22 5 11 42-18z" />
        <path d="M466 278v142h5V278z" />
        <circle cx="468" cy="276" r="8" />
      </g>
      <g fill="#12071F">
        {CROWD.map((c) => (
          <g key={c.x}>
            <circle cx={c.x} cy={c.y} r={c.r} />
            <path d={`M${c.x - 32} 620q2-${590 - c.y} 32-${592 - c.y}t32 ${592 - c.y}z`} />
            {c.hands && <path d={`M${c.x - 27} ${c.y + 50}l-9-84 9-2 14 76zM${c.x + 27} ${c.y + 50}l9-84-9-2-14 76z`} />}
          </g>
        ))}
      </g>
    </svg>
  );
}
