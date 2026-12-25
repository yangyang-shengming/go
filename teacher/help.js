// 「怎麼用」：每個功能一格，按下去羊羊老師就帶著按一次。n 是現在這一堂。
import { icons } from '../pebble.js';
import { startTour } from './tour.js';

const point = '.board-host .point[data-i="40"], .board-host .point[data-i="24"]';
export const features = (n) => [
  { icon: 'house', name: '主頁', what: '八堂課和所有工具都在這裡。', steps: [
    { at: '#', find: '.hub .bubble .primary', say: '從這裡，接著準備上次那一堂。', ok: true },
    { at: '#', find: '.hub-lessons section', say: '八堂課都在這裡。想看哪一堂，就按哪一堂。', ok: true },
    { at: '#', find: '.toolbox', say: '隨時用得到的東西，放在這一排。', ok: true },
  ] },
  { icon: 'clock', name: '排今天的簡報', what: '選時間和人數，簡報自己排好。', steps: [
    { at: `#${n}`, find: '[data-set="minutes"][data-by="10"]', say: '上多久，按加或減。按一下加看看。' },
    { at: `#${n}`, find: '.strip', say: '這一條是今天的流程。越長的，時間越多。', ok: true },
    { at: `#${n}`, find: '[data-set="kids"][data-by="1"]', say: '幾個孩子，也在這裡改。按一下加。' },
    { at: `#${n}`, find: '.sum', say: '分組和棋盤也算好了。', ok: true },
    { at: `#${n}`, find: '.hero .go .primary', say: '排好了，按這裡就是今天的簡報。', ok: true },
  ] },
  { icon: 'screen', name: '上課頁', what: '投影給全班看，一頁一件事。', steps: [
    { at: `#${n}/live`, find: '.go-next', say: '往下走按這裡。按一下看看。' },
    { at: new RegExp(`^#${n}/live`), find: '.go-next', say: '鍵盤的左右鍵和簡報筆，也可以翻頁。', ok: true },
    { at: new RegExp(`^#${n}/live`), find: '.bar .strip', say: '想跳到哪一段，就按哪一段。', ok: true },
    { at: new RegExp(`^#${n}/live`), find: '.bar [data-help]', say: '忘記這一段怎麼帶，按這裡看。', ok: true },
    { at: new RegExp(`^#${n}/live`), find: '[data-full]', say: '按這裡，放大到整個螢幕。', ok: true },
    { at: new RegExp(`^#${n}/live`), find: '.bar .close', say: '下課了，按這裡離開。' },
  ] },
  { icon: 'paper', name: '備課稿', what: '怎麼說、孩子會怎麼反應。', steps: [
    { at: `#${n}/plan`, find: '.fold details:nth-child(2) summary', say: '按一段，就看得到怎麼帶。' },
    { at: `#${n}/plan`, find: `.parts a[href="#${n}/say"]`, say: '不知道怎麼開口，按「怎麼說」。' },
    { at: `#${n}/say`, find: `.parts a[href="#${n}/kids"]`, say: '孩子卡住了怎麼辦？按「孩子的反應」。' },
    { at: `#${n}/kids`, find: '.fold summary', say: '按一句，就看得到可以怎麼回答。' },
  ] },
  { icon: 'wave', name: '自我介紹和班規', what: '第一堂的開場，改成你自己的。', steps: [
    { at: '#1/hello', find: '[name="name"]', say: '這裡改成孩子叫你的名字。', ok: true },
    { at: '#1/hello', find: '[name="rules"]', say: '班規也可以改，一行一條。', ok: true },
    { at: '#1/hello', find: '.part .actions .primary', say: '改好了，按這裡看上課的樣子。', ok: true },
  ] },
  { icon: 'print', name: '帶課單', what: '印成一張 A4，拿在手上看。', steps: [
    { at: `#${n}/plan`, find: '[data-do="print"]', say: '按這裡就能印。時間和人數改了，內容也會跟著改。', ok: true },
  ] },
  { icon: 'board', name: '示範棋盤', what: '隨手擺棋，看氣、數棋子。', steps: [
    { at: '#board', find: point, say: '點一下線和線交叉的地方，放一顆棋子。' },
    { at: '#board', find: '[data-do="breath"]', say: '想看它有幾口氣，先按「看氣」。' },
    { at: '#board', find: point, say: '再點一下剛才那顆棋子。' },
    { at: '#board', find: '.brushes', say: '要一直放同一個顏色，在這裡選。', ok: true },
  ] },
  { icon: 'open', name: '擺題目、開棋譜', what: '孩子傳來的棋，也能打開看。', steps: [
    { at: '#board', find: '.task summary', say: '換棋盤、擺題目，都收在這裡。按開它。' },
    { at: '#board', find: '[data-load]', say: '選一題，棋盤就會擺好。', ok: true },
    { at: '#board', find: '.file', say: '孩子存下來的棋譜，從這裡打開。', ok: true },
  ] },
  { icon: 'child', name: '學生站', what: '孩子在家自己練習、自己記錄。', steps: [
    { at: '#', find: '.toolbox a[href="../"]', say: '這是孩子用的網站。紀錄留在他自己的裝置裡。', ok: true },
  ] },
];

