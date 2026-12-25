// 斷句：中文換行時不把一個詞拆成兩半，也不讓「的、了」這種字掉到下一行開頭。兩站共用。
// 先用瀏覽器內建的斷詞，再把圍棋的詞、量詞和虛字黏回去。
const splitter = globalThis.Intl?.Segmenter ? new Intl.Segmenter('zh-Hant', { granularity: 'word' }) : null;
const whole = /羊羊老師|棋盤[上裡外]|分開|秀策|弈秋|連在一起|[黑白]棋|小[黑白]|[大小老]石頭|反反覆覆|好東西|手牽手|[一兩三四五六七八九十幾\d]+口氣|最後一[口個]氣?|一[起隊樣直下]|長得一樣|怎麼[說樣用]|這[裡樣個一]|那[裡樣個一]|(?:[\d.]+|第 ?\d+)[ \u00a0]?[\u4e00-\u9fff]?/g;
const head = new Set([...'不很沒最第這那哪每一兩三四五六七八九十幾好太再就也都會要被把在是有可想還又先只更從跟和給讓等對向用下放看你我他它她誰', '也要', '也會', '就要', '還要', '「', '『', '（', '《']);
const tail = new Set([...'的了嗎呢吧啊喔得著過們裡上下堂顆口隊個盤條步手次句頁題眼邊時嘍，。？！、；：」』）》…・', '起來', '出來', '下來', '出去', '回來', '一點', '一次']);

export function phrases(text) {
  if (!splitter) return text.match(/[^，。？！、；：]+[，。？！、；：」』）》]*|./g) ?? [text];
  const tokens = [];
  let from = 0;
  const cut = (part) => { for (const { segment } of splitter.segment(part)) tokens.push(segment); };
  for (const found of text.matchAll(whole)) { cut(text.slice(from, found.index)); tokens.push(found[0]); from = found.index + found[0].length; }
  cut(text.slice(from));
  const out = [];
  let last = '';
  for (const token of tokens) {
    if (out.length && !token.trim()) { out[out.length - 1] += token; last = token; continue; }
    const closed = /[，。？！、；：」』）》\s]$/.test(last), stick = out.length && !(/\s$/.test(last)) && ((tail.has(token) && !(closed && /[\u4e00-\u9fff]/.test(token))) || (head.has(last) && out.at(-1).length < 5));
    if (stick) out[out.length - 1] += token; else out.push(token);
    last = token;
  }
  // 一個字不自己站一行：帶標點的跟前面，其他的跟後面。
  const alone = (part) => part.replace(/[，。？！、；：」』）》]/g, '').length === 1 && /[\u4e00-\u9fff]/.test(part);
  for (let k = out.length - 1; k >= 0; k--) {
    if (!alone(out[k])) continue;
    const ends = /[，。？！、；：」』）》]$/.test(out[k]), back = k > 0 && !/[，。？！、；：」』）》\s]$/.test(out[k - 1]);
    if (ends || k === out.length - 1) { if (back) out.splice(k - 1, 2, out[k - 1] + out[k]); } else out.splice(k, 2, out[k] + out[k + 1]);
  }
  return out;
}

const skip = 'script, style, textarea, option, svg, .goban-wrap, [contenteditable]';
const big = 'h1, h2, blockquote, .bubble p, .one p, .q, .rules-all li, .hub-lessons p, .toolbox span, .help li span';
function split(node) {
  const text = node.data, parent = node.parentElement;
  // 按鈕這類用 flex、grid 排的，插入換行點會被當成另一塊，不處理。
  if (!parent || !/[\u4e00-\u9fff]{2}/.test(text) || parent.closest(skip) || /flex|grid/.test(getComputedStyle(parent).display)) return;
  // 數字和量詞中間的空格不換行。
  const glued = text.replace(/(\d) (?=[\u4e00-\u9fff])|([\u4e00-\u9fff]) (?=\d)/g, '$1$2\u00a0');
  const write = (part, into) => phrases(part).forEach((word, k) => { if (k) into.append(document.createElement('wbr')); into.append(word); });
  const piece = document.createDocumentFragment(), clauses = parent.closest(big) ? glued.match(/[^，。？！；]+[，。？！；]*[」』）]*|[，。？！；」』）]+/g) ?? [glued] : [glued];
  // 大字先在標點換行；一句放不下，才在詞和詞中間換。
  if (clauses.length > 1) for (const clause of clauses) { const box = document.createElement('span'); box.className = 'clause'; write(clause, box); piece.append(box); } else write(glued, piece);
  node.replaceWith(piece);
}
// 畫面上新出現的字都會經過這裡，不用每個地方各自處理。
export function watchWords(root = document.body) {
  const seen = new WeakSet();
  const walk = (node) => {
    if (node.nodeType === 3) { if (!seen.has(node)) { split(node); } return; }
    if (node.nodeType !== 1 || node.matches(skip)) return;
    const list = [], texts = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) if (!seen.has(texts.currentNode)) list.push(texts.currentNode);
    list.forEach(split);
  };
  const observer = new MutationObserver((records) => { for (const { addedNodes } of records) addedNodes.forEach((node) => { if (node.isConnected) walk(node); }); mark(); });
  const mark = () => { for (const { addedNodes } of observer.takeRecords()) addedNodes.forEach((node) => { if (node.nodeType === 3) seen.add(node); else if (node.nodeType === 1) { const t = document.createTreeWalker(node, NodeFilter.SHOW_TEXT); while (t.nextNode()) seen.add(t.currentNode); } }); };
  walk(root); mark();
  observer.observe(root, { childList: true, subtree: true });
}
