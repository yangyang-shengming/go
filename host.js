// 羊羊老師：說一句話，等人回答。兩站的封面、選單和第零章都用這一份，圖是自己畫的。
import { soften } from './pebble.js';

const wool = [[70, 92, 21], [76, 66, 23], [97, 46, 24], [124, 38, 25], [150, 48, 23], [168, 68, 23], [172, 94, 20], [104, 66, 18], [128, 62, 18], [148, 72, 14]];
export function host({ wave = false } = {}) {
  return `<svg class="yang" viewBox="0 0 240 236" aria-hidden="true">
    <g fill="#fff">${wool.slice(0, 7).map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>
    <path d="M34 236 Q36 176 92 170 H150 Q206 176 208 236Z" fill="var(--ink)"/>
    <path d="M104 146 H138 V170 Q121 188 104 170Z" fill="#f3bf94"/>
    <g fill="#ffd8b4"><ellipse cx="68" cy="116" rx="17" ry="9" transform="rotate(20 68 116)"/><ellipse cx="174" cy="116" rx="17" ry="9" transform="rotate(-20 174 116)"/><ellipse cx="121" cy="112" rx="45" ry="48"/></g>
    <g fill="#fff">${wool.slice(7).map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>
    <g fill="#ff9468" opacity=".45"><circle cx="90" cy="130" r="8"/><circle cx="152" cy="130" r="8"/></g>
    <g class="eyes" fill="var(--ink)"><ellipse cx="104" cy="113" rx="5" ry="7.5"/><ellipse cx="138" cy="113" rx="5" ry="7.5"/></g>
    <path d="M105 131 Q121 148 137 131" fill="none" stroke="var(--ink)" stroke-width="4.5" stroke-linecap="round"/>
    <circle cx="82" cy="206" r="11" fill="#fff"/>
    ${wave ? '<g class="wave"><path d="M186 208 Q214 190 211 152" fill="none" stroke="var(--ink)" stroke-width="30" stroke-linecap="round"/><circle cx="211" cy="134" r="17" fill="#ffd8b4"/><path d="M197 130 L190 121" stroke="#ffd8b4" stroke-width="10" stroke-linecap="round"/></g>' : ''}</svg>`;
}

// page：{ say, reply, to, show, more, top }。show 畫上面那一塊，可以傳回收尾用的函式。沒有 show 就是大大的封面。
export function meet(main, { say, reply, to, show, more = '', top = '', again = '' }) {
  const person = host({ wave: !show });
  main.className = `meet${show ? '' : ' solo'}`;
  main.innerHTML = `<div class="world" aria-hidden="true"><i class="grid"></i></div><div class="meet-top">${top}</div><div class="meet-show"></div>
    <div class="meet-say">${again ? `<a class="host" href="${again}" aria-label="請羊羊老師再介紹一次">${person}</a>` : `<div class="host">${person}</div>`}
      <div class="bubble"><h1>${soften(say)}</h1>${reply ? `<div class="go"><a class="primary" href="${to}">${reply}</a>${more}</div>` : ''}</div></div>`;
  return show?.(main.querySelector('.meet-show'));
}
