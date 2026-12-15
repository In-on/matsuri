// 屋台の種類ごとの見た目（布の色・看板・値札）と設定。
// モデル本体は Blender 側の Goods_<type>。新しい種類を足すときは、Blender に Goods_<type> を作り、ここに1項目足す。

const RED = '#b81a14', WHITE = '#efe9dc', BLUE = '#1b4fa0';

export const STALL_TYPES = {
  shateki: {
    label: '射的', sign: { bg: '#c21d16', fg: '#ffffff', icon: 'target', sub: '景品たくさん' },
    roof: [RED, WHITE], back: { plain: '#4a0a0a' }, side: [RED, WHITE], counter: [RED, WHITE],
    hideShelves: true, flag: 'target', price: ['5発 300円', 'コルク銃'], light: 0xffb27a,
    game: 'コルク銃でひな壇の景品を撃ち落とす。',
  },
  kakigori: {
    label: 'かき氷', sign: { bg: '#1d5fb4', fg: '#ffffff', icon: 'snow', sub: 'シロップかけ放題' },
    roof: [BLUE, WHITE], back: { plain: '#d9e4f0' }, side: [BLUE, WHITE], counter: [BLUE, WHITE],
    flag: 'koori', price: ['1杯 400円', 'いちご・ブルーハワイ'], light: 0xfff0d8,
    game: '氷を削ってシロップをかける。',
  },
  takoyaki: {
    label: 'たこ焼き', sign: { bg: '#f0bd22', fg: '#c21d16', stroke: '#3a1a08', sub: '大粒・関西風' },
    roof: [RED, WHITE], back: { plain: '#3a2a20' }, side: [RED, WHITE], counter: [RED, WHITE],
    price: ['8個 500円'], light: 0xffa860,
    game: 'ピックで生地を返してまん丸に焼く。',
  },
  yakisoba: {
    label: 'やきそば', sign: { bg: '#1c1a18', fg: '#ffcf3a', stroke: '#000000', sub: 'ソース味' },
    roof: ['#d9631a', WHITE], back: { plain: '#2a2420' }, side: ['#d9631a', WHITE], counter: ['#d9631a', WHITE],
    price: ['1パック 500円'], light: 0xffa860,
    game: '鉄板で麺と野菜を炒める。',
  },
  ringoame: {
    label: 'りんご飴', sign: { bg: '#fbf4e8', fg: '#c40d1e', icon: 'apple', sub: '国産りんご' },
    roof: [RED, WHITE], back: { plain: '#f3e7e0' }, side: [RED, WHITE], counter: [RED, WHITE],
    price: ['りんご飴 500円', 'いちご飴 400円'], light: 0xffd2b0,
    game: '好きな飴を選ぶ。',
  },
  wataame: {
    label: 'わたあめ', sign: { bg: '#f589b6', fg: '#ffffff', stroke: '#8a1d4a', sub: 'ふわふわ' },
    roof: ['#f589b6', WHITE], back: { plain: '#f7e6ef' }, side: ['#8fc7f0', WHITE], counter: ['#f589b6', WHITE],
    hideShelves: true, price: ['1袋 600円'], light: 0xfff0e0,
    game: '割りばしに綿を巻き取る。',
  },
  kingyo: {
    label: '金魚すくい', sign: { bg: '#1b86b8', fg: '#ffffff', icon: 'fish', sub: 'ポイ1枚' },
    roof: [BLUE, WHITE], back: { plain: '#cfe2ec' }, side: [BLUE, WHITE], counter: [BLUE, WHITE],
    hideCounter: true, price: ['1回 300円'], light: 0xfff4e6,
    game: 'ポイが破れる前に金魚をすくう。',
  },
  kujibiki: {
    label: 'くじ引き', sign: { bg: '#f0bd22', fg: '#1a0d06', stroke: '#1a0d06', sub: '大当たりあり' },
    roof: [RED, '#f0bd22'], back: { plain: '#2a1e3a' }, side: [RED, '#f0bd22'], counter: [RED, '#f0bd22'],
    price: ['1回 500円', 'はずれなし'], light: 0xffe0b0,
    game: '紐を1本選んで引く。',
  },
  chocobanana: {
    label: 'チョコバナナ', sign: { bg: '#4a2414', fg: '#ffe27a', stroke: '#1a0a04', sub: 'じゃんけんでもう1本' },
    roof: ['#f0bd22', '#5a3220'], back: { plain: '#f3e6cf' }, side: ['#f0bd22', WHITE], counter: ['#f0bd22', '#5a3220'],
    price: ['1本 300円'], light: 0xffd8a8,
    game: 'じゃんけんで勝てばもう1本。',
  },
  omen: {
    label: 'お面', sign: { bg: '#4f2585', fg: '#ffffff', sub: '縁日の定番' },
    roof: ['#4f2585', WHITE], back: { plain: '#2a2218' }, side: ['#4f2585', WHITE], counter: ['#4f2585', WHITE],
    hideShelves: true, price: ['1つ 800円'], light: 0xfff0d8,
    game: '好きなお面を選ぶ。',
  },
};
