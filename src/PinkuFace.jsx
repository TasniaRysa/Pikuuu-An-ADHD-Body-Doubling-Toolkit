import mascot from "../assets/character_polished.png";

// Pinku with eyelids drawn over the picture. All numbers are pixels of the 1544×920 image.
export default function PinkuFace({ className = "", label }) {
  return (
    <svg className={`pinku-face ${className}`} viewBox="0 0 1544 920" {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}>
      <defs>
        <linearGradient id="pinku-skin" gradientUnits="userSpaceOnUse" x1="0" y1="415" x2="0" y2="665">
          <stop offset="0" stopColor="#ffe7f2" />
          <stop offset="0.5" stopColor="#fff2f7" />
          <stop offset="1" stopColor="#ffeaf3" />
        </linearGradient>
      </defs>
      <image href={mascot} width="1544" height="920" />
      <g className="pinku-eyelids">
        {/* cover the open eyes */}
        <rect x="505" y="418" width="120" height="236" rx="45" fill="url(#pinku-skin)" />
        <rect x="895" y="418" width="124" height="248" rx="45" fill="url(#pinku-skin)" />
        {/* closed eyes and lashes */}
        <g fill="none" stroke="#2b0c1c" strokeWidth="10" strokeLinecap="round">
          <path d="M535 550 Q578 592 621 550 M537 553 l-26 12 M554 567 l-17 23" />
          <path d="M908 554 Q958 600 1008 554 M1006 557 l26 12 M988 572 l17 23" />
        </g>
      </g>
    </svg>
  );
}
