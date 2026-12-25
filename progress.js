// 練習紀錄只存在這台裝置的瀏覽器裡，不會上傳。
const KEY = 'go-explorers/v1';
const blank = () => ({ version: 1, puzzles: {}, drills: {}, days: {}, games: [], draft: null, prefs: {} });
const store = globalThis.localStorage;

export const today = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

// 只收看得懂的欄位，別的檔案丟進來不會弄壞畫面。
export function clean(data) {
  if (!data || typeof data !== 'object' || data.version !== 1) return null;
  const object = (value) => (value && typeof value === 'object' && !Array.isArray(value) ? value : {});
  const games = (Array.isArray(data.games) ? data.games : []).filter((g) => g && typeof g.id === 'string' && [5, 7, 9].includes(g.size)
    && ['capture', 'stones', 'area'].includes(g.mode) && Array.isArray(g.moves) && g.moves.every((m) => Number.isInteger(m) && m >= -1 && m < g.size * g.size));
  return { ...blank(), puzzles: object(data.puzzles), drills: object(data.drills), days: object(data.days), games: games.map((g) => ({ ...g, notes: object(g.notes) })), draft: data.draft ?? null, prefs: object(data.prefs) };
}

export function load() {
  try { return clean(JSON.parse(store.getItem(KEY))) ?? blank(); } catch { return blank(); }
}
export function save(data) {
  try { store.setItem(KEY, JSON.stringify(data)); return true; } catch { return false; }
}

function bump(data, field, day = today()) {
  const now = data.days[day] ?? {};
  data.days[day] = { ...now, [field]: (now[field] ?? 0) + 1 };
}

export function solvePuzzle(data, id, { misses = 0, hints = 0 } = {}, day = today()) {
  const old = data.puzzles[id];
  data.puzzles[id] = { first: old?.first ?? day, last: day, times: (old?.times ?? 0) + 1, misses, hints };
  bump(data, 'puzzles', day);
}
export function solveDrill(data, kind, day = today()) {
  data.drills[kind] = (data.drills[kind] ?? 0) + 1;
  bump(data, 'drills', day);
}
export function addGame(data, game, day = today()) {
  data.games.unshift(game);
  data.games.length = Math.min(data.games.length, 200);
  bump(data, 'games', day);
}

export const lessonDone = (data, lesson) => lesson.puzzles.filter((p) => data.puzzles[p.id]).length;
export function nextPuzzle(data, course) {
  for (const lesson of course) for (const puzzle of lesson.puzzles) if (!data.puzzles[puzzle.id]) return { lesson, puzzle };
  return null;
}

// 兩份紀錄合在一起：題目留次數多的，對局用 id 去掉重複。
export function merge(mine, theirs) {
  const pick = (a = {}, b = {}, score) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => [k, score(b[k]) > score(a[k]) ? b[k] : a[k]]));
  const known = new Set(mine.games.map((g) => g.id));
  return {
    ...mine,
    puzzles: pick(mine.puzzles, theirs.puzzles, (v) => v?.times ?? 0),
    drills: pick(mine.drills, theirs.drills, (v) => v ?? 0),
    days: pick(mine.days, theirs.days, (v) => Object.values(v ?? {}).reduce((s, n) => s + n, 0)),
    games: [...mine.games, ...theirs.games.filter((g) => !known.has(g.id))].sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 200),
  };
}

// 給老師看的一段文字，由孩子或家長自己決定要不要傳。
export function report(data, course, now = new Date()) {
  const from = today(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6));
  const week = Object.entries(data.days).filter(([day]) => day >= from).map(([, value]) => value);
  const sum = (key) => week.reduce((total, day) => total + (day[key] ?? 0), 0);
  const done = course.map((lesson) => lessonDone(data, lesson));
  const lines = [`圍棋練習紀錄 ${from} 到 ${today(now)}`, `這七天：練習 ${week.length} 天，課程題 ${sum('puzzles')} 題，無限題 ${sum('drills')} 題，對局 ${sum('games')} 盤。`,
    '課程進度：' + course.map((lesson, i) => `第${lesson.id}堂 ${done[i]}/4`).join('、')];
  const hard = Object.entries(data.puzzles).filter(([, p]) => p.misses >= 2).map(([id]) => id);
  if (hard.length) lines.push('想再練的題：' + hard.join('、'));
  const noted = data.games.find((g) => Object.keys(g.notes ?? {}).length);
  if (noted) { const [k, text] = Object.entries(noted.notes).at(-1); lines.push(`最近寫下的一手：第 ${k} 手，「${text}」`); }
  return lines.join('\n');
}
