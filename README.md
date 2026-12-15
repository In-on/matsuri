# matsuri — お祭り入口通り（3D・一人称）

提灯の灯る夜の石畳の通りを一人称で歩き、左右に並ぶ屋台をのぞいて、奥のメイン広場へ向かう 3D ゲームのステージです。
モデルとテクスチャは Blender の Python スクリプトで生成し、Three.js で描画します。PC とスマホ（横画面・タッチ操作）の両方で遊べます。

## 遊び方

| 操作 | PC | スマホ（横向き） |
|---|---|---|
| 歩く | WASD / 矢印キー（Shift で走る） | 画面左側をなぞる（大きく倒すと走る） |
| 見回す | マウス（クリックで視点固定、Esc で解除） | 画面右側をなぞる |
| 屋台を調べる | E | 右下の「調べる」 |
| 音のオン・オフ | M / 右上の ♪ | 右上の ♪ |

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
  systems/
    interaction.js         近くの屋台を検出して案内を表示
    minigames.js           ミニゲームの登録と起動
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
{ id: 'kakigori-2', type: 'kakigori', side: 'left', slot: 5 },
```

新しい種類を増やすときは、Blender 側に `Goods_<type>` を作り、`src/stalls/stallTypes.js` に見た目の設定を足します。

実行中はブラウザのコンソールからも操作できます：`festival.stalls.move('kakigori-1', { side: 'left', slot: 2 })`

## ミニゲームを差し込む

```js
minigames.register('kingyo', {
  start({ stall, body, close }) {
    // body（ダイアログの本文）に UI を作る。後片付けの関数を返してもよい
  },
});
```

登録していない屋台では「準備中」と表示されます。動作見本として、くじ引きだけ登録してあります。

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