// 第一次來走的那一圈。
export const firstTour = [
  { at: '#', find: '[data-lesson="1"]', say: '八堂課都在這裡。先按第 1 堂。' },
  { at: '#1', find: '.sets', say: '今天上多久、幾個孩子，在這裡改。簡報會自己排好。', ok: true },
  { at: '#1', find: '.hero .go .primary', say: '上課按這裡。畫面會放大，給全班看。' },
  { at: '#1/live', find: '.go-next', say: '往下走按這裡。一次只出現一句。' },
  { at: /^#1\/live/, find: '.bar .close', say: '上完了，按這裡回來。' },
  { at: '#1', find: '.hero .go .quiet', say: '想先準備，按「備課」。' },
  { at: '#1/plan', find: '.parts a[href="#1/say"]', say: '備課稿一次看一頁。按「怎麼說」。' },
  { at: '#1/say', find: '[data-nav="board"]', say: '想隨手擺棋，按「示範棋盤」。' },
  { at: '#board', find: point, say: '點一下線和線交叉的地方，放一顆棋子。' },
  { at: '#board', find: '.homeward', say: '按這個家，隨時回到主頁。' },
  { at: '#', find: '.masthead [data-help]', say: '忘記怎麼用，按這裡。每個功能都會再帶你按一次。', ok: true },
  { at: '#', find: '.toolbox a[href="#0"]', say: '最後按「學習地圖」，看八堂課會走到哪裡。' },
];

export function openHelp(n, now) {
  document.querySelector('.help')?.remove();
  const dialog = document.createElement('dialog'), list = features(n);
  dialog.className = 'help';
  dialog.setAttribute('aria-label', '怎麼用');
  dialog.innerHTML = `<div class="help-top"><h2>想知道哪一個怎麼用？</h2><button type="button" class="round" data-shut aria-label="關掉">${icons.close}</button></div>
    ${now ? `<div class="now-how"><h3>這一段：${now.title}，${now.minutes} 分鐘</h3><p>${now.how}</p></div>` : ''}
    <ul>${list.map(({ icon, name, what }, k) => `<li><button type="button" data-feature="${k}"><i>${icons[icon]}</i><span><b>${name}</b>${what}</span></button></li>`).join('')}</ul>
    <button type="button" class="quiet" data-all>從頭帶我走一圈</button>`;
  document.body.append(dialog);
  dialog.addEventListener('close', () => dialog.remove());
  dialog.onclick = ({ target }) => {
    const button = target.closest('button');
    if (target !== dialog && !button) return;
    dialog.close();
    if (button?.dataset.feature) startTour(list[button.dataset.feature].steps);
    if (button?.dataset.all !== undefined) startTour(firstTour);
  };
  dialog.showModal();
}
