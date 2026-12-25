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
// 中文標題只在標點後面換行，不把詞切開。
export const soften = (text) => text.replace(/[，；。]/g, '$&<wbr>');
const glyph = (d) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
export const icons = {
  close: glyph('M6 6 18 18 M18 6 6 18'), back: glyph('M15 5 8 12 15 19'), next: glyph('M9 5 16 12 9 19'),
  sound: glyph('M4 10v4h3l5 4V6L7 10z M16 9.5q2 2.5 0 5 M18.5 7q4 5 0 10'), full: glyph('M4 9V4h5 M20 9V4h-5 M4 15v5h5 M20 15v5h-5'),
};
