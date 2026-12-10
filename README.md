# 外邦図デジタルアーカイブ 検索アプリ（Search by Map / Search by List）

Experience Builder（ExB）で作られた 2 つの検索アプリを、ArcGIS Maps SDK for JavaScript 5.2 と Calcite で作り直したもの。

| | ExB 版 | 新しい版 |
| --- | --- | --- |
| 地図から探す | [App_SearchByMap](https://experience.arcgis.com/experience/9c5c45b060ab429db6f601c30d64d895)（英語）／App_SearchByMapJP（日本語） | `map.html` |
| リストから探す | [App_SearchByList](https://experience.arcgis.com/experience/adbcb8e2491c44b78635c352d2c3c1b2)（英語）／App_SearchByListJP（日本語） | `list.html` |

データは ExB 版と同じ図郭レイヤー（`zukaku_th`、12,282 図郭、うち画像あり 10,512）。サムネイルは研究室の NAS、画像のリンク先は図郭レイヤーの `url` フィールド（高解像度ビューア）。

## 言語の切り替え

URL パラメータで指定する。ExB と同じ `locale` でも受け付ける。

```
map.html?lang=ja    map.html?lang=en
list.html?lang=ja   list.html?lang=en
```

指定がなければブラウザの言語（日本語なら日本語、それ以外は英語）。ヘッダーの「English／日本語」ボタンでも切り替えられる。**ExB 版は日英で別アプリ（計 4 つ）だったが、1 つにまとまる。** 地域名はレイヤーのドメイン（`world_region_name` / `world_region_name_en` など）から言語に合わせて表示する。

### Hub への埋め込み

Hub のページの埋め込み（iframe）の URL にパラメータを付ける。

- 日本語サイト（gaihozu-jp-tohokugeo）：`…/map.html?lang=ja`
- 英語サイト（gaihozu-tohokugeo）：`…/map.html?lang=en`

## 公開（GitHub Pages・レビュー用）

- 地図から探す：https://ej2400.github.io/GaihozuSearch/map.html?lang=ja
- リストから探す：https://ej2400.github.io/GaihozuSearch/list.html?lang=ja

`main` ブランチに push すると、GitHub Actions（`.github/workflows/pages.yml`）が `modern/` を公開する。

## ローカルでの確認

```powershell
python -m http.server 8768 --directory modern
```

## ExB 版からの変更点

### 共通

- **1 つのコードで日英対応**（上記）。ExB 版は日本語版・英語版を別々に保守する必要があった
- **レスポンシブ**：幅 768px 以下では、検索条件と結果のパネルを地図・一覧に重ねて表示し、ヘッダーのボタンで開閉（同時に開くのは 1 つ）。ヘッダーはアイコンだけにする
- **検索条件パネルを両ページで統一**：画像の有無、上位地域、地域、縮尺、年、図幅番号・図幅名
  - **地域は上位地域で絞り込まれる**（例：オーストラリアを選ぶと地域はオーストラリア・ニュージーランドだけ）。データに実在する組み合わせから作るので、空の選択肢が出ない
  - **年は範囲で指定**：ExB 版は測量年・製版年・出版年それぞれの値を 1 つずつ選ぶ方式（数十の選択肢）だった。年の種類を選んで、範囲をスライダーで指定する方式にした。「年が不明のものも含める」も選べる
  - 縮尺に「1:1,000,000 -」「不明」を追加（ExB の地図版は 5 区分のみで、これらの図郭を選べなかった）。地図ページは ExB と同じく区分 1〜5 を選んだ状態で開く（画像ありで 9,749 件。2 区分を加えると 10,512 件）
  - 「条件をクリア」ボタン
- 2 つのページを相互にリンク（言語は引き継ぐ）

### 地図から探す（map.html）

- 右側のリスト：表示範囲にある図郭を **サムネイル付き** で表示、件数も表示（ExB 版は図幅番号と Image ボタンのみ）
- リストにマウスを乗せると地図上の図郭を強調、クリックするとその図郭へ移動してポップアップを開く
- ポップアップ：サムネイル、「画像を表示」ボタン、メタデータ
- 検索ボックス：ID・図幅番号・図幅名と地名で検索
- リストは 50 件ずつ読み込み（「さらに表示」）

### リストから探す（list.html）

- カード表示：サムネイル、図幅番号、図幅名、地域、縮尺、年、ID、「画像を表示」ボタン。スマートフォンでは 2 列で、図幅番号・図幅名とボタンだけ
- 上部のキーワード検索（ID・図幅番号・図幅名の部分一致）、並び順（ID／測量年／出版年）、件数
- **CSV で保存**：絞り込んだ全件（最大 12,282 件）を、表示中の言語の見出しで CSV に保存。Excel で文字化けしないよう UTF-8（BOM 付き）。ExB 版の「アクション」→ エクスポートに相当
- 24 件ずつ読み込み（「さらに表示」）

## 構成

```
modern/
├─ index.html          map.html へ移動（パラメータは引き継ぐ）
├─ map.html            地図から探す
├─ list.html           リストから探す
├─ css/style.css
└─ js/
   ├─ config.js        レイヤー・サムネイル・画像ビューアの URL、件数などの設定
   ├─ i18n.js          日本語・英語の文言と言語の判定
   ├─ data.js          図郭レイヤーの問い合わせ、ドメイン、表示用の値への変換
   ├─ filters.js       検索条件パネル（SQL の組み立て）
   ├─ shell.js         ヘッダー・言語切り替え・パネルの開閉
   ├─ sheet-card.js    ポップアップとカードの部品
   ├─ csv.js           CSV の保存
   ├─ map-app.js       地図ページ
   └─ list-app.js      一覧ページ
```

## 確認したこと

- PC（1280×800）とスマートフォン（375×812）、日本語・英語で表示
- 地域の絞り込み（オーストラリア → 324 件、測量年 1940〜1945 → 247 件）、キーワード検索（「樺太」→ 9 件）、CSV 保存（9 件・見出し付き）
- リストから図郭を選ぶとポップアップが開くこと

Hub のページに埋め込んだ状態、Safari・Firefox・実機のスマートフォンは未確認。
