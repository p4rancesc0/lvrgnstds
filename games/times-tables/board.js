/* The board: 64 squares on a road from the village to the castle. Drawn once, everything that moves is in game.js. */
const Board = (() => {
  'use strict';

  // the middle of every square, from the start to the castle, on a drawing of 380 x 700
  const PLACES = [
    [52, 650], [92.4, 659], [133.2, 655.1], [173.1, 644.3], [213.6, 651.5], [254.2, 657.4], [294, 646.2], [326.7, 621.6],
    [335.1, 583.5], [304.4, 557.1], [264.3, 564], [224.1, 571.6], [185.2, 557.7], [145.3, 548.3], [106.1, 561.1], [66.8, 560],
    [42.5, 527.5], [59.7, 491.7], [98.2, 482.3], [138.8, 490.3], [178, 479], [215.5, 462.1], [256.5, 466.3], [297.1, 464.8],
    [330.5, 440.9], [321.9, 405.6], [285.9, 385.9], [244.8, 381.3], [204.1, 387.1], [164.9, 400.5], [123.7, 400.1], [84.2, 388.1],
    [51.7, 362.7], [54.7, 326.6], [90.5, 307.4], [131, 315.6], [171.8, 318.4], [210.3, 303.2], [250.6, 296.9], [290.5, 307.9],
    [326.1, 292.5], [335.3, 254.4], [304.3, 228.5], [264, 235.2], [223.4, 241.6], [184.2, 228.3], [144.1, 220.5], [104.4, 232.3],
    [66, 224], [44.5, 190.6], [82.5, 177], [123.5, 180.2], [164.1, 188.2], [203.5, 177.2], [241.9, 162], [281.8, 171.7],
    [318.4, 162.5], [333.9, 125], [308.4, 93.9], [270.3, 78], [229.4, 72], [188.9, 79.8], [149.2, 91.3], [108, 96],
  ];
  const LAST = PLACES.length - 1;
  // colours: inside, border, number. Four landscapes, and the special squares
  const LANDS = [[17, '#F4FAEA', '#8FBB76', '#4C7A3A'], [33, '#E6F3EC', '#5FA58C', '#2A6B57'], [49, '#FDF5E3', '#D5AE68', '#8A6320'], [64, '#F8F2EE', '#B2907F', '#6E4B3B']];
  const START = ['#C6E8AE', '#5E9A4C', '#3A6B2C'], GOAL = ['#FFFAF0', '#8A6A45', '#6E4B3B'], GOLD = ['#FADFA8', '#D9A03F', '#8A5A0E'];
  const TEAL = ['#BEE7D8', '#4FA98A', '#1F6B55'], PURPLE = ['#DED7F6', '#8A7FD4', '#4E44A0'], CORAL = ['#F8CDBB', '#D07A55', '#8F3F22'];
  const SPECIAL = { 0: START, 4: TEAL, 7: GOLD, 10: PURPLE, 16: CORAL, 21: GOLD, 25: TEAL, 29: PURPLE, 33: CORAL, 38: GOLD, 44: PURPLE, 46: TEAL, 50: GOLD, 52: CORAL, 58: PURPLE, [LAST]: GOAL };
  // the golden squares are the ones that take you forward. Asked here, so that the colour and the rule can never differ
  const golden = i => SPECIAL[i] === GOLD;

  const ROAD = `M52,650C61.7,651.7 89.0,661.0 110,660C131.0,659.0 155.0,644.3 178,644C201.0,643.7 225.7,659.3 248,658C270.3,656.7 297.0,647.0 312,636C327.0,625.0 340.0,605.3 338,592C336.0,578.7 318.3,559.3 300,556C281.7,552.7 252.7,573.3 228,572C203.3,570.7 176.7,549.0 152,548C127.3,547.0 98.3,570.0 80,566C61.7,562.0 42.7,538.0 42,524C41.3,510.0 58.0,487.7 76,482C94.0,476.3 126.7,493.3 150,490C173.3,486.7 193.0,465.7 216,462C239.0,458.3 268.0,473.3 288,468C308.0,462.7 334.3,443.0 336,430C337.7,417.0 316.3,398.0 298,390C279.7,382.0 250.0,380.0 226,382C202.0,384.0 177.7,401.0 154,402C130.3,403.0 102.3,397.3 84,388C65.7,378.7 43.7,359.3 44,346C44.3,332.7 66.3,312.3 86,308C105.7,303.7 137.0,322.0 162,320C187.0,318.0 212.0,298.0 236,296C260.0,294.0 289.0,313.3 306,308C323.0,302.7 338.7,277.3 338,264C337.3,250.7 320.3,231.7 302,228C283.7,224.3 252.7,243.3 228,242C203.3,240.7 178.0,221.3 154,220C130.0,218.7 102.3,238.7 84,234C65.7,229.3 42.0,201.7 44,192C46.0,182.3 74.7,176.7 96,176C117.3,175.3 147.7,190.3 172,188C196.3,185.7 220.0,164.3 242,162C264.0,159.7 288.7,180.0 304,174C319.3,168.0 335.0,140.3 334,126C333.0,111.7 316.0,97.0 298,88C280.0,79.0 249.7,71.7 226,72C202.3,72.3 175.7,86.0 156,90C136.3,94.0 116.0,95.0 108,96`;
  const LAND = `
    <rect x="8" y="8" width="364" height="684" fill="#DCEBCE"/><path d="M8,8 H372 V516 C318,528 262,510 198,520 C132,530 76,508 8,518 Z" fill="#C6DFB8"/>
    <path d="M8,8 H372 V331 C314,343 254,326 194,335 C130,345 68,325 8,334 Z" fill="#F0E3C4"/><path d="M8,8 H372 V191 C310,203 250,187 190,195 C126,204 78,185 8,194 Z" fill="#DCD6CF"/>
    <path d="M8,518 C76,508 132,530 198,520 C262,510 318,528 372,516" fill="none" stroke="#B4CFA4" stroke-width="1.5"/>
    <path d="M8,334 C68,325 130,345 194,335 C254,326 314,343 372,331" fill="none" stroke="#E2CE9C" stroke-width="2.5"/>
    <path d="M8,194 C78,185 126,204 190,195 C250,187 310,203 372,191" fill="none" stroke="#C4BCB2" stroke-width="2"/><path d="M142,138 L184,96 L226,138 Z" fill="#B9B7AE"/>
    <path d="M184,96 L226,138 L202,138 Z" fill="#9E9C93"/><path d="M173,108 L184,96 L195,108 L188,103 L180,111 Z" fill="#F4F2EA"/><path d="M212,138 L250,100 L288,138 Z" fill="#C6C4BB"/>
    <path d="M250,100 L288,138 L266,138 Z" fill="#ABA99F"/><path d="M240,111 L250,100 L260,111 L254,106 L247,114 Z" fill="#F4F2EA"/><path d="M252,58 L288,20 L324,58 Z" fill="#B9B7AE"/>
    <path d="M288,20 L324,58 L302,58 Z" fill="#9E9C93"/><path d="M278,32 L288,20 L298,32 L292,28 L285,35 Z" fill="#F4F2EA"/><path d="M314,58 L344,26 L374,58 Z" fill="#C6C4BB"/>
    <path d="M344,26 L374,58 L354,58 Z" fill="#ABA99F"/><rect x="18" y="72" width="17" height="70" fill="#CABFB3"/><rect x="64" y="78" width="17" height="64" fill="#CABFB3"/>
    <rect x="33" y="88" width="33" height="54" fill="#DED5CA"/><path d="M18,72 L26.5,54 L35,72 Z" fill="#B4614A"/><path d="M64,78 L72.5,60 L81,78 Z" fill="#B4614A"/>
    <path d="M33,88 L49.5,74 L66,88 Z" fill="#C2705A"/><rect x="43" y="122" width="13" height="20" rx="6.5" fill="#7A5C43"/><rect x="22" y="90" width="7" height="9" rx="2" fill="#7A5C43"/>
    <rect x="68" y="96" width="7" height="9" rx="2" fill="#7A5C43"/><rect x="25" y="32" width="3" height="24" fill="#8A6A45"/><path d="M28,34 L48,40 L28,46 Z" fill="#DC5F3A"/>
    <ellipse cx="130" cy="203" rx="11" ry="6" fill="#C0BEB4"/><path d="M176,218 L200,196 L224,218 Z" fill="#C6C4BB"/><ellipse cx="285" cy="200" rx="14" ry="8" fill="#C0BEB4"/>
    <ellipse cx="301" cy="208" rx="9" ry="5" fill="#B4B2A8"/><ellipse cx="34" cy="278" rx="14" ry="8" fill="#D8C49A"/><ellipse cx="52" cy="292" rx="9" ry="5" fill="#CBB98C"/>
    <rect x="117" y="252" width="7" height="34" rx="3.5" fill="#5A9A5E"/><rect x="106" y="262" width="11" height="6" rx="3" fill="#5A9A5E"/><rect x="103" y="250" width="6" height="18" rx="3" fill="#5A9A5E"/>
    <rect x="205" y="254" width="7" height="32" rx="3.5" fill="#5A9A5E"/><rect x="212" y="262" width="11" height="6" rx="3" fill="#5A9A5E"/><rect x="220" y="250" width="6" height="18" rx="3" fill="#5A9A5E"/>
    <path d="M254,284 C266,270 288,270 300,284 Z" fill="#EBD9A8"/><ellipse cx="120" cy="360" rx="12" ry="6" fill="#C0BEB4"/><ellipse cx="141" cy="368" rx="8" ry="4" fill="#B4B2A8"/>
    <circle cx="200" cy="352" r="9" fill="#8FB86F"/><path d="M258,366 C272,352 292,352 306,366 Z" fill="#EBD9A8"/><ellipse cx="334" cy="340" rx="14" ry="8" fill="#C0BEB4"/>
    <ellipse cx="319" cy="353" rx="9" ry="5" fill="#B4B2A8"/><path d="M118,418 L131,464 L105,464 Z" fill="#4F8A5C"/><path d="M118,418 L131,464 L118,464 Z" fill="#3D7049"/>
    <rect x="115.5" y="464" width="5" height="8" fill="#8A6A45"/><path d="M186,404 L198,446 L174,446 Z" fill="#5FA966"/><path d="M186,404 L198,446 L186,446 Z" fill="#418C52"/>
    <rect x="183.5" y="446" width="5" height="8" fill="#8A6A45"/><path d="M254,404 L266,444 L242,444 Z" fill="#4F8A5C"/><path d="M254,404 L266,444 L254,444 Z" fill="#3D7049"/>
    <rect x="251.5" y="444" width="5" height="8" fill="#8A6A45"/><circle cx="318" cy="428" r="7" fill="#6DB472"/><circle cx="24" cy="448" r="8" fill="#6DB472"/>
    <ellipse cx="225" cy="518" rx="52" ry="20" fill="#9FCFE4"/><ellipse cx="218" cy="513" rx="34" ry="10" fill="#C1E2F0"/>
    <path d="M177,516 L175,505 M183,519 L183,507 M271,517 L273,506" stroke="#6DA85C" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M112,510 L123,532 L101,532 Z" fill="#5FA966"/>
    <path d="M112,510 L123,532 L112,532 Z" fill="#418C52"/><rect x="109.5" y="532" width="5" height="7" fill="#8A6A45"/><path d="M316,472 L331,532 L301,532 Z" fill="#4F8A5C"/>
    <path d="M316,472 L331,532 L316,532 Z" fill="#3D7049"/><rect x="313.5" y="532" width="5" height="10" fill="#8A6A45"/><rect x="28" y="604" width="26" height="20" fill="#E5D3B6"/>
    <path d="M24,604 L41,588 L58,604 Z" fill="#B4614A"/><rect x="37" y="612" width="8" height="12" fill="#7A5C43"/><rect x="64" y="612" width="19" height="13" fill="#E5D3B6"/>
    <path d="M60,612 L73.5,600 L87,612 Z" fill="#C2705A"/><rect x="100" y="600" width="3" height="22" fill="#8A6A45"/><rect x="103" y="602" width="18" height="9" rx="2" fill="#D8BE93"/>
    <path d="M150,580 L165,614 L135,614 Z" fill="#5FA966"/><path d="M150,580 L165,614 L150,614 Z" fill="#418C52"/><rect x="147.5" y="614" width="5" height="12" fill="#8A6A45"/>
    <circle cx="196" cy="622" r="10" fill="#6DB472"/><circle cx="208" cy="616" r="7" fill="#84C285"/><circle cx="262" cy="614" r="9" fill="#6DB472"/><circle cx="290" cy="620" r="7" fill="#84C285"/>
    <circle cx="332" cy="660" r="9" fill="#6DB472"/><circle cx="350" cy="672" r="7" fill="#84C285"/><circle cx="26" cy="672" r="7" fill="#6DB472"/>`;

  function square([x, y], i) {
    const [fill, border, ink] = SPECIAL[i] || LANDS.find(([end]) => i < end).slice(1), width = i === 0 || i === LAST ? 2 : SPECIAL[i] ? 1.5 : 1;
    return `<circle cx="${x}" cy="${y}" r="14.7" fill="${fill}" stroke="${border}" stroke-width="${width}"/><text x="${x}" y="${y + 4}" fill="${ink}">${i + 1}</text>`;
  }
  const svg = () => `<g clip-path="url(#frame)">${LAND}
    <path d="${ROAD}" fill="none" stroke="#C9A96B" stroke-width="44" stroke-linecap="round" stroke-linejoin="round"/><path d="${ROAD}" fill="none" stroke="#EFE0C0" stroke-width="36" stroke-linecap="round" stroke-linejoin="round"/>
    <g font-family="system-ui,sans-serif" font-size="11" text-anchor="middle">${PLACES.map(square).join('')}</g></g>
    <rect x="8" y="8" width="364" height="684" rx="18" fill="none" stroke="#8A6A45" stroke-width="3"/><rect x="15" y="15" width="350" height="670" rx="13" fill="none" stroke="#DCC79B" stroke-width="1.5"/>`;

  return { PLACES, LAST, WIDTH: 380, HEIGHT: 700, golden, svg };
})();
