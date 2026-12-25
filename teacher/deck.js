// 照上課時間和人數排出今天的簡報。只算，不畫；畫面在 live.js。
import { course } from '../course.js';
import { guide } from './guide.js';
import { stories } from './stories.js';

export const limits = { minutes: [40, 120], kids: [1, 30] };
export const fit = (value, [low, high], fallback) => (Number.isFinite(Number(value)) && value !== '' && value !== null ? Math.min(high, Math.max(low, Math.round(Number(value)))) : fallback);

// 幾個孩子，怎麼分組、要幾副棋盤、怎麼換對手、題目怎麼回答。
export function grouping(kids) {
  const pairs = Math.max(1, Math.floor(kids / 2)), odd = kids > 1 && kids % 2 === 1;
  return {
    pairs, odd,
    pair: kids === 1 ? '和老師下，或和網站的小石頭下。' : odd ? `${pairs} 組。有一組三個人：兩個人下，一個人當小裁判，下完輪流。` : `${pairs} 組，兩個人一組。`,
    swap: kids === 1 ? '黑白交換，再下一盤。' : pairs === 1 ? '黑白交換，再下一盤。' : '黑棋坐著不動，白棋往右換一桌。',
    answer: kids <= 6 ? '輪流上來點' : kids <= 16 ? '兩個人先討論' : '全班用手指比',
    answerHow: kids <= 6 ? '每一題請一個孩子上來點。' : kids <= 16 ? '兩個人先討論，再請一組上來點。' : '全班先用手指比位置，再請一組上來點。',
    meet: kids <= 12 ? '一個一個說：你的名字，還有最近喜歡的東西。' : '和旁邊的同學說：你的名字，還有最近喜歡的東西。',
  };
}

// 對局各輪的名字。第 6 堂先玩排形狀，第 8 堂下完要走回去看。
const rounds = (id) => ({ 6: ['你吃得掉我嗎', course[5].game.name, '再換一個對手'], 8: [course[7].game.name, '走回去看', '再下一盤'] })[id] ?? [course[id - 1].game.name, '換對手，再下一盤', '再換一個對手'];

export function makeDeck({ id, minutes = 60, kids = 12 }) {
  const item = guide[id], lesson = course[id - 1], group = grouping(kids), first = id === 1, story = stories[id];
  const part = (share, low, high) => Math.min(high, Math.max(low, Math.round(minutes * share)));
  const long = minutes >= 75;
  const list = [
    first ? { key: 'greet', title: '認識大家，說好約定', minutes: part(0.08, 4, 8), how: `先介紹自己。再請孩子${group.meet}最後一起唸一次約定。` }
      : { key: 'recap', title: '上次學了什麼', minutes: 2, how: '先讓孩子說，再按答案。說不出來也沒關係，今天會再用到。' },
    { key: 'story', title: `故事：${story.title}`, minutes: minutes < 50 ? 2 : 3, how: '一次一句。唸到問句就停下來，讓孩子猜，不公布答案。' },
    ...(long ? [{ key: 'old', title: `${item.story.kind}：${item.story.title}`, minutes: minutes >= 105 ? 7 : 5, how: `一次一句。講完問：「${item.story.ask}」` }] : []),
    { key: 'open', title: '今天要找的答案', minutes: 2, how: item.plan[0].how },
    { key: 'demo', title: item.plan[1].title, minutes: part(0.15, 6, 16), how: item.plan[1].how },
    { key: 'quiz', title: item.plan[2].title, minutes: part(0.15, 6, 16), how: `${group.answerHow}${item.plan[2].how}` },
    ...(minutes >= 80 ? [{ key: 'rest', title: '喝水，動一動', minutes: 3, how: '離開座位，回來的時候先把棋盤擺好。' }] : []),
    { key: 'close', title: item.plan[5].title, minutes: part(0.08, 4, 8), how: item.plan[5].how },
  ];
  // 剩下的時間全部給孩子下棋。
  const left = minutes - list.reduce((sum, s) => sum + s.minutes, 0), names = rounds(id);
  const times = left < 20 && ![6, 8].includes(id) ? [left] : left > 45 ? [Math.round(left * 0.4), Math.round(left * 0.3)] : [Math.round(left * 0.6)];
  if (times.length > 1 || left >= 20 || [6, 8].includes(id)) times.push(left - times.reduce((a, b) => a + b, 0));
  const play = times.map((time, k) => ({ key: 'play', round: k, name: names[k], title: item.plan[3 + k]?.title && k < 2 ? item.plan[3 + k].title : names[k], minutes: time,
    note: k === 0 ? group.pair : id === 8 && k === 1 ? '和剛才的對手一起，擺出你想聊的那一手。' : group.swap,
    how: k === 0 ? `${group.pair}${item.plan[3].how}` : k === 1 ? item.plan[4].how : '下完的組別，先挑一手說給對方聽，再收棋子。' }));
  const rest = list.findIndex((s) => s.key === 'rest'), at = rest < 0 ? list.length - 1 : rest;
  return [...list.slice(0, at), play[0], ...(rest < 0 ? [] : [list[rest]]), ...play.slice(1), list.at(-1)];
}

// 一句一句拆開。引號要跟著前一句走。
export const sentences = (text) => text.match(/[^。？！]+[。？！]+」?/g) ?? [text];
