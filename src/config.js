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
LAYOUT.barrierZ = LAYOUT.plazaGateZ + 1.0;   // 広場の入口の通行止め（広場は準備中）

// side: 'left' | 'right'、slot: 0 が入口側。offset で前後の微調整（m）。
// type は src/stalls/stallTypes.js のキー。minigame を省略すると type 名で登録されたミニゲームを起動する。
export const STALLS = [
  { id: 'shateki-1',   type: 'shateki',   side: 'left',  slot: 0 },
  { id: 'wanage-1',    type: 'wanage',    side: 'right', slot: 0 },
  { id: 'yoyo-1',      type: 'yoyo',      side: 'left',  slot: 1 },
  { id: 'kujibiki-1',  type: 'kujibiki',  side: 'right', slot: 1 },
  { id: 'katanuki-1',  type: 'katanuki',  side: 'left',  slot: 2 },
  { id: 'kantaoshi-1', type: 'kantaoshi', side: 'right', slot: 2 },
  { id: 'taiko-1',     type: 'taiko',     side: 'left',  slot: 3 },
  { id: 'kingyo-1',    type: 'kingyo',    side: 'right', slot: 3 },
  { id: 'smartball-1', type: 'smartball', side: 'left',  slot: 4 },
  { id: 'fusen-1',     type: 'fusen',     side: 'right', slot: 4 },
];

// 屋台と屋台のすき間に置く小物（入口側から順に、左右それぞれ）
export const GAP_PROPS = {
  left:  ['barrels', 'nobori', 'crates', 'bench', 'nobori', 'barrels'],
  right: ['nobori', 'crates', 'bucket', 'nobori', 'barrels', 'crates'],
};

export const NOBORI_TEXTS = [
  { text: '夏祭り', bg: '#c8261c', fg: '#fff8ec' },
  { text: '射的', bg: '#f4f1ea', fg: '#1b4fa8' },
  { text: '輪投げ', bg: '#f2c230', fg: '#2a160a' },
  { text: '縁日', bg: '#2b3c8c', fg: '#fff8ec' },
  { text: '景品', bg: '#ffffff', fg: '#c8261c' },
  { text: '金魚すくい', bg: '#1f8fc0', fg: '#fff8ec' },
];
