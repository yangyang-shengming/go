// 發亮引導：一次亮一個地方，讓老師自己按，按了才到下一步。
import { host } from '../host.js';
import { soften } from '../pebble.js';

const steps = [
  { at: '#', find: '[data-lesson="1"]', say: '這八顆棋子，就是八堂課。先按第 1 堂。' },
  { at: '#1', find: '.go .primary', say: '上課按這裡。畫面會放大，給全班看。' },
  { at: '#1/live', find: '.go-next', say: '往下走按這裡。一次只出現一句。' },
  { at: '#1/live', find: '.bar .close', say: '上完了，按這裡回來。' },
  { at: '#1', find: '.go .quiet', say: '想先準備，按「備課」。' },
  { at: '#1/plan', find: '.parts a[href="#1/say"]', say: '備課稿有六頁，一次看一頁。按「怎麼說」。' },
  { at: '#1/say', find: '[data-nav="board"]', say: '想隨手擺棋，按「示範棋盤」。' },
  { at: '#board', find: '.board-host .point[data-i="40"], .board-host .point[data-i="24"]', say: '點一下線和線交叉的地方，放一顆棋子。' },
  { at: '#board', find: '.top .close', say: '放好了。按這裡回去。' },
  { at: '#1/say', find: '.brand', say: '按這兩顆小棋子，隨時回到最前面。' },
  { at: '#', find: '[data-lesson="0"]', say: '最後按 0。我們去看看，八堂課會走到哪裡。' },
];
const here = () => location.hash || '#';
let end = () => {};
export const endTour = () => end();

export function startTour() {
  end();
  const layer = document.createElement('div');
  layer.className = 'tour';
  layer.innerHTML = `<i class="ring" hidden></i><div class="tip" role="dialog" aria-label="導覽" hidden><div class="host">${host()}</div><div class="bubble"><p aria-live="polite"></p><div class="go"><span></span><button type="button" class="quiet">我自己看</button></div></div></div>`;
  document.body.append(layer);
  const ring = layer.querySelector('.ring'), tip = layer.querySelector('.tip'), text = layer.querySelector('p');
  let k = 0, target = null, wait = 0, tries = 0;

  function place() {
    if (!target?.isConnected) return;
    const box = target.getBoundingClientRect(), pad = 8, below = innerHeight - box.bottom > tip.offsetHeight + 40;
    const round = Math.min(box.width, box.height) / 2 + pad;
    Object.assign(ring.style, { left: `${box.left - pad}px`, top: `${box.top - pad}px`, width: `${box.width + pad * 2}px`, height: `${box.height + pad * 2}px`, borderRadius: `${round}px` });
    const width = tip.offsetWidth, x = Math.min(innerWidth - width - 16, Math.max(16, box.left + box.width / 2 - width / 2));
    Object.assign(tip.style, { left: `${x}px`, top: below ? `${Math.min(box.bottom + 26, innerHeight - tip.offsetHeight - 12)}px` : 'auto', bottom: below ? 'auto' : `${Math.min(innerHeight - box.top + 26, innerHeight - tip.offsetHeight - 12)}px` });
  }
  // 換頁需要一點時間，等到要亮的東西出現再亮。
  function light() {
    clearTimeout(wait);
    const step = steps[k];
    target = here() === step.at ? document.querySelector(step.find) : null;
    if (!target) { if (++tries > 40) end(); else wait = setTimeout(light, 50); return; }
    tries = 0;
    target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    text.innerHTML = soften(step.say);
    layer.querySelector('span').textContent = `${k + 1}／${steps.length}`;
    ring.hidden = tip.hidden = false;
    place();
    target.focus({ preventScroll: true });
  }
  function onClick(event) {
    if (tip.contains(event.target)) return;
    if (!target?.contains(event.target)) { event.preventDefault(); event.stopPropagation(); ring.classList.remove('nudge'); void ring.offsetWidth; ring.classList.add('nudge'); return; }
    ring.hidden = tip.hidden = true;
    target = null;
    if (++k === steps.length) return end();
    wait = setTimeout(light, 80);
  }
  // 自己按上一頁離開，就不再跟著。
  const onHash = () => { if (target && here() !== steps[k].at) end(); };
  const onKey = (event) => { if (event.key === 'Escape') end(); else if (/^(Arrow|Page)/.test(event.key)) { event.preventDefault(); event.stopPropagation(); } };
  addEventListener('click', onClick, true);
  addEventListener('keydown', onKey, true);
  addEventListener('hashchange', onHash);
  addEventListener('resize', place);
  addEventListener('scroll', place, true);
  end = () => {
    clearTimeout(wait);
    removeEventListener('click', onClick, true); removeEventListener('keydown', onKey, true); removeEventListener('hashchange', onHash); removeEventListener('resize', place); removeEventListener('scroll', place, true);
    layer.remove();
    end = () => {};
  };
  tip.querySelector('button').onclick = () => end();
  if (here() !== steps[0].at) location.hash = '';
  light();
}
