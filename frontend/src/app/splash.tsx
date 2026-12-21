"use client";

export function JalarakshaMark({ size = 40 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 128 128"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="jrDrop" cx="0.38" cy="0.28" r="0.72">
          <stop offset="0%" stopColor="#A6F738" />
          <stop offset="42%" stopColor="#35B828" />
          <stop offset="82%" stopColor="#0C6B20" />
          <stop offset="100%" stopColor="#054212" />
        </radialGradient>
        <radialGradient id="jrGlow" cx="0.5" cy="0.92" r="0.45">
          <stop offset="0%" stopColor="#C8FF5A" stopOpacity="0.75" />
          <stop offset="100%" stopColor="#35B828" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="jrGloss" x1="34" y1="22" x2="62" y2="72" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.8" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d="M64 8C64 8 22 56 22 82C22 105.196 40.804 124 64 124C87.196 124 106 105.196 106 82C106 56 64 8 64 8Z"
        fill="url(#jrDrop)"
      />
      <path
        d="M64 8C64 8 22 56 22 82C22 105.196 40.804 124 64 124C87.196 124 106 105.196 106 82C106 56 64 8 64 8Z"
        fill="url(#jrGlow)"
      />
      <path
        d="M57 22C46 37 31 59 31 79C31 85 32.5 90 35 94C33.5 88 33.5 81 36 73C40 59 49 42 58 27C59.2 25 58.2 21 57 22Z"
        fill="url(#jrGloss)"
      />
      <path
        d="M61.8 123.6C61.8 110 61.5 97 59.8 87.5C57.5 81 51 74 42.5 72.5C39.5 72 37.2 72.5 37.2 72.5C37.2 72.5 37.8 82.5 44.5 88.5C50 93.4 56 94 59.2 93.2C60.2 98.5 60.5 110 60.5 123.4L61.8 123.6Z"
        fill="#FFFFFF"
      />
      <path
        d="M64 123.8C64.2 107.5 64.8 91 67 80C70 67 81.5 55.5 94.5 52.5C94.5 52.5 95.5 68 87.2 78.5C80.5 87 71.2 89.2 67.6 88.2C66.6 95.5 66.2 109 66.2 123.8H64Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

export function SplashScreen({
  te = false,
  fading = false,
  onDismiss,
}: {
  te?: boolean;
  fading?: boolean;
  onDismiss?: () => void;
}) {
  return (
    <div
      className={`jr-splash${fading ? " jr-splash-out" : ""}`}
      role="status"
      aria-label={te ? "Jalaraksha AI లోడ్ అవుతోంది" : "Loading Jalaraksha AI"}
      onClick={onDismiss}
    >
      <div className="jr-splash-content">
        <div className="jr-splash-logo">
          <div className="jr-splash-halo" aria-hidden="true" />
          <JalarakshaMark size={136} />
        </div>
        <h1 className="jr-splash-title">Jalaraksha AI</h1>
        <p className="jr-splash-sub">
          {te
            ? "స్మార్ట్ వ్యవసాయం ఇక్కడి నుండి మొదలవుతుంది"
            : "Smart farming starts here"}
        </p>
      </div>

      {/* Glowing green agricultural landscape illustration */}
      <svg
        className="jr-splash-scene"
        viewBox="0 0 400 220"
        preserveAspectRatio="xMidYMax slice"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="jrLine" x1="0" y1="0" x2="400" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#3B8D2C" stopOpacity="0.4" />
            <stop offset="50%" stopColor="#8BF042" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#A6F738" stopOpacity="0.7" />
          </linearGradient>
          <linearGradient id="jrRice" x1="250" y1="80" x2="380" y2="210" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#B8FB4B" />
            <stop offset="100%" stopColor="#26731E" />
          </linearGradient>
        </defs>

        {/* Distant rolling hills */}
        <path
          d="M-10 88 Q55 48 115 78 T230 72 T340 82 L410 68"
          stroke="#4BA834"
          strokeWidth="1.2"
          strokeOpacity="0.45"
        />
        <path
          d="M-10 102 Q80 76 170 96 T330 88 L410 96"
          stroke="#65C93E"
          strokeWidth="1.2"
          strokeOpacity="0.55"
        />

        {/* Palm silhouettes on the left ridge */}
        <g stroke="#5DC23A" strokeWidth="1.4" strokeOpacity="0.7" strokeLinecap="round">
          <path d="M58 92 Q56 72 59 54" />
          <path d="M59 54 Q46 50 40 58" />
          <path d="M59 54 Q48 44 43 47" />
          <path d="M59 54 Q69 44 74 49" />
          <path d="M59 54 Q72 52 77 60" />
          <path d="M84 94 Q83 78 86 64" />
          <path d="M86 64 Q76 61 72 67" />
          <path d="M86 64 Q95 60 99 67" />
          <path d="M86 64 Q92 54 96 56" />
        </g>

        {/* Terraced paddy field curves */}
        <path d="M-10 116 Q120 96 280 122 T410 118" stroke="url(#jrLine)" strokeWidth="1.5" />
        <path d="M-10 128 Q140 108 310 134 T410 130" stroke="url(#jrLine)" strokeWidth="1.4" strokeOpacity="0.8" />
        <path d="M-10 142 Q150 122 330 148 T410 144" stroke="url(#jrLine)" strokeWidth="1.2" strokeOpacity="0.65" />
        <path d="M-10 156 Q160 138 350 162 T410 160" stroke="#4BA834" strokeWidth="1.1" strokeOpacity="0.45" />

        {/* Horizon water line & concentric ripples */}
        <line x1="0" y1="164" x2="260" y2="164" stroke="#8BF042" strokeWidth="1.4" strokeOpacity="0.65" />
        <ellipse cx="106" cy="184" rx="54" ry="8" stroke="#7AE83C" strokeWidth="1.1" strokeOpacity="0.45" />
        <ellipse cx="106" cy="184" rx="34" ry="5" stroke="#98F74D" strokeWidth="1.1" strokeOpacity="0.65" />
        <ellipse cx="106" cy="184" rx="16" ry="2.4" stroke="#C5FF6B" strokeWidth="1.2" strokeOpacity="0.85" />

        {/* Foreground rice stalks on the right */}
        <g stroke="url(#jrRice)" strokeWidth="1.8" strokeLinecap="round">
          <path d="M335 218 Q330 155 292 126" />
          <path d="M352 218 Q344 140 282 104" />
          <path d="M368 218 Q364 150 326 112" />
          <path d="M380 218 Q382 162 365 110" />
          <path d="M265 218 Q255 182 232 164" />
          <path d="M284 218 Q278 175 258 152" />
        </g>
        {/* Rice grains */}
        <g fill="#B4FA4B" fillOpacity="0.9">
          <ellipse cx="290" cy="126" rx="4.5" ry="2" transform="rotate(-25 290 126)" />
          <ellipse cx="280" cy="130" rx="4.5" ry="2" transform="rotate(-15 280 130)" />
          <ellipse cx="270" cy="136" rx="4.5" ry="2" transform="rotate(-5 270 136)" />
          <ellipse cx="261" cy="144" rx="4.5" ry="2" transform="rotate(10 261 144)" />
          <ellipse cx="282" cy="105" rx="5" ry="2.2" transform="rotate(-30 282 105)" />
          <ellipse cx="270" cy="109" rx="5" ry="2.2" transform="rotate(-20 270 109)" />
          <ellipse cx="258" cy="116" rx="5" ry="2.2" transform="rotate(-10 258 116)" />
          <ellipse cx="248" cy="125" rx="4.8" ry="2.1" transform="rotate(5 248 125)" />
          <ellipse cx="326" cy="112" rx="4.5" ry="2" transform="rotate(-25 326 112)" />
          <ellipse cx="316" cy="118" rx="4.5" ry="2" transform="rotate(-15 316 118)" />
          <ellipse cx="308" cy="126" rx="4.5" ry="2" transform="rotate(0 308 126)" />
        </g>
      </svg>

      {/* Bottom pagination / loading dots */}
      <div className="jr-splash-dots" aria-hidden="true">
        <span />
        <span className="active" />
        <span />
      </div>
    </div>
  );
}
