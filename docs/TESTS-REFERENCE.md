# MJ STATS テスト資産リファレンス

[`tests/`](../tests/) にある10ファイルは、[`index.html`](../index.html) を UTF-8 のテキストとして読み、対象の宣言を正規表現で抽出します。各抽出条件に該当する宣言が1つであることを確認し、`node:vm` の `runInNewContext` で評価します。検証には `node:test` と `node:assert/strict` を使います。

## ファイル別の抽出方法と検証内容

### [`calc-coverage.test.cjs`](../tests/calc-coverage.test.cjs)（14件）

正規表現で指定 ID の `script` タグが1つあることを確認し、その中から2空白で始まる対象の `const` と関数宣言を取り出してまとめて評価します。役満では `v74-stats-yakuman-fixed-preview-script` 内の `players`、`zeroRow`、`yakumanIncome` に、HTML 全体から別途抽出した4空白インデントの `normalizeYakumanMultiplier(record)` を加えます。焼き鳥と連勝では `v68-yakitori-keypad-landscape-script` 内の対象関数と依存する `players`、`zeroRow`、`streakRate`、`normalizeStreakCount`、`normalizeStreak` を評価します。

- `yakumanIncome`（5件）では、4人での記録なし、単独ロンの3,000円、単独ツモの2,000円オール、倍率2のロンとツモの合算、範囲外の勝者と自分へのロンを除外した場合の席別収支を確認します。
- `yakitoriIncomeFromSelected`（5件）では、4人のうち選択が0人・全員なら全席0円、1人なら本人が600円支払い、2人なら選択された各席が200円支払い、3人なら残り1席が600円受け取ることを席別配列で確認します。
- `streakIncome`（4件）では、記録なし、4連勝の300円オール、5連勝の500円オール、勝者が異なる3連勝と6連勝の合算を確認します。

### [`calc-coverage-2.test.cjs`](../tests/calc-coverage-2.test.cjs)（3件）

HTML 全体から関数名と4空白インデントを条件に複数行の関数宣言を抽出します。関数ごとに、入力ケース用の凍結した `state` を渡して評価します。

- `scoreIncome` は0pt、単価0、文字列の単価、正負の円未満の丸めを確認します。端数がちょうど0.5円の場合も含み、12.5円は13円、−12.5円は−12円になります。
- `totals` と `scoreIncome` は半荘なしの3人、2半荘の3人、3半荘の4人について、席ごとの通算ptと単価30円での換算結果を確認します。
- `bufferToPoint` は `point` と `editRound` の両方で同じ入力を比較します。空文字・`-`・`00`・`-00` は `null`、`0` は数値の0です。正負の999・1000・1001（`-1001` は前後に空白あり）で、`point` は絶対値が1000未満なら100倍し、`editRound` は数値化した値を返すことを確認します。

### [`calc-coverage-3.test.cjs`](../tests/calc-coverage-3.test.cjs)（5件）

正規表現で ID が `v68-yakitori-keypad-landscape-script` の `script` タグを1つに絞り、2空白で始まる対象の `const` と関数宣言を抽出します。依存する `players`、`zeroRow`、`yakitoriIncomeFromSelected`、`normalizeYakitoriRecords`、`normalizeStreakCount` も同じ VM コンテキストで評価します。`normalizeYakumanMultiplier(record)` は HTML 全体から4空白インデントで本体が1行の宣言を抽出し、別に評価します。

- `streakRate` は3・4連勝で300円、5・`'6'`連勝で500円になることを確認します。
- `normalizeStreak` は記録なしや空欄、3連勝への下限補正、小数の切り捨て、勝者の空欄と数値文字列の変換、単価を確認します。勝者の `-1` と `'4'` は正規化結果に数値として残ることも確認します。
- `yakitoriIncome` は空の記録一覧、`null`・空オブジェクト・5席目だけ選択した記録、複数記録の席別合算、収支の相殺、同じ記録が複数回ある場合を確認します。
- `ranks` は空配列、1席、負の得点を含む降順、数値文字列や `null`・空文字を含む同点で、入力順に順位を付けることを確認します。
- `normalizeYakumanMultiplier` は記録や倍率がない場合の既定値1、0と負数、倍率2、旧フィールド `double` の文字列、`multiplier` が0なら `double` を使い、1なら `multiplier` を優先する場合を確認します。

### [`calc-coverage-4.test.cjs`](../tests/calc-coverage-4.test.cjs)（4件）

