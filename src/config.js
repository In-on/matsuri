// 通りのレイアウトと屋台の配置。屋台の追加・削除・移動はここの STALLS を編集するだけでよい。
// 座標: +Z が入口側（プレイヤーのスタート）、-Z が奥（メイン広場）。X=0 が通路の中心。

export const LAYOUT = {
  pathHalf: 4.0,          // 通路の半幅（m）。通路幅は 8m
  stallGap: 0.55,         // 通路の端から屋台の正面までのすき間
  stallWidth: 4.0,        // 屋台の間口（Blender モデルと一致）
  stallDepth: 2.6,        // 屋台の奥行き
  slotSpacing: 5.3,       // 屋台の並びの間隔
  firstSlotZ: -5.0,       // 最初の屋台の位置
  slotsPerSide: 5,
  entranceGateZ: 1.5,     // 入口の門
  startZ: 6.5,            // プレイヤーのスタート位置
  fenceX: 9.4,            // 屋台の裏の竹垣
};
LAYOUT.lastSlotZ = LAYOUT.firstSlotZ - (LAYOUT.slotsPerSide - 1) * LAYOUT.slotSpacing;
LAYOUT.plazaGateZ = LAYOUT.lastSlotZ - LAYOUT.slotSpacing / 2 - 3.2;
LAYOUT.plazaCenterZ = LAYOUT.plazaGateZ - 15;
LAYOUT.plazaRadius = 14.5;

// side: 'left' | 'right'、slot: 0 が入口側。offset で前後の微調整（m）。
// type は src/stalls/stallTypes.js のキー。minigame を省略すると type 名で登録されたミニゲームを起動する。
export const STALLS = [
  { id: 'shateki-1',     type: 'shateki',     side: 'left',  slot: 0 },
  { id: 'kakigori-1',    type: 'kakigori',    side: 'right', slot: 0 },
  { id: 'takoyaki-1',    type: 'takoyaki',    side: 'left',  slot: 1 },
  { id: 'kujibiki-1',    type: 'kujibiki',    side: 'right', slot: 1 },
  { id: 'yakisoba-1',    type: 'yakisoba',    side: 'left',  slot: 2 },
  { id: 'ringoame-1',    type: 'ringoame',    side: 'right', slot: 2 },
  { id: 'wataame-1',     type: 'wataame',     side: 'left',  slot: 3 },
  { id: 'kingyo-1',      type: 'kingyo',      side: 'right', slot: 3 },
  { id: 'omen-1',        type: 'omen',        side: 'left',  slot: 4 },
  { id: 'chocobanana-1', type: 'chocobanana', side: 'right', slot: 4 },
];

// 屋台と屋台のすき間に置く小物（入口側から順に、左右それぞれ）
export const GAP_PROPS = {
  left:  ['barrels', 'nobori', 'crates', 'bench', 'nobori', 'barrels'],
  right: ['nobori', 'crates', 'bucket', 'nobori', 'barrels', 'crates'],
};

export const NOBORI_TEXTS = [
  { text: '夏祭り', bg: '#c8261c', fg: '#fff8ec' },
  { text: 'かき氷', bg: '#f4f1ea', fg: '#1b4fa8' },
  { text: 'たこ焼', bg: '#f2c230', fg: '#2a160a' },
  { text: '縁日', bg: '#2b3c8c', fg: '#fff8ec' },
  { text: 'やきそば', bg: '#ffffff', fg: '#c8261c' },
  { text: '金魚すくい', bg: '#1f8fc0', fg: '#fff8ec' },
];
