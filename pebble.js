// 有表情的棋子。首頁、對手、答題的回應都用這一份，圖是自己畫的。
const oval = (rx, ry, dx = 0) => `<ellipse cx="${36 + dx}" cy="47" rx="${rx}" ry="${ry}"/><ellipse cx="${64 + dx}" cy="47" rx="${rx}" ry="${ry}"/>`;
const line = (d, w = 5) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const faces = {
  calm: [oval(5.5, 8.5), line('M43 64 Q50 69 57 64')],
  happy: [line('M29 49 Q36 39 43 49 M57 49 Q64 39 71 49'), line('M37 60 Q50 76 63 60')],
  worry: [oval(6.5, 9.5), line('M27 34 L40 29 M73 34 L60 29', 4) + line('M42 69 Q50 61 58 69')],
  think: [oval(5.5, 8.5, 6), line('M58 30 Q67 25 75 31', 4) + line('M47 66 H60')],
  sly: [oval(5.5, 6), line('M27 33 L43 38 M73 33 L57 38') + line('M41 63 Q53 70 61 60')],
  old: [line('M30 48 H42 M58 48 H70'), line('M26 37 Q35 28 45 37 M55 37 Q65 28 74 37', 7) + line('M40 63 Q50 58 60 63 M44 70 V80 M50 71 V84 M56 70 V80', 4)],
};
export function pebble(color, { mood = 'calm', text = '' } = {}) {
  const [eyes, rest] = faces[mood] ?? faces.calm;
  return `<span class="pebble" data-color="${color}" data-mood="${mood}">${text ? `<b>${text}</b>` : `<svg viewBox="0 0 100 100" aria-hidden="true"><g class="eyes" fill="currentColor">${eyes}</g>${rest}</svg>`}</span>`;
}
const glyph = (d) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
export const icons = {
  close: glyph('M6 6 18 18 M18 6 6 18'), back: glyph('M15 5 8 12 15 19'), next: glyph('M9 5 16 12 9 19'),
  sound: glyph('M4 10v4h3l5 4V6L7 10z M16 9.5q2 2.5 0 5 M18.5 7q4 5 0 10'), full: glyph('M4 9V4h5 M20 9V4h-5 M4 15v5h5 M20 15v5h-5'),
  paper: glyph('M6 3h12v18H6z M9.5 9h5 M9.5 13.5h5'), screen: glyph('M3 4.5h18v12H3z M8.5 20.5h7'), board: glyph('M4 4h16v16H4z M4 12h16 M12 4v16'), house: glyph('M3.5 11.5 12 4l8.5 7.5 M6 10v10h12V10'),
  help: glyph('M8.5 9a3.5 3.5 0 1 1 5.2 3Q12 13 12 15 M12 19.2v.1'), plus: glyph('M12 5v14 M5 12h14'), minus: glyph('M5 12h14'), clock: glyph('M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17z M12 7.5V12l3 2'),
  map: glyph('M4 18.5a1.5 1.5 0 1 0 3 0 1.5 1.5 0 0 0-3 0z M7 18.5h8a3.4 3.4 0 0 0 0-6.8H9a3.4 3.4 0 0 1 0-6.8h7 M16 4.9a1.5 1.5 0 1 0 3 0 1.5 1.5 0 0 0-3 0z'), wave: glyph('M12 4a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z M4.5 20q1-6 7.5-6t7.5 6'),
  print: glyph('M7 8.5V3.5h10v5 M7 17H4V8.5h16V17h-3 M7 13.5h10v7H7z'), open: glyph('M3.5 6h6l2 2.5h9V19h-17z'), child: glyph('M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z M9.3 10.5v.8 M14.7 10.5v.8 M8.8 14.6q3.2 3 6.4 0'),
};

// 每堂課一個畫面。zoom 是放得下幾條線，越小棋子越大。stones 是 [行, 列, 顏色, 表情或手數]，(0, 0) 在正中間。
export const scenes = {
  1: { zoom: 1.75, stones: [[0, 0, 1, 'calm']] },
  2: { zoom: 3.3, stones: [[-1, 0, 1, 'happy'], [0, 0, 1, 'happy'], [1, 0, 1, 'happy']] },
  3: { zoom: 3.3, stones: [[0, 0, 1, 'worry'], [-1, 0, 2, 'sly'], [0, -1, 2, 'sly'], [0, 1, 2, 'sly']] },
  4: { zoom: 3.4, stones: [[1, -1, 1, 'think'], [0, -1, 2, 'calm'], [-1, 0, 2, 'calm'], [1, 0, 2, 'calm'], [0, 1, 2, 'calm']] },
  5: { zoom: 3.3, stones: [[-1, 1, 1, 'think'], [0, 0, 1, 1, 'ghost'], [1, -1, 2, 2, 'ghost']] },
  6: { zoom: 5.3, stones: [-2, -1, 0, 1, 2].flatMap((x) => [-1, 0, 1].filter((y) => y || Math.abs(x) !== 1).map((y) => [x, y, 1, ' '])) },
  7: { zoom: 3.4, stones: [-1, 0, 1].flatMap((y) => [[-1, y, 1, 'think'], [1, y, 2, 'calm']]) },
  8: { zoom: 3.4, stones: [[-1, 0, 1, 1], [0, 1, 2, 2], [1, 0, 1, 3], [0, -1, 2, 4], [-1, -1, 1, 5]] },
};
export function setScene(world, { zoom, stones }) {
  world.style.setProperty('--zoom', zoom);
  world.querySelector('.scene').innerHTML = stones.map(([x, y, color, face, ghost], k) => `<span class="spot ${ghost ?? ''}" style="--x:${x};--y:${y};--k:${k}">${pebble(color, typeof face === 'number' || face === ' ' ? { text: face } : { mood: face })}</span>`).join('');
}
export const world = '<div class="world" aria-hidden="true"><i class="grid"></i><div class="scene"></div></div>';
