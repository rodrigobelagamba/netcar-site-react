import { useNatalCampaign } from "./NatalContext";
import "./NatalHoursBanner.css";

function ChristmasCar() {
  return (
    <svg
      className="natal-hours__car"
      viewBox="0 0 180 96"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="nc-paint" x2="0" y2="1">
          <stop stopColor="#ff9171" />
          <stop offset=".25" stopColor="#ff463b" />
          <stop offset=".72" stopColor="#d71232" />
          <stop offset="1" stopColor="#860d2a" />
        </linearGradient>
        <linearGradient id="nc-glass" x2="1" y2=".5">
          <stop stopColor="#7fd2da" />
          <stop offset=".7" stopColor="#17435a" />
          <stop offset="1" stopColor="#102837" />
        </linearGradient>
        <radialGradient id="nc-beam">
          <stop stopColor="#fff6b3" stopOpacity=".9" />
          <stop offset="1" stopColor="#ffda77" stopOpacity="0" />
        </radialGradient>
        <g id="nc-tyre">
          <circle r="13" fill="#091a27" stroke="#5a3737" />
          <circle r="9" fill="#fff7e6" />
          <circle r="6.5" fill="#7b97a1" />
          <circle cy="-1" r="4.5" fill="#ddecef" />
        </g>
      </defs>

      <ellipse cx="88" cy="89" rx="82" ry="4" fill="#001624" opacity=".65" />
      <g className="natal-hours__drive">
        {/* Pinheiro preso ao bagageiro */}
        <path d="M43 38v-5h67v5M102 21h18" stroke="#edc071" strokeWidth="4" />
        <path d="M6 24 46 11l-5 6L79 6l-6 7 34-9-3 14 5 14-36-1 3-5-36 4 4-5Z" fill="#167967" />
        <path d="m6 24 40-13-5 6L79 6l-6 7 34-9-10 10-24 3-18 5 4-4-20 5Z" fill="#50ce9c" />
        <path d="m32 24 28-6-7 7 40-10-7 8 19-5 4 14-36-1 3-5-36 4 4-5Z" fill="#065650" />
        <path d="M57 15v18m32-22v22" stroke="#ffcb67" strokeWidth="3" />
        <path d="M8 15 10 21 17 22 11 26 12 32 7 28 1 31 3 25 0 21 6 21Z" fill="#ffe592" />
        <g fill="#ffe99f" className="natal-hours__glint">
          <circle cx="37" cy="20" r="2" />
          <circle cx="70" cy="22" r="2.5" />
          <circle cx="99" cy="13" r="2" />
          <circle cx="100" cy="26" r="2" />
        </g>

        {/* Carroceria, vidros e frisos */}
        <path d="M13 68Q11 64 20 54L30 41Q33 37 41 37H92Q103 37 112 46L125 57 149 61Q159 62 160 72V79H14Z" fill="url(#nc-paint)" />
        <path d="M25 57 36 43H54V57ZM59 43H78V57H59ZM83 43H96Q101 43 108 49L117 57H83Z" fill="url(#nc-glass)" stroke="#ffe1c6" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M47 44 36 56h-6l11-12Zm55 2L93 56h-6l10-12Z" fill="#d2f4f4" opacity=".4" />
        <path d="M16 61H133L146 63H16Z" fill="#ffb690" />
        <path d="M56 61v13m25-13v13m33-13v13" stroke="#a61c32" />
        <path d="M62 65h6m19 0h6M11 77h149" stroke="#ffe8c7" strokeWidth="2.5" strokeLinecap="round" />
        <rect x="108" y="55" width="11" height="6" rx="3" fill="#fb5141" />
        <rect x="13" y="64" width="5" height="8" rx="2" fill="#ffbf5c" />
        <path d="M25 78a16 16 0 0 1 32 0m58 0a16 16 0 0 1 32 0" fill="#561526" />
        <use href="#nc-tyre" x="41" y="78" />
        <use href="#nc-tyre" x="131" y="78" />
        <ellipse cx="161" cy="69" rx="24" ry="14" fill="url(#nc-beam)" className="natal-hours__glint" />
        <rect x="153" y="65" width="7" height="8" rx="3" fill="#fffad4" />
      </g>
      <path className="natal-flare" d="M138 10Q138 22 149 23Q138 24 138 36Q137 24 126 23Q137 22 138 10Z" fill="#ffe6a4" />
      <path className="natal-hours__glint" d="m159 32 2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" fill="#fff4cf" />
    </svg>
  );
}

export function NatalHoursBanner() {
  const { showHours } = useNatalCampaign();
  if (!showHours) return null;

  return (
    <aside className="natal-hours print:hidden" aria-label="Horários de Natal">
      <div className="natal-hours__inner">
        <div className="natal-hours__title">
          <ChristmasCar />
          <div>
            <p>Feliz <em>Natal!</em></p>
            <p className="natal-hours__wish">
              Que todos os caminhos levem até quem você ama.
            </p>
          </div>
        </div>
        <dl className="natal-hours__schedule">
          <div>
            <dt><time dateTime="2026-12-24">Quinta, 24/12</time></dt>
            <dd>Loja fechada</dd>
          </div>
          <div>
            <dt><time dateTime="2026-12-25">Sexta, 25/12</time></dt>
            <dd>Loja fechada</dd>
          </div>
          <div>
            <dt><time dateTime="2026-12-26">Sábado, 26/12</time></dt>
            <dd>9h às 16h30</dd>
          </div>
        </dl>
      </div>
    </aside>
  );
}
