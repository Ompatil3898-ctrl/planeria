import type { CatalogPlantSeed } from "./catalog-data";

type Motif = CatalogPlantSeed["motif"];

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function buildBotanicalSvgContent(
  motif: Motif,
  accent: string,
  name: string,
  scientific: string
): string {
  const seed = hashSeed(name + scientific);
  const hueShift = (seed % 18) - 9;

  const potHtml = `
    <g transform="translate(200, 325)">
      <ellipse cx="0" cy="48" rx="68" ry="11" fill="rgba(0,0,0,0.45)" />
      <path d="M-54,-22 L54,-22 L42,46 C40,54 -40,54 -42,46 Z" fill="url(#potGrad)" stroke="rgba(245,239,226,0.16)" stroke-width="1.2"/>
      <rect x="-60" y="-32" width="120" height="14" rx="5" fill="url(#rimGrad)" stroke="rgba(245,239,226,0.22)" stroke-width="1.2"/>
      <ellipse cx="0" cy="-32" rx="56" ry="7" fill="#18120e" />
    </g>
  `;

  let foliage = "";
  switch (motif) {
    case "monstera":
    case "fiddle":
      foliage = `
        <g transform="translate(200,260)">
          <path d="M0,45 C-8,5 -24,-28 -48,-62" stroke="#2d6a4f" stroke-width="5" fill="none" stroke-linecap="round"/>
          <path d="M0,45 C8,-8 32,-45 55,-84" stroke="#40916c" stroke-width="5" fill="none" stroke-linecap="round"/>
          <path d="M0,45 C-2,-28 2,-78 0,-122" stroke="#52b788" stroke-width="5.5" fill="none" stroke-linecap="round"/>
          <g transform="translate(-52,-76) rotate(-28)">
            <path d="M0,48 C-42,32 -52,-22 0,-56 C52,-22 42,32 0,48 Z" fill="#2d6a4f" stroke="${accent}" stroke-width="1.5"/>
            <path d="M-28,6 L-8,0 M-32,-16 L-8,-16 M28,6 L8,0 M32,-16 L8,-16" stroke="#0d1410" stroke-width="5" stroke-linecap="round"/>
          </g>
          <g transform="translate(56,-94) rotate(26)">
            <path d="M0,50 C-44,34 -54,-24 0,-60 C54,-24 44,34 0,50 Z" fill="#40916c" stroke="${accent}" stroke-width="1.5"/>
            <path d="M-30,8 L-9,0 M-34,-18 L-9,-18 M30,8 L9,0 M34,-18 L9,-18" stroke="#0d1410" stroke-width="5.5" stroke-linecap="round"/>
          </g>
          <g transform="translate(0,-128)">
            <path d="M0,56 C-48,38 -58,-28 0,-70 C58,-28 48,38 0,56 Z" fill="#52b788" stroke="#d8f3dc" stroke-opacity="0.4" stroke-width="1.5"/>
            <path d="M0,-62 L0,48" stroke="#95d5b2" stroke-width="1.5" opacity="0.6"/>
            <path d="M-34,12 L-10,2 M-38,-18 L-10,-18 M34,12 L10,2 M38,-18 L10,-18" stroke="#0d1410" stroke-width="6" stroke-linecap="round"/>
          </g>
        </g>`;
      break;
    case "sword":
    case "aloe":
      foliage = `
        <g transform="translate(200,295)">
          <path d="M-32,0 C-44,-70 -38,-155 -22,-205 C-10,-145 -8,-65 -8,0 Z" fill="#2d6a4f" stroke="#95d5b2" stroke-width="1.4"/>
          <path d="M26,0 C42,-75 44,-145 28,-192 C14,-130 8,-60 6,0 Z" fill="#40916c" stroke="#95d5b2" stroke-width="1.4"/>
          <path d="M-12,0 C-14,-90 -6,-185 4,-235 C18,-172 18,-82 14,0 Z" fill="${accent}" stroke="#d8f3dc" stroke-width="1.6"/>
          <path d="M-4,-40 Q4,-52 10,-40 M-6,-90 Q4,-104 11,-90 M-4,-142 Q4,-154 9,-142" stroke="#d8f3dc" stroke-opacity="0.4" stroke-width="3" fill="none"/>
        </g>`;
      break;
    case "vine":
      foliage = `
        <g transform="translate(200,275)">
          <path d="M-15,20 C-65,-25 -85,-95 -42,-155" stroke="#40916c" stroke-width="3.5" fill="none"/>
          <path d="M12,20 C68,-15 88,-85 46,-148" stroke="#52b788" stroke-width="3.5" fill="none"/>
          <path d="M-2,20 C12,-45 -22,-110 8,-178" stroke="#74c69d" stroke-width="3.5" fill="none"/>
          <path d="M-55,-45 C-88,-52 -82,-90 -46,-85 C-28,-70 -36,-42 -55,-45 Z" fill="${accent}" stroke="#f5efe2" stroke-opacity="0.3"/>
          <path d="M58,-38 C92,-46 86,-86 48,-78 C30,-62 40,-34 58,-38 Z" fill="#40916c" stroke="#d8f3dc" stroke-opacity="0.3"/>
          <path d="M-42,-130 C-74,-140 -68,-182 -32,-170 C-14,-154 -24,-126 -42,-130 Z" fill="#52b788" stroke="#f5efe2" stroke-opacity="0.35"/>
          <path d="M46,-122 C80,-134 74,-176 38,-164 C20,-148 30,-120 46,-122 Z" fill="${accent}" stroke="#f5efe2" stroke-opacity="0.35"/>
          <path d="M8,-165 C-24,-182 -14,-222 14,-214 C36,-196 28,-164 8,-165 Z" fill="#74c69d" stroke="#f5efe2" stroke-opacity="0.45"/>
        </g>`;
      break;
    case "lily":
    case "hibiscus":
    case "rose":
    case "jasmine":
    case "bougainvillea":
    case "adenium":
      foliage = `
        <g transform="translate(200,285)">
          <path d="M0,12 C-24,-45 -48,-95 -62,-130" stroke="#2d6a4f" stroke-width="4" fill="none"/>
          <path d="M0,12 C28,-50 52,-100 62,-136" stroke="#40916c" stroke-width="4" fill="none"/>
          <path d="M0,12 C-4,-60 6,-115 0,-172" stroke="#52b788" stroke-width="4.5" fill="none"/>
          <ellipse cx="-44" cy="-65" rx="28" ry="14" transform="rotate(-35 -44 -65)" fill="#2d6a4f"/>
          <ellipse cx="46" cy="-62" rx="28" ry="14" transform="rotate(32 46 -62)" fill="#40916c"/>
          <g transform="translate(0,-176)">
            <circle cx="-18" cy="-10" r="24" fill="${accent}" opacity="0.88"/>
            <circle cx="18" cy="-10" r="24" fill="${accent}" opacity="0.88"/>
            <circle cx="-12" cy="18" r="22" fill="${accent}" opacity="0.92"/>
            <circle cx="12" cy="18" r="22" fill="${accent}" opacity="0.92"/>
            <circle cx="0" cy="-24" r="22" fill="#f5efe2" opacity="0.85"/>
            <circle cx="0" cy="2" r="10" fill="#ffc48c"/>
          </g>
          <g transform="translate(-58,-126) scale(0.65)">
            <circle cx="-16" cy="-8" r="22" fill="${accent}" opacity="0.85"/>
            <circle cx="16" cy="-8" r="22" fill="${accent}" opacity="0.85"/>
            <circle cx="0" cy="14" r="20" fill="#dcc8ff" opacity="0.75"/>
            <circle cx="0" cy="0" r="8" fill="#ffc48c"/>
          </g>
          <g transform="translate(58,-132) scale(0.7)">
            <circle cx="-16" cy="-8" r="22" fill="${accent}" opacity="0.85"/>
            <circle cx="16" cy="-8" r="22" fill="${accent}" opacity="0.85"/>
            <circle cx="0" cy="14" r="20" fill="${accent}" opacity="0.95"/>
            <circle cx="0" cy="0" r="8" fill="#f5efe2"/>
          </g>
        </g>`;
      break;
    case "rosette":
    case "cactus":
    case "jade":
      foliage = `
        <g transform="translate(200,262)">
          <ellipse cx="0" cy="-36" rx="54" ry="52" fill="#2d6a4f" stroke="${accent}" stroke-width="2"/>
          <ellipse cx="-26" cy="-26" rx="34" ry="26" transform="rotate(-35 -26 -26)" fill="${accent}" opacity="0.85"/>
          <ellipse cx="26" cy="-26" rx="34" ry="26" transform="rotate(35 26 -26)" fill="${accent}" opacity="0.85"/>
          <ellipse cx="0" cy="-58" rx="30" ry="28" fill="#95d5b2" opacity="0.8"/>
          <circle cx="0" cy="-38" r="18" fill="#f5efe2" opacity="0.45"/>
          <circle cx="0" cy="-38" r="8" fill="#ffc48c" opacity="0.85"/>
        </g>`;
      break;
    case "pot":
      foliage = `
        <g transform="translate(200,220)">
          <ellipse cx="0" cy="105" rx="85" ry="16" fill="rgba(0,0,0,0.4)"/>
          <path d="M-74,-20 L74,-20 L54,94 C50,108 -50,108 -54,94 Z" fill="${accent}" opacity="0.92" stroke="#f5efe2" stroke-opacity="0.3" stroke-width="2"/>
          <rect x="-82" y="-40" width="164" height="24" rx="8" fill="${accent}" stroke="#f5efe2" stroke-opacity="0.35" stroke-width="1.5"/>
          <ellipse cx="0" cy="-40" rx="76" ry="11" fill="#18120e"/>
          <path d="M-45,25 Q0,45 45,25" stroke="#f5efe2" stroke-opacity="0.25" stroke-width="2" fill="none"/>
        </g>`;
      break;
    case "soil":
    case "fertilizer":
    case "seeds":
    case "tool":
      foliage = `
        <g transform="translate(200,210)">
          <rect x="-66" y="-82" width="132" height="168" rx="22" fill="#17221c" stroke="${accent}" stroke-width="2.2"/>
          <rect x="-48" y="-56" width="96" height="68" rx="12" fill="${accent}" opacity="0.22" stroke="${accent}" stroke-opacity="0.5"/>
          <circle cx="0" cy="-22" r="22" fill="${accent}" opacity="0.88"/>
          <path d="M-8,-22 C-4,-34 8,-34 10,-22 C4,-14 -4,-14 -8,-22 Z" fill="#f5efe2"/>
          <rect x="-36" y="34" width="72" height="10" rx="5" fill="#f5efe2" opacity="0.6"/>
          <rect x="-24" y="54" width="48" height="8" rx="4" fill="${accent}" opacity="0.7"/>
        </g>`;
      break;
    default:
      foliage = `
        <g transform="translate(200,285)">
          <path d="M0,15 C-18,-55 -52,-115 -78,-155" stroke="#2d6a4f" stroke-width="3.5" fill="none"/>
          <path d="M0,15 C22,-55 56,-115 78,-155" stroke="#40916c" stroke-width="3.5" fill="none"/>
          <path d="M0,15 C0,-65 2,-130 0,-195" stroke="#52b788" stroke-width="4" fill="none"/>
          <ellipse cx="-44" cy="-90" rx="34" ry="15" transform="rotate(-38 -44 -90)" fill="#40916c"/>
          <ellipse cx="44" cy="-90" rx="34" ry="15" transform="rotate(38 44 -90)" fill="#52b788"/>
          <ellipse cx="-62" cy="-142" rx="28" ry="13" transform="rotate(-24 -62 -142)" fill="${accent}"/>
          <ellipse cx="62" cy="-142" rx="28" ry="13" transform="rotate(24 62 -142)" fill="${accent}"/>
          <ellipse cx="0" cy="-185" rx="22" ry="38" fill="${accent}" stroke="#d8f3dc" stroke-opacity="0.4"/>
          <circle cx="-18" cy="-140" r="5" fill="#ffc48c" opacity="0.8"/>
          <circle cx="22" cy="-165" r="4" fill="#dcc8ff" opacity="0.8"/>
        </g>`;
  }

  const isSupply = ["pot", "soil", "fertilizer", "seeds", "tool"].includes(motif);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 420" width="400" height="420">
  <defs>
    <radialGradient id="bgGlow" cx="50%" cy="42%" r="60%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.28"/>
      <stop offset="55%" stop-color="#121c16" stop-opacity="0.88"/>
      <stop offset="100%" stop-color="#070a08" stop-opacity="1"/>
    </radialGradient>
    <linearGradient id="potGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#3a2f2a"/>
      <stop offset="50%" stop-color="#251e1a"/>
      <stop offset="100%" stop-color="#16110e"/>
    </linearGradient>
    <linearGradient id="rimGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#4e3f38"/>
      <stop offset="50%" stop-color="#302722"/>
      <stop offset="100%" stop-color="#1f1815"/>
    </linearGradient>
  </defs>
  <rect width="400" height="420" fill="url(#bgGlow)"/>
  <circle cx="${120 + hueShift}" cy="84" r="1.8" fill="#ffc48c" opacity="0.6"/>
  <circle cx="310" cy="112" r="2.2" fill="#dcc8ff" opacity="0.55"/>
  <circle cx="88" cy="210" r="1.5" fill="#95d5b2" opacity="0.5"/>
  <circle cx="332" cy="240" r="1.8" fill="#ff7fb0" opacity="0.45"/>
  ${foliage}
  ${isSupply ? "" : potHtml}
</svg>`;
}

export function getPlantSvg(
  motif: Motif,
  accent: string,
  name: string,
  scientific: string
): string {
  return buildBotanicalSvgContent(motif, accent, name, scientific);
}
