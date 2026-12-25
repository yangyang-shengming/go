// 每堂課的故事開場，引起動機用。故事是自己編的，主角是小黑。
// 每一句是 [要說的話, 畫面]。畫面的 stones 是 [行, 列, 顏色, 表情或字]，(0, 0) 在正中間。
const three = (mood, zoom = 3.3) => ({ zoom, stones: [[0, 0, 1, mood], [-1, 0, 2, 'sly'], [0, -1, 2, 'sly'], [0, 1, 2, 'sly']] });
const hole = (black, white) => ({ zoom: 3.6, stones: [[0, -1, 2, white], [-1, 0, 2, white], [1, 0, 2, white], [0, 1, 2, white], ...(black ? [[1, -1, 1, black]] : [])] });
const fort = (mood) => [-2, -1, 0, 1, 2].flatMap((x) => [-1, 0, 1].filter((y) => y || Math.abs(x) !== 1).map((y) => [x, y, 1, mood]));
const siege = [...[-3, -2, -1, 0, 1, 2, 3].flatMap((x) => [[x, -2], [x, 2]]), ...[-1, 0, 1].flatMap((y) => [[-3, y], [3, y]])].map(([x, y]) => [x, y, 2, 'sly']);
const rows = (black, white) => ({ zoom: 3.4, stones: [-1, 0, 1].flatMap((y) => [[-1, y, 1, black], [1, y, 2, white]]) });
const two = (black, white) => ({ zoom: 3.4, stones: [[-1, 0, 1, black], [1, 0, 2, white]] });

export const stories = {
  1: { title: '小黑第一次來', beats: [
    ['這是小黑。它今天第一次來到棋盤上。', { zoom: 1.75, stones: [[0, 0, 1, 'calm']] }],
    ['這裡好寬，它大口大口地呼吸。', { zoom: 3, stones: [[0, 0, 1, 'happy']] }],
    ['左邊來了一顆白棋，擋住了一邊。', { zoom: 3.3, stones: [[0, 0, 1, 'calm'], [-1, 0, 2, 'sly']] }],
    ['上面一顆，下面又一顆。小黑覺得好悶。', three('worry')],
    ['現在只剩右邊還空著。小黑會怎麼樣呢？', three('worry', 2.7)],
  ] },
  2: { title: '小黑交到朋友', beats: [
    ['上次，小黑差一點就沒有氣了。', three('worry')],
    ['今天，它的旁邊來了一個朋友。', { zoom: 3.3, stones: [[0, 0, 1, 'happy'], [0, 1, 1, 'happy']] }],
    ['再來一個。三顆連在一起，手牽手。', { zoom: 3.3, stones: [[0, 0, 1, 'happy'], [0, 1, 1, 'happy'], [0, -1, 1, 'happy']] }],
    ['白棋又來了。這次，它有好多地方要擋。', { zoom: 3.8, stones: [[0, 0, 1, 'calm'], [0, 1, 1, 'calm'], [0, -1, 1, 'calm'], [-1, 0, 2, 'think'], [-1, -1, 2, 'think'], [1, 1, 2, 'think']] }],
    ['手牽手，真的比較不容易被吃掉嗎？', { zoom: 3.3, stones: [[0, 0, 1, 'think'], [0, 1, 1, 'think'], [0, -1, 1, 'think']] }],
  ] },
  3: { title: '小黑有危險', beats: [
    ['小黑正在看風景，看得好開心。', { zoom: 2.2, stones: [[0, 0, 1, 'happy']] }],
    ['咦，什麼時候多了三顆白棋？', three('worry')],
    ['數一數，小黑只剩最後一口氣了。', three('worry', 2.6)],
    ['輪到黑棋下。要怎麼救小黑？', three('worry', 4.2)],
  ] },
  4: { title: '一個空空的洞', beats: [
    ['四顆白棋圍成一圈，中間空了一個洞。', hole('', 'calm')],
    ['小黑看到了，好想下在那裡。', hole('happy', 'calm')],
    ['白棋說：不行喔，下在這裡就沒有氣了。', hole('worry', 'sly')],
    ['真的每一次都不行嗎？', hole('think', 'calm')],
  ] },
  5: { title: '小黑抓不到', beats: [
    ['小黑想吃這顆白棋，先擋住左邊。', { zoom: 3.6, stones: [[0, 0, 2, 'calm'], [-1, 0, 1, 'sly']] }],
    ['再擋上面。白棋就往右邊長出去了。', { zoom: 3.8, stones: [[0, 0, 2, 'happy'], [-1, 0, 1, 'think'], [0, -1, 1, 'think'], [1, 0, 2, 'happy']] }],
    ['擋來擋去，白棋又跑掉了。', { zoom: 4.8, stones: [[0, 0, 2, 'happy'], [-1, 0, 1, 'worry'], [0, -1, 1, 'worry'], [1, 0, 2, 'happy'], [1, -1, 1, 'worry'], [2, 0, 2, 'happy']] }],
    ['小黑停下來想：我下這裡，它會去哪裡？', { zoom: 3.3, stones: [[-1, 1, 1, 'think'], [0, 0, 1, 1, 'ghost'], [1, -1, 2, 2, 'ghost']] }],
    ['先想好第二步，再下第一步。會不會就抓到了？', { zoom: 3.3, stones: [[-1, 1, 1, 'happy'], [0, 0, 1, 1, 'ghost'], [1, -1, 2, 2, 'ghost']] }],
  ] },
  6: { title: '吃不掉的城堡', beats: [
    ['白棋把黑棋這一隊，整個圍起來了。', { zoom: 7.6, stones: [...fort('calm'), ...siege] }],
    ['白棋心想：這次一定吃得掉。', { zoom: 7.6, stones: [...fort('worry'), ...siege] }],
    ['左邊的洞，下不進去。右邊的洞，也下不進去。', { zoom: 5.3, stones: fort('calm') }],
    ['圍得滿滿的，為什麼還是吃不掉？', { zoom: 5.3, stones: fort('happy') }],
  ] },
  7: { title: '兩個人都說贏了', beats: [
    ['小黑和小白下了好久，誰也吃不到誰。', rows('think', 'think')],
    ['棋盤快滿了。兩個人都說：我不下了。', rows('calm', 'calm')],
    ['小黑說：我贏了！小白說：是我贏了吧？', rows('happy', 'sly')],
    ['沒有人吃得比較多，那要怎麼算？', rows('think', 'think')],
  ] },
  8: { title: '輸掉的那一盤', beats: [
    ['這一盤下完了，小黑輸了一點點。', two('worry', 'happy')],
    ['它沒有急著收，把剛才的棋又擺了一次。', { zoom: 3.4, stones: [[-1, 0, 1, 1], [0, 1, 2, 2], [1, 0, 1, 3], [0, -1, 2, 4], [-1, -1, 1, 5]] }],
    ['小白說：你下這一手的時候，我好緊張。', two('think', 'worry')],
    ['輸掉的那盤棋裡，也藏著好東西。是什麼呢？', two('happy', 'happy')],
  ] },
};

// 第一堂固定會有的約定。老師可以在「開始上課」那一頁改。
export const promises = ['棋子輕輕放，不丟也不敲。', '手放開，就算下好了。', '別人在想的時候，安靜等他。', '下棋前說請多指教，下完說謝謝。'];
