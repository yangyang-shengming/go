// 發亮引導：一次亮一個地方，讓老師自己按，按了才到下一步。
// 一步是 { at, find, say, ok }。at 是在哪一頁，可以寫成規則；ok 代表只是看一下，按「知道了」就好。
import { host } from '../host.js';

const here = () => location.hash || '#';
const onPage = (step) => (step.at instanceof RegExp ? step.at.test(here()) : here() === step.at);
let end = () => {};
export const endTour = () => end();

export function startTour(steps) {
  end();
  const layer = document.createElement('div');
  layer.className = 'tour';
  layer.innerHTML = `<i class="ring" hidden></i><div class="tip" role="dialog" aria-label="導覽" hidden><div class="host">${host()}</div><div class="bubble"><p aria-live="polite"></p><div class="go"><span></span><button type="button" class="primary" data-ok>知道了</button><button type="button" class="quiet" data-stop>我自己看</button></div></div></div>`;
  document.body.append(layer);
  const ring = layer.querySelector('.ring'), tip = layer.querySelector('.tip'), text = layer.querySelector('p'), okay = layer.querySelector('[data-ok]'), stop = layer.querySelector('[data-stop]');
  let k = 0, target = null, wait = 0, tries = 0;

  function place() {
    if (!target?.isConnected) return;
    const box = target.getBoundingClientRect(), pad = 8, below = innerHeight - box.bottom > tip.offsetHeight + 40;
    const round = Math.min(Math.min(box.width, box.height) / 2 + pad, 40);
    Object.assign(ring.style, { left: `${box.left - pad}px`, top: `${box.top - pad}px`, width: `${box.width + pad * 2}px`, height: `${box.height + pad * 2}px`, borderRadius: `${round}px` });
    const width = tip.offsetWidth, x = Math.min(innerWidth - width - 16, Math.max(16, box.left + box.width / 2 - width / 2));
    Object.assign(tip.style, { left: `${x}px`, top: below ? `${Math.min(box.bottom + 26, innerHeight - tip.offsetHeight - 12)}px` : 'auto', bottom: below ? 'auto' : `${Math.max(12, Math.min(innerHeight - box.top + 26, innerHeight - tip.offsetHeight - 12))}px` });
  }
  // 換頁需要一點時間，等到要亮的東西出現再亮。手機上沒有的按鈕就跳過。
  function light() {
    clearTimeout(wait);
    const step = steps[k];
    const found = onPage(step) ? [...document.querySelectorAll(step.find)] : [];
    target = found.find((el) => el.getClientRects().length) ?? null;
    if (found.length && !target) return next();
    if (!target) { if (++tries > 40) end(); else wait = setTimeout(light, 50); return; }
    tries = 0;
    target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const last = k === steps.length - 1;
    text.textContent = step.say;
    okay.hidden = !step.ok;
    okay.textContent = last ? '好，我會了' : '知道了';
    stop.hidden = last && step.ok;
    layer.querySelector('.go span').textContent = `${k + 1}／${steps.length}`;
    ring.hidden = tip.hidden = false;
    place();
    (step.ok ? okay : target).focus({ preventScroll: true });
  }
  function next() {
    ring.hidden = tip.hidden = true;
    target = null;
    if (++k === steps.length) return end();
    wait = setTimeout(light, 80);
  }
  function onClick(event) {
    if (tip.contains(event.target)) return;
    const hit = target?.contains(event.target), look = target && steps[k].ok;
    if (!hit || look) { event.preventDefault(); event.stopPropagation(); }
    if (hit) return next();
    ring.classList.remove('nudge'); void ring.offsetWidth; ring.classList.add('nudge');
  }
  // 自己按上一頁離開，就不再跟著。
  const onHash = () => { if (target && !onPage(steps[k])) end(); };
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
  okay.onclick = next;
  stop.onclick = () => end();
  // 每次都從剛打開的樣子開始帶。
  if (here() !== steps[0].at) location.hash = steps[0].at; else dispatchEvent(new HashChangeEvent('hashchange'));
  light();
}
