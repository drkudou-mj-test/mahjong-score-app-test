# MJ STATS 設定リファレンス

テスト版の `index.html` を静的に確認した結果。ブラウザでの実行結果は未確認。

## 設定画面の項目

「既定値」は設定画面のHTMLの `value` と `defaultState` の初期値。表の全項目で両者は一致する。「空欄で保存」は `saveSettings()` が空文字列を受け取った場合に `state` に入れる値。数値欄はすべて `type="number"`、`inputmode="numeric"` で、保存時に `Number()` で変換する。[設定フォーム](../index.html#L5094)・[初期値](../index.html#L5218)・[保存時の変換](../index.html#L6554)

| 項目名 | 入力欄のID | 入力形式 | 既定値 | 空欄で保存 | `state` 内の保存先 |
| --- | --- | --- | ---: | ---: | --- |
| スコア単価 | `scoreRateInput` | 数値 | 30 | 0 | `state.scoreRate` |
| チップ単価 | `chipRateInput` | 数値 | 100 | 0 | `state.chipRate` |
| 場代 | `tableFeeInput` | 数値 | 0 | 0 | `state.tableFee` |
| 開始持ち点 | `startPointInput` | 数値 | 25000 | 25000 | `state.startPoint` |
| 返し点 | `returnPointInput` | 数値 | 30000 | 30000 | `state.returnPoint` |
| ウマ 1位 | `uma1Input` | 数値 | 20 | 0 | `state.uma[0]` |
| ウマ 2位 | `uma2Input` | 数値 | 10 | 0 | `state.uma[1]` |
| ウマ 3位 | `uma3Input` | 数値 | -10 | 0 | `state.uma[2]` |
| ウマ 4位 | `uma4Input` | 数値 | -20 | 0 | `state.uma[3]` |
| アプリ名（非表示） | `appNameInput` | テキスト（`type` 属性省略） | ざわ…卓スコア管理 | ざわ…卓スコア管理 | `state.appName` |

`state.uma` は1位から4位の順に並ぶ配列。アプリ名はv58のCSSとスクリプトでラベルごと非表示になり、保存処理では欄の値の前後の空白を取り除く。同じく非表示の「共有プレビュー」`sharePreview` は `readonly` のテキストエリアで、初期内容は空。描画時に `shareText()` の結果が入り、専用の保存先はない。`importFile` はJSON復元用のファイル入力。設定フォームには焼き鳥・連勝・役満単価の設定欄はない。[フォーム](../index.html#L5129)・[描画](../index.html#L6423)・[非表示処理](../index.html#L9794)・[v58の描画ラッパー](../index.html#L10100)

## 保存と起動時の読み込み

1. 設定画面の「保存」（`saveSettingsBtn`）と、設定ページのメニューの「設定を保存」（`data-action="saveSettings"`）は、どちらも `saveSettings()` を呼ぶ。関数は入力値を表の保存先に代入して `save()` を呼び、再描画し、「設定を保存しました」を通知欄とトーストに表示する。この通知の前に `save()` の戻り値を確認する処理はない。[保存関数](../index.html#L6554)・[メニューのイベント処理](../index.html#L6765)・[ボタンのイベント登録](../index.html#L6835)・[設定ページのメニュー](../index.html#L7202)
2. 基本の `save()` は設定を含む `state` 全体をJSON文字列にして、`localStorage` の `mahjongMobileTarget.v3` に書き込む。起動時は同じキーを読み取ってJSONを解析し、`defaultState` に保存済みオブジェクトを浅く重ねる。保存済みのプロパティが優先され、たとえば保存済みの `uma` は配列ごと適用される。読み込み失敗時の保護処理と、基本の `save()` を呼ぶ前に履歴を整理するv82の処理は保存リファレンスを参照。[キー定義](../index.html#L5189)・[起動時の読み込み](../index.html#L5242)・[保存処理](../index.html#L5271)・[保存リファレンス](STORAGE-REFERENCE.md)
3. `renderSettings()` は `state` の値を設定欄に入れる。数値のプロパティやウマの各要素が `null` または `undefined` の場合は表の既定値を表示する。アプリ名の表示値は `state.appName || "ざわ…卓スコア管理"`。この描画処理による補完は入力欄に対するもので、`state` への代入は保存処理で行う。[設定欄の描画](../index.html#L6423)

## 対局詳細の「ルール・レート変更」（v77）

v77は対局詳細（`detailView`）のメニューに「ルール・レート変更」を追加する。ダイアログの9欄はすべて数値入力（`type="number"`、`inputmode="numeric"`）で、次の設定項目と保存先を共有する。[ダイアログ](../index.html#L17076)・[メニューへの追加](../index.html#L17123)・[クリック処理](../index.html#L17155)

| 項目名 | v77の入力欄ID | 共通の保存先 | v77で表示値が欠けたときの補完値 |
| --- | --- | --- | ---: |
| スコア単価 | `v77ScoreRate` | `state.scoreRate` | 30 |
| チップ単価 | `v77ChipRate` | `state.chipRate` | 100 |
| 場代 | `v77TableFee` | `state.tableFee` | 0 |
| 開始持ち点 | `v77StartPoint` | `state.startPoint` | 25000 |
| 返し点 | `v77ReturnPoint` | `state.returnPoint` | 30000 |
| ウマ 1位 | `v77Uma1` | `state.uma[0]` | 30 |
| ウマ 2位 | `v77Uma2` | `state.uma[1]` | 10 |
| ウマ 3位 | `v77Uma3` | `state.uma[2]` | -10 |
| ウマ 4位 | `v77Uma4` | `state.uma[3]` | -30 |

- **優先関係**　両画面は共通の `state` を参照し、保存時に同じプロパティを上書きする。画面ごとの優先順位は定義されておらず、両画面で順に保存した場合は後から代入した値がメモリ上で有効になる。再起動時は保存キーに書き込まれた値を読み込む。v77は `state` 直下の共通設定を更新するため、対象は開いている対局に限られない。[設定の保存](../index.html#L6554)・[v77の保存](../index.html#L17094)
- **補完値の食い違い**　ウマ1位と4位は、設定画面の既定値と表示時の補完値が `20` と `-20`、v77の表示時の補完値が `30` と `-30`。v77では `state.uma` が配列でなければ `[30, 10, -10, -30]` を使い、配列の各要素が `null` または `undefined` のときも表の値を使う。初期状態の `state.uma` に値がそろっていれば、v77にも `[20, 10, -10, -20]` が表示される。[初期値](../index.html#L5223)・[設定欄の描画](../index.html#L6423)・[v77の表示値](../index.html#L17076)
- **確定と空欄**　v77の「キャンセル」は代入前に終了する。「保存」は `numberValue()` で各欄を読み、`Number()` の結果が有限なら採用する。空文字列は全欄で `0` になる。要素が見つからないか変換結果が有限でなければ、単価・場代・持ち点・返し点は `Number(現在値 || 表の補完値)`、ウマは表の補完値を使う。代入後に `save()` を呼び、設定・対局詳細・成績表の再描画を試みる。[数値の読み取り](../index.html#L17070)・[確定後の処理](../index.html#L17094)
