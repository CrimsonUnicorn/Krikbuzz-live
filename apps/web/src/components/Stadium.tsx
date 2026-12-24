// Decorative vector backdrop. Fixed coordinates keep the floodlights aligned with the stands.
export function Stadium() {
  return (
    <svg
      className="stadium"
      aria-hidden="true"
      viewBox="0 0 740 280"
      preserveAspectRatio="xMaxYMax slice"
    >
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="#0a244a" />
          <stop offset=".55" stopColor="#23669a" />
          <stop offset=".85" stopColor="#89bbcf" />
        </linearGradient>
        <radialGradient id="halo">
          <stop stopColor="white" stopOpacity=".96" />
          <stop offset=".21" stopColor="#c7f9ff" stopOpacity=".55" />
          <stop offset="1" stopColor="#89dfff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="beam" x2="0" y2="1">
          <stop stopColor="#d4f8ff" stopOpacity=".28" />
          <stop offset="1" stopColor="#9ad9ef" stopOpacity="0" />
        </linearGradient>
        <pattern id="crowd" width="49" height="21" patternUnits="userSpaceOnUse">
          <rect width="49" height="21" fill="#10294a" />
          {Array.from({ length: 80 }, (_, i) => (
            <circle
              key={i}
              cx={(i * 31) % 49}
              cy={(i * i * 7.71) % 21}
              r={i % 5 === 0 ? 1.05 : 0.65}
              fill={["#c7e0f1", "#59a0b6", "#efae72", "#508ca2", "#c4e4fa", "#526997"][i % 6]}
            />
          ))}
        </pattern>
        <pattern id="bulbs" width="7" height="6" patternUnits="userSpaceOnUse">
          <circle cx="3.5" cy="3" r="2.7" fill="white" />
        </pattern>
        <pattern
          id="field"
          width="72"
          height="72"
          patternUnits="userSpaceOnUse"
          patternTransform="skewX(-38)"
        >
          <rect width="72" height="72" fill="#248763" />
          <rect width="36" height="72" fill="#31916b" />
        </pattern>
        <g id="tower">
          <path
            d="M-3 8L-9 160H9L3 8M-22 6L0 30L22 6"
            stroke="#143152"
            strokeWidth="3"
            fill="#1d3a58"
          />
          <rect
            x="-32"
            y="-16"
            width="64"
            height="32"
            fill="#6f95ae"
            stroke="#143557"
            strokeWidth="3"
          />
          <circle r="99" fill="url(#halo)" />
          <rect x="-31.5" y="-15" width="63" height="30" fill="url(#bulbs)" />
        </g>
      </defs>
      <rect width="740" height="280" fill="url(#sky)" />
      {Array.from({ length: 66 }, (_, i) => (
        <circle
          key={i}
          cx={(i * 257) % 740}
          cy={(i * i * 5.27) % 150}
          r={i % 3 === 0 ? 0.9 : 0.5}
          fill="#ecfaff"
          opacity=".55"
        />
      ))}
      <path
        fill="#97d2ef"
        opacity=".1"
        d="M0 102L403 79L265 100L539 82L250 124H0M740 60L467 115L740 81"
      />
      <path fill="url(#beam)" d="M596 41L241 244H652L653 55ZM301 74L536 222H236L263 82Z" />
      <use href="#tower" transform="translate(277 79) rotate(-12) scale(.74)" />
      <use href="#tower" transform="translate(624 52) rotate(12)" />
      <use href="#tower" transform="translate(455 122) scale(.38)" />
      <path fill="#143052" d="M0 110Q396 236 740 108V280H0Z" />
      <path fill="url(#crowd)" d="M0 123Q410 237 740 118V270H0Z" />
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(0 ${i * 26})`}>
          <path d="M0 120Q409 233 740 113" stroke="#0b2241" strokeWidth="9" fill="none" />
          <path
            d="M0 119Q409 232 740 112"
            stroke={i === 1 ? "#6b99f0" : "#94dced"}
            strokeWidth="3"
            fill="none"
            strokeDasharray={i === 1 ? "26 2" : "3 2"}
          />
        </g>
      ))}
      <path fill="#102742" d="M740 86L568 142L565 153L740 114Z" />
      <path d="M568 143L740 86M569 151L740 105" stroke="#c8eeff" strokeWidth="2" />
      <path d="M570 154L740 109" stroke="white" strokeDasharray="2 4" strokeWidth="3" />
      {[586, 623, 658, 699, 732].map((x, i) => (
        <g key={x} transform={`translate(${x} ${138 - i * 12})`}>
          <path d="M0 0V-17" stroke="#abcce5" />
          <path d="M0-17L13-13L0-9" fill={i % 2 ? "#f7975d" : "#c0ed58"} />
        </g>
      ))}
      <ellipse
        cx="366"
        cy="293"
        rx="415"
        ry="72"
        fill="url(#field)"
        stroke="#163554"
        strokeWidth="5"
      />
      <ellipse cx="366" cy="293" rx="391" ry="66" fill="none" stroke="#ebf8cc" strokeWidth="2" />
      <ellipse
        cx="366"
        cy="293"
        rx="221"
        ry="41"
        fill="none"
        stroke="#dcefc6"
        strokeDasharray="5 5"
      />
      <path d="M369 261H401L409 280H357Z" fill="#b79f67" />
    </svg>
  );
}