HTML 全体から関数名と4空白インデントを条件に `formatRoundedMoney`、`fmtPt`、`rankForGame`、表示処理の依存先 `fmt` の宣言を抽出し、まとめて評価します。

- `formatRoundedMoney` は `null`、正負の0.5円付近、数値文字列、丸めで千の位に繰り上がる場合、大きな整数の桁区切りを確認します。
- `fmtPt` は小数第1位への丸め、丸め後の0と正負の符号、数値文字列、整数の桁区切り、小数が残る `'+1000.1'` の表示を確認します。
- `rankForGame` は1・3・4席の得点について降順の順位、同点や全員0点での元の順番を確認します。別のテストで空の得点配列、負の席番号、配列長と同じ席番号に対して0を返すことを確認します。

### 個別ファイル（各1件）

以下の各ファイルは HTML 全体から関数宣言を抽出し、評価します。`ranks-from-values.test.cjs` は2空白インデント、他の5ファイルは4空白インデントを条件にしています。

| ファイル | 抽出する宣言と評価方法 | 検証内容 |
| --- | --- | --- |
| [`chip-income.test.cjs`](../tests/chip-income.test.cjs) | `chipIncome(chip)` を抽出し、ケースごとに `chipRate` を持つ凍結した `state` を渡す | 7枚×100円、−3枚×200円、0枚、単価0での円換算 |
| [`placement-rate.test.cjs`](../tests/placement-rate.test.cjs) | `rate(num, den)` を抽出し、状態を渡さず評価 | 0戦で `.000`、1/8で `.125`、1/3で `.333`、2/3で `.667`、4/4で `1.000` |
| [`point-row-from-end-points.test.cjs`](../tests/point-row-from-end-points.test.cjs) | `roundFiveDownSixUp` と `pointRowFromEndPoints` を関数名で抽出し、開始点・返し点・ウマを持つ凍結した `state` で一緒に評価 | 開始点25,000点、終局点が20,000・40,000・10,000・30,000点の4席で、ウマ・オカあり、ウマのみ、両方0の3ケースの席別pt |
| [`ranks-from-values.test.cjs`](../tests/ranks-from-values.test.cjs) | `ranksFromValues(values)` を抽出し、状態を渡さず評価 | 正の持ち点、正負と0の混在、全席が負の点数について、点数降順の順位を元の席順で返すこと |
| [`round-five-down-six-up.test.cjs`](../tests/round-five-down-six-up.test.cjs) | `roundFiveDownSixUp(pointsValue)` を抽出し、状態を渡さず評価 | 25,000点はそのまま、25,500点は25,000点、25,600点と25,900点は26,000点 |
| [`score-balance.test.cjs`](../tests/score-balance.test.cjs) | `scoreBalance(row)` を抽出し、状態を渡さず評価 | 4席の半荘ptを合計したときに0・+1・−1を返すこと |

## 実行方法

リポジトリのルートで、各テストファイルのパスを指定して実行します。

```sh
node --test tests/calc-coverage.test.cjs
node --test tests/calc-coverage-2.test.cjs
node --test tests/calc-coverage-3.test.cjs
node --test tests/calc-coverage-4.test.cjs
node --test tests/chip-income.test.cjs
node --test tests/placement-rate.test.cjs
node --test tests/point-row-from-end-points.test.cjs
node --test tests/ranks-from-values.test.cjs
node --test tests/round-five-down-six-up.test.cjs
node --test tests/score-balance.test.cjs
```

Node.js v26.13.1 で個別に実行し、合計32件が通過しました。件数は `node:test` の集計で、各テスト内で繰り返し確認する入力の数とは異なります。

## 未検証の範囲

- ブラウザでのスクリプトの起動順、イベント処理、画面遷移や描画、入力から保存・再読込・表示までの連携は未検証です。表示のテストは関数が返す文字列を確認しています。
- `localStorage` の読み書き、履歴の保存・復元、JSONバックアップの入出力は未検証です。
- `pointRowFromEndPoints` の3ケースはすべて素点が千点単位で、五捨六入により生じた差分をトップのptで補正する結果は未検証です。同点時の順位は `ranks` と `rankForGame` で検証していますが、`ranksFromValues` のテストに同点の入力はありません。
- 役満・焼き鳥・連勝の収支は4席の入力で検証しています。範囲外の勝者を渡したときの `streakIncome` の収支は未検証です。
