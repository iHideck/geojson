# 変更履歴

版ごとの変更を書きます。形式は [Keep a Changelog](https://keepachangelog.com/ja/1.1.0/) に、版の付け方は [Semantic Versioning](https://semver.org/lang/ja/) に従います。

## [Unreleased]

### 修正

- ビューアの検索欄で、日本語の変換を確定する Enter で先頭の候補を選ばない。変換中の矢印と Escape も、候補の選択や詳細カードに効かない

## [0.3.0] - 2026-11-08

### 追加

- アメリカの州境 `us/states`（50m・110m）。Natural Earth 10m の州・省から作る、50 の州とワシントン D.C.。ビューアでは、凡例の最後に足し、最初は隠しておく
- 中国の省境 `china/provinces`（50m・110m）。Natural Earth 10m の州・省から作る、22 の省・5 つの自治区・4 つの直轄市。国境のレイヤーとそろえ、台湾・香港・マカオと西沙諸島は含めない。ビューアでは、凡例の最後に足し、最初は隠しておく

### 修正

- ビューアの「データ」と「ライセンス」の画面で、海域をまだ配っていないという古い注記を、配っていない日本の直線基線だけの注記に直した

## [0.2.2] - 2026-11-07

### 修正

- ビューアで、凡例の「国境」を消しても、陸の塗りを消さない。国境のオンとオフ・不透明度は、国境の線と国名にだけ効く
- ビューアで、海岸の縁取りが陸の国境をなぞらないようにした。日本は、ズーム 3 から先も都道府県の形で海岸を縁取る

## [0.2.1] - 2026-11-07

### 修正

- ビューアで、都道府県のタイルがあるズーム（3 から）では、日本の陸を都道府県の形で塗る。国境（50m）の形のままでは、拡大したときに海岸や都道府県境と合わなかった

## [0.2.0] - 2026-11-07

### 追加

- 海域の排他的経済水域 `world/eez`・領海 `world/territorial-seas`・接続水域 `world/contiguous-zones`・公海 `world/high-seas`（50m・110m）。VLIZ の許可を得て、Marine Regions の WFS から取得して簡略化する。PMTiles の `borders` は、隣の区域との境界と外側の限界の線で、海岸に沿う部分を含まない。ビューアでは、排他的経済水域を最初から見せ、海域の名前は英語で出す

### 変更

- 日本の直線基線 `world/baselines` は、施行令の基点の測地系を確かめるまで、既定は無効のままにする

## [0.1.0] - 2026-11-07

### 追加

- データ元の利用条件の確認結果（`docs/license-review.md`）と、VLIZ への確認メールの下書き（`docs/vliz-permission-request.md`）
- コードのライセンス（`LICENSE`、MIT）とデータのライセンス（`DATA_LICENSE.md`）
- データを作る道具の Docker イメージと、`make` のコマンド
- 元データの台帳（`sources/`）とレイヤーの登録表（`layers.yml`）、取得と SHA256 の照合（`make fetch`）
- 世界の国境 `world/countries`（50m・110m）。Natural Earth の日本の視点版から作り、北方領土・竹島・尖閣諸島などの島を残す
- `metadata.json` の JSON Schema、サイズの報告（`docs/size-report.md`）、係争地の扱い（`docs/disputed-areas.md`）
- 都道府県境 `japan/prefectures` と市区町村境 `japan/municipalities`（medium・low）。国土数値情報から作り、全国地方公共団体コード（検査数字付き）と英語名を付ける
- 主な島 `japan/islands`。国土地理院の面積調の 1km² 以上の島と竹島・沖ノ鳥島を、Wikidata の座標で点にする
- 海域（EEZ・領海・接続水域・公海・基線）の処理。既定は無効で、`GEOJSON_ENABLE_MARITIME=1` のときだけ作る。日本の直線基線は領海法施行令の別表第一から作る
- 配布形式。リリースには GeoPackage（QGIS のスタイル入り）・QGIS プロジェクト・Shapefile（UTF-8）・FlatGeobuf・GeoParquet・PMTiles・属性の CSV・QML と SLD のスタイル・`SHA256SUMS` を、GitHub Pages には PMTiles・FlatGeobuf・GeoJSON・`metadata.json`・STAC のカタログを置く
- ビューアが読む目録（`latest/catalog.json`）と検索の索引（`latest/search.json`）。PMTiles の地物に、索引の行と同じ番号を付ける
- ビューア Midnight Chart の地図。MapLibre GL JS と PMTiles で、GitHub Pages の上だけで動く。ズームに応じて解像度を切り替え、手動でも選べる
- リリースと GitHub Pages のデプロイのワークフロー。v で始まるタグで GitHub Release を作って GitHub Pages に出し、公開した後に Range 要求と CORS を確かめる。リリース前の確認の手順（`docs/release-checklist.md`）
- npm パッケージ `japan-world-boundaries` の構成（軽い GeoJSON・TopoJSON・`metadata.json`）。`make build` が `dist/npm` に組む。まだ公開しない
- ビューアの演出と画面。地球全体から日本へ移る演出、凡例（表示・不透明度・解像度）、位置・ズーム・縮尺の読み取り、経緯度の目盛り、コンパス、地物の詳細、検索、URL への保持、データ・使い方・ライセンスの画面、日本語と英語、スマートフォンのボトムシート、WebGL が無いときの静止画、OGP
