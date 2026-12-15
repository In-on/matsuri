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
  wanage: {
    label: '輪投げ', sign: { bg: '#2a8a3a', fg: '#ffffff', stroke: '#0a2a10', icon: 'star', sub: '入った景品をプレゼント' },
    roof: ['#2a8a3a', WHITE], back: { plain: '#1e2a1a' }, side: ['#2a8a3a', WHITE], counter: ['#2a8a3a', WHITE],
    hideShelves: true, price: ['輪8本 300円'], light: 0xfff0d0,
    game: '輪を投げて、景品の棒に入れる。',
  },
  yoyo: {
    label: 'ヨーヨー釣り', sign: { bg: '#e0508a', fg: '#ffffff', stroke: '#5a0a2a', sub: 'こより1本' },
    roof: ['#e0508a', WHITE], back: { plain: '#f3e0ea' }, side: ['#8fc7f0', WHITE], counter: ['#e0508a', WHITE],
    hideCounter: true, hideShelves: true, price: ['1回 300円'], light: 0xfff4e6,
    game: 'こよりが切れる前にヨーヨーを釣る。',
  },
  katanuki: {
    label: '型抜き', sign: { bg: '#f4e6d0', fg: '#b81a14', stroke: '#3a1a08', sub: '成功で賞品' },
    roof: [RED, WHITE], back: { plain: '#3a2a20' }, side: [RED, WHITE], counter: [RED, WHITE],
    price: ['1枚 200円', 'ぬけたら賞品'], light: 0xffd8a8,
    game: '針で型をくりぬく。',
  },
  kantaoshi: {
    label: '缶倒し', sign: { bg: '#1b4fa0', fg: '#ffe14d', stroke: '#0a1a40', sub: '全部落とせば大当たり' },
    roof: [BLUE, '#f0bd22'], back: { plain: '#2a2420' }, side: [BLUE, WHITE], counter: [BLUE, '#f0bd22'],
    price: ['3球 300円'], light: 0xffe0b0,
    game: 'ボールを投げて缶を台から落とす。',
  },
  taiko: {
    label: '祭り太鼓', sign: { bg: '#1c1a18', fg: '#ffcf3a', stroke: '#000000', sub: 'リズムでたたけ' },
    roof: ['#d9631a', WHITE], back: { plain: '#2a2018' }, side: ['#d9631a', WHITE], counter: ['#d9631a', WHITE],
    price: ['1曲 300円'], light: 0xffa860,
    game: '流れてくる音符に合わせて太鼓をたたく。',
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
  smartball: {
    label: 'スマートボール', sign: { bg: '#4f2585', fg: '#ffffff', stroke: '#1a0a30', sub: '昭和なつかし' },
    roof: ['#4f2585', WHITE], back: { plain: '#2a2218' }, side: ['#4f2585', WHITE], counter: ['#4f2585', WHITE],
    price: ['玉15個 300円'], light: 0xfff0d8,
    game: 'ばねで玉を打ち、穴に入れる。',
  },
  fusen: {
    label: '風船割り', sign: { bg: '#f589b6', fg: '#ffffff', stroke: '#8a1d4a', sub: 'ダーツ10本' },
    roof: ['#f589b6', WHITE], back: { plain: '#3a2030' }, side: ['#8fc7f0', WHITE], counter: ['#f589b6', WHITE],
    hideShelves: true, price: ['10本 300円'], light: 0xfff0e0,
    game: 'ダーツで風船を割る。',
  },
};
