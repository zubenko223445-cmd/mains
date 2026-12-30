import { readFile, writeFile } from 'node:fs/promises';

for (const [format, x, y, scale] of [
  ['tiktok',48,1390,1.25], ['youtube',70,868,1.15], ['twitch',42,36,.95]
]) {
  const url = new URL('./campaign/' + format + '-overlay.svg', import.meta.url);
  let svg = await readFile(url, 'utf8');
  const start = svg.indexOf('    <g transform="translate(');
  if (start < 0) throw Error('Overlay group missing');
  const video = format !== 'twitch';
  const motion = video
    ? `<animateTransform attributeName="transform" type="translate" dur="8s" repeatCount="indefinite" values="0 32;0 0;0 0;0 0;0 20" keyTimes="0;.09;.88;.96;1" calcMode="spline" keySplines=".2 .8 .2 1;0 0 1 1;0 0 1 1;.4 0 1 1"/>
       <animate attributeName="opacity" dur="8s" repeatCount="indefinite" values="0;1;1;0" keyTimes="0;.08;.92;1"/>`
    : `<animateTransform attributeName="transform" type="translate" dur="5s" repeatCount="indefinite" values="0 0;0 -3;0 0" keyTimes="0;.5;1"/>`;
  svg = svg.slice(0,start) + '<g>' + motion + svg.slice(start).replace('</svg>',
    `<g transform="translate(${x} ${y}) scale(${scale})">
       <path d="M0 -8 2 -2 8 0 2 2 0 8 -2 2 -8 0 -2 -2Z" fill="#e8deff">
         <animateTransform attributeName="transform" type="translate" values="20 15;540 15;20 15" dur="4s" repeatCount="indefinite"/>
         <animate attributeName="opacity" values="0;.9;0;0" keyTimes="0;.45;.65;1" dur="4s" repeatCount="indefinite"/>
       </path></g></g></svg>`);
  await writeFile(new URL('./campaign/' + format + '-animated.svg', import.meta.url), svg);
}
