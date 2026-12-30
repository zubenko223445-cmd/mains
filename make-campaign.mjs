import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('./brand/campaign/', import.meta.url));
await mkdir(dir, { recursive: true });
const themes = [
  { id: 'violet', title: 'Игровой маркетплейс', line: 'Находи предложения по любимым играм', light: '#c3adff', mid: '#7955ff', dark: '#25144f' },
  { id: 'cyan', title: 'Игровые товары', line: 'Предметы, ключи и услуги в одном каталоге', light: '#8df5ee', mid: '#18a7c4', dark: '#103949' },
  { id: 'rose', title: 'Продавай на Квестли', line: 'Размещай свои предложения на площадке', light: '#ffbbde', mid: '#d34c9b', dark: '#481d43' }
];
const defs = t => `<defs>
  <linearGradient id="bg" x2="1" y2="1"><stop stop-color="#111322"/><stop offset=".56" stop-color="${t.dark}"/><stop offset="1" stop-color="${t.mid}"/></linearGradient>
  <linearGradient id="top" x2="1" y2="1"><stop stop-color="${t.light}"/><stop offset="1" stop-color="${t.mid}"/></linearGradient>
  <linearGradient id="side" x2="1" y2="1"><stop stop-color="${t.mid}"/><stop offset="1" stop-color="${t.dark}"/></linearGradient>
  <radialGradient id="glow"><stop stop-color="${t.mid}" stop-opacity=".7"/><stop offset="1" stop-color="${t.mid}" stop-opacity="0"/></radialGradient>
  <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse"><path d="M48 0H0V48" fill="none" stroke="${t.light}" stroke-opacity=".16" stroke-width="1"/></pattern>
</defs>`;
const cube = `<g stroke-linejoin="round">
  <path d="M0 70 120 0 240 70 120 140Z" fill="url(#top)" stroke="#e5dcff" stroke-opacity=".65" stroke-width="2"/>
  <path d="M0 70 120 140 120 280 0 210Z" fill="url(#side)" stroke="#b9aaff" stroke-opacity=".6" stroke-width="2"/>
  <path d="M120 140 240 70 240 210 120 280Z" fill="#23174e" stroke="#b9aaff" stroke-opacity=".6" stroke-width="2"/>
  <path d="M55 70 120 32 185 70 120 108Z" fill="#f4efff" fill-opacity=".9"/>
  <path d="M16 111 104 162 M16 125 104 176 M136 250 224 199" fill="none" stroke="#eee7ff" stroke-opacity=".24" stroke-width="2"/>
</g>`;
const mark = `<g><rect width="72" height="72" rx="21" fill="url(#top)"/><path d="M18 15H30V31L48 15H60L39 36 61 57H46L30 41V57H18Z" fill="#fff"/><path d="M18 15H23V57H18Z" fill="#ded3ff" opacity=".6"/></g>`;
const font = 'font-family="Segoe UI,Arial,sans-serif"';
const svg = (w,h,t,body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${defs(t)}${body}</svg>`;
for (const t of themes) {
  const art = svg(1600,900,t,`
    <rect width="1600" height="900" fill="url(#bg)"/>
    <circle cx="1260" cy="410" r="510" fill="url(#glow)"/>
    <path d="M920 0H1600V900H700Z" fill="url(#grid)"/>
    <g fill="none" stroke="${t.light}" stroke-opacity=".32" stroke-width="2">
      <ellipse cx="1230" cy="450" rx="320" ry="105" transform="rotate(-24 1230 450)"/>
      <ellipse cx="1230" cy="450" rx="350" ry="130" transform="rotate(-24 1230 450)"/>
    </g>
    <g transform="translate(1040 190) scale(1.65)">${cube}</g>
    <g fill="${t.light}"><path d="M1450 130l5 16 16 5-16 5-5 16-5-16-16-5 16-5Z"/><circle cx="980" cy="310" r="5"/><circle cx="1490" cy="650" r="6"/></g>
    <g transform="translate(90 85)">${mark}</g>
    <g ${font} fill="#fff"><text x="180" y="135" font-size="40" font-weight="700">Квестли</text>
      <text x="90" y="300" font-size="23" letter-spacing="5" fill="${t.light}" font-weight="700">КВЕСТЛИ</text>
      <text x="86" y="410" font-size="68" font-weight="800">${t.title}</text>
      <text x="90" y="478" font-size="29" fill="#e4def6">${t.line}</text>
      <rect x="90" y="540" width="300" height="66" rx="33" fill="${t.light}"/>
      <text x="122" y="583" font-size="26" font-weight="700" fill="#18132d">Открыть каталог →</text>
    </g>
    <path d="M90 810H1510" stroke="${t.light}" stroke-opacity=".32"/>
    <text x="90" y="855" ${font} font-size="19" letter-spacing="3" fill="${t.light}">ИГРЫ · ПРЕДМЕТЫ · УСЛУГИ</text>
  `);
  await writeFile(dir + t.id + '-banner.svg', art);
}
for (const [format,w,h,x,y,scale] of [
  ['tiktok',1080,1920,48,1390,1.25],
  ['youtube',1920,1080,70,868,1.15],
  ['twitch',1920,1080,42,36,.95]
]) {
  const t = themes[0];
  const overlay = svg(w,h,t,`
    <g transform="translate(${x} ${y}) scale(${scale})">
      <path d="M24 6H520L568 54V142H24Q0 142 0 118V30Q0 6 24 6Z" fill="#0c091b" opacity=".5" transform="translate(0 6)"/>
      <path d="M24 0H520L568 48V136H24Q0 136 0 112V24Q0 0 24 0Z" fill="url(#bg)" stroke="#ab94ff" stroke-width="2"/>
      <path d="M410 1H520L567 48V135H410Z" fill="url(#grid)"/>
      <g transform="translate(18 32)">${mark}</g>
      <g ${font}><text x="108" y="61" fill="#fff" font-size="40" font-weight="800">Квестли</text>
      <text x="110" y="94" fill="#d4c8ff" font-size="21">Игровой маркетплейс</text></g>
      <g transform="translate(470 28) scale(.28)">${cube}</g>
      <path d="M22 126H350" stroke="url(#top)" stroke-width="3" stroke-linecap="round"/>
    </g>`);
  await writeFile(dir + format + '-overlay.svg', overlay);
}
