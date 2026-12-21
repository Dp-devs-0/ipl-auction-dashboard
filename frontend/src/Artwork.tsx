export function Artwork() {
  return (
    <svg className="art" viewBox="0 0 610 240" aria-hidden="true">
      <defs>
        <radialGradient id="ball" cx=".35" cy=".24" r=".79">
          <stop stopColor="#ff8378" />
          <stop offset=".32" stopColor="#f8324b" />
          <stop offset=".65" stopColor="#bc0937" />
          <stop offset=".94" stopColor="#620528" />
          <stop offset="1" stopColor="#f15c7a" />
        </radialGradient>
        <linearGradient id="trail">
          <stop stopColor="#d1a4ff" stopOpacity="0" />
          <stop offset="1" stopColor="#e6d8ff" />
        </linearGradient>
        <radialGradient id="glow">
          <stop stopColor="white" />
          <stop offset="1" stopColor="#ab90ff" stopOpacity="0" />
        </radialGradient>
        <pattern id="seats" width="12" height="8" patternUnits="userSpaceOnUse">
          <circle cx="3" cy="4" r="1.4" fill="#c3adff" opacity=".65" />
          <circle cx="9" cy="1" r="1" fill="#ffd4ff" opacity=".5" />
        </pattern>
        <clipPath id="round">
          <circle r="76" />
        </clipPath>
      </defs>
      <g opacity=".7">
        {Array.from({ length: 45 }, (_, i) => (
          <circle
            key={i}
            cx={(i * 193) % 610}
            cy={(i * 61) % 200}
            r={(i % 3) * 0.55 + 0.4}
            fill="#e6d4ff"
          />
        ))}
      </g>
      {[140, 524].map((x, i) => (
        <g
          key={x}
          transform={'translate(' + x + ' ' + (i ? 68 : 97) + ') rotate(' + (i ? 17 : -17) + ')'}
        >
          <path d="M-4 0L-11 134H11L4 0Z" fill="#2b176b" stroke="#b996ff" />
          <ellipse rx="103" ry="75" fill="url(#glow)" opacity=".72" />
          {Array.from({ length: 36 }, (_, j) => (
            <rect
              key={j}
              x={(j % 9) * 7 - 31}
              y={Math.floor(j / 9) * 7 - 14}
              width="5.7"
              height="5.7"
              rx="1"
              fill="white"
            />
          ))}
        </g>
      ))}
      <path d="M0 130Q254 269 610 108V240H0" fill="#241650" />
      <path d="M0 130Q254 269 610 108V240H0" fill="url(#seats)" />
      {[0, 9, 35, 40, 64].map((y, i) => (
        <path
          key={y}
          transform={'translate(0 ' + y + ')'}
          d="M0 130Q254 269 610 108"
          stroke={['#dbc7ff', '#a374fe', '#6439db', '#f2c0ff', '#936aff'][i]}
          strokeWidth={i === 2 ? 8 : 2}
          fill="none"
        />
      ))}
      <g transform="translate(369 117) rotate(-18)">
        {[-60, -47, -30, 2, 18, 34, 51, 63].map((y, i) => (
          <path
            key={y}
            d={'M-380 ' + (y + 35) + 'L0 ' + y + 'v' + (i % 3 ? 3 : 12) + 'Z'}
            fill="url(#trail)"
            opacity=".72"
          />
        ))}
        <circle r="76" fill="url(#ball)" />
        <g clipPath="url(#round)" transform="rotate(-19)">
          {[-11, -7, -4, 0, 4, 7, 11].map((x) => (
            <path
              key={x}
              d="M-2 -81 Q45 -4 -2 81"
              transform={'translate(' + x + ' 0)'}
              stroke={x === 0 ? '#760e28' : '#ffe1c9'}
              strokeWidth={x === 0 ? 3 : 2.1}
              strokeDasharray={x === 0 ? 'none' : '4 2'}
              fill="none"
            />
          ))}
          <path
            d="M-73 -22Q-47 -42 1 -40M29 54Q48 45 73 30"
            fill="none"
            stroke="#7d0e30"
            opacity=".38"
            strokeWidth="2"
          />
          <ellipse cx="-18" cy="-50" rx="24" ry="6" fill="#fff" opacity=".22" />
        </g>
      </g>
    </svg>
  )
}
