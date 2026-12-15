# matsuri — お祭り入口通り（3D・一人称）

提灯の灯る夜の石畳の通りを一人称で歩き、左右に並ぶ10軒の屋台でミニゲームを遊んで景品を集める 3D ゲームです。
モデルとテクスチャは Blender の Python スクリプトで生成し、Three.js で描画します。PC とスマホの両方で遊べます。スマホを縦に持っていても、自動で横画面になります。

## 遊び方

| 操作 | PC | スマホ（横向き） |
|---|---|---|
| 歩く | WASD / 矢印キー（Shift で走る） | 画面左側をなぞる（大きく倒すと走る） |
| 見回す | マウス（クリックで視点固定、Esc で解除） | 画面右側をなぞる |
| 屋台で遊ぶ | E | 右下の「遊ぶ」 |
| 景品袋を見る | B | 右上の「🎁 景品」 |
| 音のオン・オフ | M / 右上の ♪ | 右上の ♪ |

## 屋台のミニゲーム

| 屋台 | 遊び方 | 特賞 |
|---|---|---|
| 射的 | ゆれる照準でコルクを撃ち、景品を棚から落とす。落とした景品がもらえる | ゲーム機 |
| 輪投げ | 引っぱって投げる。風に注意。輪が入った棒の景品がもらえる | パンダのぬいぐるみ |
| ヨーヨー釣り | こよりが切れる前に、輪ゴムの出ているヨーヨーを釣る | 金のヨーヨー |
| くじ引き | 札を選んで引っぱる。3回、はずれなし | ゲーム機 |
| 型抜き | 線からはみ出さないようにくりぬく。全4枚 | 型抜き名人の賞状 |
| 缶倒し | ボールを投げて缶を台から落とす。3ラウンド | ラジコンヘリ |
| 祭り太鼓 | 流れてくる音符に合わせて左右の太鼓をたたく | 本物のばち |
| 金魚すくい | ポイが破れる前に金魚をすくう | 黄金の金魚 |
| スマートボール | ばねで玉を打ち、穴に入れる。ラッキー穴で玉が増える | ビー玉の宝箱 |
| 風船割り | 息を止めてねらい、ダーツで風船を割る | うさぎの大きなぬいぐるみ |

もらった景品は景品袋に入り、ブラウザに保存されます（`localStorage` の `matsuri-prizes-v1`）。

## ローカルで動かす

ES モジュールと GLB を読み込むので、ファイルを直接開かずに HTTP サーバー経由で開きます。

```
python tools/serve.py 8792
```

ブラウザで http://localhost:8792 を開きます（キャッシュしないので、編集がすぐ反映されます）。

## フォルダ構成

```
index.html                 画面・HUD・タッチ操作の UI
src/
  main.js                  レンダラー、照明、ポストエフェクト、ゲームループ
  config.js                通りのレイアウトと屋台の配置（ここを編集して屋台を追加・削除・移動）
  assets.js                GLB とテクスチャの読み込み、メッシュ結合
  textures.js              看板・布の縞・提灯・お面などを Canvas で描くテクスチャ
  stalls/
    stallTypes.js          屋台の種類ごとの色・看板・値札
    Stall.js               1軒の屋台（骨組み＋商品＋照明＋動く小物）
    StallManager.js        屋台の追加・削除・移動
  world/
    street.js              石畳・提灯柱・門・小物・竹垣・木・広場（仮）
    lanterns.js            提灯のインスタンス描画と紐
    sky.js                 夜空・星・月
    steam.js               鉄板の湯気
  player/
    FirstPersonController.js  一人称の移動と当たり判定
    touch.js               スマホのタッチ操作
  viewport.js              縦持ちのスマホで画面を90度回して横画面にする
  games/
    engine.js              ミニゲームの共通部分（説明→カウント→プレイ→結果、エフェクト）
    sfx.js                 ミニゲームの効果音（やわらかい音だけ）
    prizes.js              景品袋
    index.js               屋台の種類 → ミニゲームの対応表
    shateki.js など         各ミニゲーム（10本）
  systems/
    interaction.js         近くの屋台を検出して案内を表示
    hud.js                 画面上の表示
    audio.js               足音・環境音・祭囃子 BGM（Web Audio でその場で合成）
    colliders.js           当たり判定
tools/
  build_assets.py          Blender でモデル＋PBR テクスチャを生成して GLB を書き出す
  bl_lib.py / bl_batch.py  Blender 用ヘルパー
  glb_to_json.py           GLB を埋め込み glTF(JSON) に変換（.glb を配信できない環境向け）
  serve.py                 開発用サーバー（キャッシュなし）
assets/
  models/festival.glb      生成済みモデル（festival.gltf.json は同じ内容の JSON 版）
  textures/*.jpg           生成済みテクスチャ
```

## モデルを作り直す

```
blender -b --factory-startup -P tools/build_assets.py -- .
python tools/glb_to_json.py assets/models/festival.glb assets/models/festival.gltf.json
```

## 屋台を追加・移動する

`src/config.js` の `STALLS` に1行足します。

```js
{ id: 'shateki-2', type: 'shateki', side: 'left', slot: 5 },
```

新しい種類を増やすときは、Blender 側に `Goods_<type>` を作り、`src/stalls/stallTypes.js` に見た目の設定を足し、
`src/games/` にミニゲームを1つ作って `src/games/index.js` に登録します。

実行中はブラウザのコンソールからも操作できます：`festival.stalls.move('wanage-1', { side: 'left', slot: 2 })`

## ミニゲームを作る

```js
export default {
  id: 'mygame', title: 'ミニゲーム名', duration: 60,   // duration を省くと時間制限なし
  how: ['遊び方の説明'], controls: { touch: '…', mouse: '…' },
  ranks: [{ min: 100, rank: '特賞', name: '景品', icon: '🎁' }, { min: 0, rank: '参加賞', name: 'ラムネ', icon: '🍭' }],
  create(g) { return { update(dt, playing) {}, draw(ctx) {}, down(p) {}, move(p) {}, up(p) {} }; },
};
```

`g.add(点, x, y)` で得点、`g.win.push({ name, icon, rank })` で景品、`g.finish()` で終了。`g.fx` で紙吹雪・花火などのエフェクトが使えます。

## イベント

- `festival:stall` … 屋台を調べたとき（`detail: { id, type }`）
## メイン広場（準備中）

奥の「祭り広場」の門の前は、鎖と「準備中」の看板で通行止めにしています（`street.js` の `barrier()`、位置は `config.js` の `barrierZ`）。
広場を作ったら、`barrier()` の呼び出しと `main.js` の `bounds` の制限を外し、広場シーンへ切り替えます。

## 軽さのための工夫

- ライトは通路の灯り5つと門の灯り2つだけ（屋台ごとの電球は発光で表現）
- 通りの提灯（約260個）は軽い形でインスタンス描画
- スマホ：解像度1倍・影なし・光のにじみは1/4解像度
- PC：影は2m動くごとにだけ描き直し、MSAA でふちを整える
