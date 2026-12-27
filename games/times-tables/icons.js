/* The players and the die, drawn here so that they look the same on every device. */
const Icons = (() => {
  'use strict';

  const svg = (inside, name) => `<svg viewBox="0 0 64 64" role="img" aria-label="${name}">${inside}</svg>`;
  const eyes = (x, y, r) => [x, 64 - x].map(cx => `<circle cx="${cx}" cy="${y}" r="${r}" fill="#33261E"/><circle cx="${cx + r * .35}" cy="${y - r * .35}" r="${r * .32}" fill="#fff"/>`).join('');

  const fox = svg(`<path d="M9 5 L29 19 L10 35 Z M55 5 L35 19 L54 35 Z" fill="#D9632F"/><path d="M13 12 L24 20 L14 29 Z M51 12 L40 20 L50 29 Z" fill="#5B3A2C"/>
    <path d="M32 13 C46 13 57 22 58 32 C54 45 42 53 32 60 C22 53 10 45 6 32 C7 22 18 13 32 13 Z" fill="#EE8445"/>
    <path d="M6 32 C17 32 26 39 32 60 C22 53 10 45 6 32 Z M58 32 C47 32 38 39 32 60 C42 53 54 45 58 32 Z" fill="#FFF3E4"/>${eyes(22, 33, 3.6)}<path d="M27.5 50 Q32 47 36.5 50 Q35 56 32 57 Q29 56 27.5 50 Z" fill="#33261E"/>`, 'Volpe');
  const frog = svg(`<circle cx="17" cy="18" r="12" fill="#58B06A"/><circle cx="47" cy="18" r="12" fill="#58B06A"/><path d="M32 16 C50 16 61 26 61 39 C61 51 48 58 32 58 C16 58 3 51 3 39 C3 26 14 16 32 16 Z" fill="#58B06A"/>
    <path d="M12 45 C18 56 46 56 52 45 C48 58 16 58 12 45 Z" fill="#BFE6B8"/><circle cx="17" cy="18" r="7.5" fill="#fff"/><circle cx="47" cy="18" r="7.5" fill="#fff"/>${eyes(18, 19, 4.2)}
    <path d="M14 41 Q32 54 50 41" fill="none" stroke="#2C6B3B" stroke-width="3" stroke-linecap="round"/><circle cx="11" cy="37" r="4" fill="#F3A9A0"/><circle cx="53" cy="37" r="4" fill="#F3A9A0"/><circle cx="29" cy="32" r="1.4" fill="#2C6B3B"/><circle cx="35" cy="32" r="1.4" fill="#2C6B3B"/>`, 'Rana');
  const robot = svg(`<path d="M32 6 V16" stroke="#6A5FB8" stroke-width="3"/><circle cx="32" cy="6" r="4.5" fill="#F2B84B"/><rect x="3" y="27" width="8" height="15" rx="4" fill="#6A5FB8"/><rect x="53" y="27" width="8" height="15" rx="4" fill="#6A5FB8"/>
    <rect x="8" y="15" width="48" height="42" rx="13" fill="#9A8FE0"/><rect x="15" y="23" width="34" height="18" rx="9" fill="#2E2A4F"/><circle cx="25" cy="32" r="4.4" fill="#7CF0D0"/><circle cx="39" cy="32" r="4.4" fill="#7CF0D0"/><path d="M24 48 H40" stroke="#5C51A8" stroke-width="3.5" stroke-linecap="round"/>`, 'Computer');

  const PIPS = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [0, 2], [2, 0], [2, 2]], 5: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]], 6: [[0, 0], [1, 0], [2, 0], [0, 2], [1, 2], [2, 2]] };
  const die = n => svg(`<rect x="4" y="4" width="56" height="56" rx="13" fill="#FFFDF8" stroke="#8A6A45" stroke-width="3"/>${(PIPS[n] || []).map(([row, col]) => `<circle cx="${17 + col * 15}" cy="${17 + row * 15}" r="5.4" fill="#B4614A"/>`).join('')}`, n ? `Dado: ${n}` : 'Dado');

  return { fox, frog, robot, die };
})();
