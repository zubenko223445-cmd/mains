import { writeFile } from 'node:fs/promises';

for (const [format,w,h] of [['tiktok',1080,1920],['youtube',1920,1080],['twitch',1920,1080]]) {
  const portrait = h > w;
  const cx = portrait ? 540 : 960;
  const cy = portrait ? 720 : 390;
  const label = format === 'twitch' ? 'Скоро начнём' : 'Игровой маркетплейс';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="back" x2="1" y2="1"><stop stop-color="#101121"/><stop offset=".55" stop-color="#25164b"/><stop offset="1" stop-color="#5332a3"/></linearGradient>
    <linearGradient id="face" x2="1" y2="1"><stop stop-color="#d6c5ff"/><stop offset="1" stop-color="#7651ff"/></linearGradient>
    <radialGradient id="halo"><stop stop-color="#865fff" stop-opacity=".8"/><stop offset="1" stop-color="#865fff" stop-opacity="0"/></radialGradient>
    <pattern id="grid" width="64" height="64" patternUnits="userSpaceOnUse"><path d="M64 0H0V64" stroke="#c1abff" stroke-opacity=".15" fill="none"/></pattern>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#back)"/>
  <rect width="${w}" height="${h}" fill="url(#grid)"/>
  <circle cx="${cx}" cy="${cy}" r="480" fill="url(#halo)">
    <animate attributeName="r" values="420;500;420" dur="4s" repeatCount="indefinite"/>
  </circle>
  <g transform="translate(${cx} ${cy})">
    <g fill="none" stroke="#b59cff" stroke-opacity=".38" stroke-width="3">
      <ellipse rx="340" ry="100" transform="rotate(-24)"/>
      <ellipse rx="380" ry="125" transform="rotate(-24)"/>
      <circle r="245" stroke-dasharray="4 18"><animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="30s" repeatCount="indefinite"/></circle>
    </g>
    <g>
      <animateTransform attributeName="transform" type="translate" values="0 0;0 -16;0 0" dur="3s" repeatCount="indefinite"/>
      <path d="M-130 -130H90L145 -75V130H-130Q-150 130 -150 110V-110Q-150 -130 -130 -130Z" fill="url(#face)" stroke="#e8ddff" stroke-width="4"/>
      <path d="M-80 -82H-20V-12L55 -82H115L14 5 118 92H48L-20 28V92H-80Z" fill="#fff"/>
    </g>
    <g fill="#dfd1ff"><path d="M-305 -190l5 18 18 5-18 5-5 18-5-18-18-5 18-5Z"/><circle cx="310" cy="135" r="7"/></g>
  </g>
  <g font-family="Segoe UI,Arial,sans-serif" text-anchor="middle">
    <text x="${cx}" y="${cy+365}" font-size="100" font-weight="800" fill="#fff" letter-spacing="-5">Квестли</text>
    <text x="${cx}" y="${cy+425}" font-size="34" fill="#dbceff">${label}</text>
  </g>
  <path d="M0 ${h-28}H${w}" stroke="#a68bff" stroke-width="5" stroke-dasharray="180 40">
    <animate attributeName="stroke-dashoffset" from="0" to="-220" dur="2s" repeatCount="indefinite"/>
  </path>
</svg>`;
  await writeFile(new URL('./campaign/' + format + '-intro.svg', import.meta.url), svg);
}
