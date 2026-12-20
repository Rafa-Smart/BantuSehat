export function LandingHeroArt() {
  return (
    <div className="bw">
      <div className="bd">
        <i className="ring"></i>
        <i className="sh"></i>
        <div className="sp">
          <svg className="hs" viewBox="145 40 800 800" aria-hidden="true">
            <defs>
              <radialGradient id="g1" cx=".34" cy=".26" r=".95">
                <stop offset="0" stopColor="#fff" />
                <stop offset=".4" stopColor="#f4f1fc" />
                <stop offset=".76" stopColor="#d9d4ee" />
                <stop offset="1" stopColor="#b1aad5" />
              </radialGradient>
              <radialGradient id="g2" cx=".5" cy=".5" r=".5">
                <stop offset=".7" stopColor="#5a519e" stopOpacity="0" />
                <stop offset="1" stopColor="#5a519e" stopOpacity=".4" />
              </radialGradient>
              <radialGradient id="g3" cx=".8" cy=".88" r=".55">
                <stop offset="0" stopColor="#8fcdf6" stopOpacity=".8" />
                <stop offset="1" stopColor="#8fcdf6" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="ge" cx=".35" cy=".28" r=".85">
                <stop offset="0" stopColor="#555566" />
                <stop offset=".45" stopColor="#17171f" />
                <stop offset="1" stopColor="#07070c" />
              </radialGradient>
              <radialGradient id="gc">
                <stop offset="0" stopColor="#f6a3a6" />
                <stop offset=".6" stopColor="#f6a3a6" stopOpacity=".75" />
                <stop offset="1" stopColor="#f6a3a6" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="gm" cx=".5" cy=".2" r=".9">
                <stop offset="0" stopColor="#5a1424" />
                <stop offset="1" stopColor="#9b2c3f" />
              </radialGradient>
              <filter id="b6">
                <feGaussianBlur stdDeviation="7" />
              </filter>
              <clipPath id="cp">
                <circle cx="545" cy="440" r="400" />
              </clipPath>
            </defs>
            <circle cx="545" cy="440" r="400" fill="url(#g1)" />
            <circle cx="545" cy="440" r="400" fill="url(#g3)" />
            <g clipPath="url(#cp)">
              <g className="face">
                <ellipse
                  cx="313"
                  cy="605"
                  rx="72"
                  ry="48"
                  fill="url(#gc)"
                />
                <ellipse
                  cx="783"
                  cy="605"
                  rx="72"
                  ry="48"
                  fill="url(#gc)"
                />
                <g className="eye">
                  <ellipse
                    cx="403"
                    cy="485"
                    rx="40"
                    ry="70"
                    fill="url(#ge)"
                  />
                  <ellipse
                    cx="389"
                    cy="450"
                    rx="12"
                    ry="17"
                    fill="#fff"
                    opacity=".85"
                  />
                </g>
                <g className="eye">
                  <ellipse
                    cx="702"
                    cy="485"
                    rx="40"
                    ry="70"
                    fill="url(#ge)"
                  />
                  <ellipse
                    cx="688"
                    cy="450"
                    rx="12"
                    ry="17"
                    fill="#fff"
                    opacity=".85"
                  />
                </g>
                <path
                  d="M484 590Q559 612 634 590Q640 690 559 702Q478 690 484 590Z"
                  fill="url(#gm)"
                />
                <path
                  d="M505 664Q559 640 613 664Q597 696 559 698Q521 696 505 664Z"
                  fill="#f2808f"
                />
                <path
                  d="M484 590Q559 612 634 590"
                  fill="none"
                  stroke="#fff"
                  strokeOpacity=".55"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
              </g>
            </g>
            <circle cx="545" cy="440" r="400" fill="url(#g2)" />
            <ellipse
              cx="400"
              cy="170"
              rx="170"
              ry="80"
              transform="rotate(-30 400 170)"
              fill="#fff"
              opacity=".8"
              filter="url(#b6)"
            />
            <ellipse
              cx="760"
              cy="720"
              rx="60"
              ry="26"
              transform="rotate(-40 760 720)"
              fill="#fff"
              opacity=".35"
              filter="url(#b6)"
            />
          </svg>
        </div>
        <span className="bs">Halo, aku Bino!</span>
      </div>
    </div>
  );
}
