# MJ STATS コード概要

[.view の定義](../index.html#L4728)は `<main class="phone">` 内にある。メインスクリプトは `state` の初期化、イベント処理、計算、描画を担当する。`show` は対象のビューに `active` を付け、`render` を呼ぶ。[HTMLの閉じタグ](../index.html#L16796)より後にもスタイルとスクリプトが続く。`renderHistory` や `renderStats` などは後続のスクリプトで置き換えられたり、元の処理を呼ぶ関数で包まれたりするため、処理を追うときは定義と再代入の両方を見る。

## ビュー

| ID | 画面と役割 |
| --- | --- |
| `homeView` | ホーム。プレイヤー選択、3人・4人麻雀の開始、履歴、成績、分析、設定への入口。 |
| `playerView` | プレイヤー選択。参加者の選択、新規プレイヤーの登録、席順の設定。 |
| `iconView` | アイコン選択。プレイヤーのアイコン変更と写真からの追加。 |
| `detailView` | 日時ごとの対局詳細。回戦別pt、合計、収支を表示し、回戦の編集やチップ等の入力、次の回戦に進める。 |
| `historyView` | 過去の対局履歴。日時ごとの結果を表示し、対象の対局を開ける。参加者による表示フィルタがある。 |
| `statsView` | 成績 (全結果)。プレイヤー別の通算スコア、収支、順位別回数などを表で表示する。 |
| `analysisView` | 詳細な成績分析。選択したプレイヤーの指標、順位分布、席順別・対戦相手別成績、スコア推移を表示する。 |
| `inputView` | 対局入力。プレイヤーごとに終局点を入力し、換算されたptを確認して回戦を保存する。 |
| `settingsView` | 設定。ルール・レートの設定、結果共有、CSV出力、JSONバックアップと読込の入口。 |

## 入力から表示まで

1. ホームの開始ボタンから人数を指定して対局入力へ進む。テンキーの入力は `inputBuffer` に入り、「決定」で `commitPoint` が現在のプレイヤーの値を `pointDrafts` に入れて `save` を呼ぶ。全員分がそろうと換算ptを表示する。[入力確定](../index.html#L5732)・[プレビュー](../index.html#L6994)
2. 回戦の「保存」は [保存ボタンに再登録される](../index.html#L7417) `addRound` を呼ぶ。未入力がなく、終局点の合計が持ち点×人数と一致し、換算ptの合計が0のとき、確認ダイアログに進む。確認後、換算ptは `rounds`、終局点は `roundEndPoints` に追加または上書きする。新規回戦では `roundChips` と `roundExtras` にもゼロの行を追加する。[回戦保存](../index.html#L7021)
3. `addRound` は `recomputeChips`、`archiveCurrentGame` を呼び、下書きをリセットして `save` を呼んだ後、対局詳細を開く。`archiveCurrentGame` の基礎処理は `currentGameSummary` から履歴用データを作り、同日時・同メンバーの履歴を更新するか、新規に追加する。後続の処理には、履歴編集中の自動更新を抑える分岐がある。履歴編集の保存では、編集元の特定と日時・メンバーの照合を経て履歴を更新する。[履歴への反映](../index.html#L5967)・[履歴編集の保存](../index.html#L20307)
4. `renderDetail` は現在の回戦とプレイヤー別合計を描画する。`finishGame` は回戦があれば `archiveCurrentGame` と `save` を呼び、履歴を開く。`renderHistory` は履歴を表示し、末尾の v116 の処理で描画前に日時の降順に並べる。[対局詳細](../index.html#L7092)・[対局終了](../index.html#L6527)・[履歴の並べ替え](../index.html#L21146)
5. `renderStats` は v68 の `careerRows` で参加者別に通算成績を集計し、表を描画する。v68 の集計元は履歴があれば履歴、履歴が空で現在の回戦があれば現在の対局の要約で、参加者フィルタも適用する。`renderAnalysis` の基本処理は `analysisGames` で対象者が参加した履歴を抽出し、順位や得点の指標を描画する。推移グラフは v94 の処理が日別・月別・年別の累積ptを作る。[通算成績](../index.html#L13917)・[個人分析](../index.html#L6203)・[期間別集計](../index.html#L19201)

## 主な計算関数

| 関数 | 役割 |
| --- | --- |
| [`roundFiveDownSixUp`](../index.html#L5645) | 終局点に400を加え、1,000で割って切り捨てた後に1,000を掛ける。 |
| [`pointRowFromEndPoints`](../index.html#L5650) | 終局点の降順で順位を決める。五捨六入後の点と返し点の差をptに換算し、順位別ウマと1位へのオカを加える。終局点合計が持ち点×人数に一致し、適用ウマの合計が0なら、換算結果の合計差を1位で調整する。 |
| [`totals`、`recomputeChips`、`scoreBalance`](../index.html#L5633) | 順に、回戦ptのプレイヤー別合計を返す、回戦別チップをプレイヤー別に合計して `state.chips` を更新する、1回戦分のpt合計を返す。 |
| [`scoreIncome`、`chipIncome`](../index.html#L5794) | ptにスコアレート、チップ枚数にチップレートを掛ける。`scoreIncome` は計算結果を整数に丸める。 |
| [`yakumanIncome`（v74内）](../index.html#L15150) | 役満記録のツモ・ロン、和了者、放銃者、倍率に基づいてプレイヤー別の収支を計算する。 |
| [`yakitoriIncomeFromSelected`、`yakitoriIncome`、`yakitoriStats`（v68内）](../index.html#L13887) | 焼き鳥になったプレイヤーの選択から1件分の収支を計算し、記録全体の収支や、プレイヤー別の回数・支払額を集計する。 |
| [`streakRate`、`streakIncome`、`streakStats`（v68内）](../index.html#L13904) | 連勝数に応じた支払額を決め、勝者と他の参加者の収支、連勝記録の回数と最高連勝数を集計する。 |
| [`ranks`、`careerRows`（v68内）](../index.html#L13917) | 履歴の対局別合計スコアから順位を出し、プレイヤー別のスコア、チップ、回数、順位、役満・焼き鳥・連勝などを集計する。 |
| [`rankForGame`、`analysisGames`](../index.html#L5783) | 対局の合計スコアから指定プレイヤーの順位を求め、対象プレイヤーが参加した履歴を対局内の位置とともに取得する。 |
| [`groupedEntries`（v94内）](../index.html#L19201) | 選択された期間単位で対象プレイヤーのptと対局数を集計し、日付順に累積ptを計算する。 |

## ブラウザ内の保存

保存キーは **`mahjongMobileTarget.v3`**（定数 `STORAGE`）。`save` は `JSON.stringify(state)` を `localStorage.setItem` に渡す。起動時は同じキーの値を `JSON.parse` して `defaultState` に重ね、一部のフィールドを配列や数値などに補正する。[初期化と保存処理](../index.html#L5201)

| 保存される主なデータ | フィールドの例 |
| --- | --- |
| メンバーと現在の対局 | `roster`、`players`、`seatCount`、`date`、`rounds`、`roundEndPoints`、`roundChips`、`chips`、`roundExtras`、`yakumanRecords`、`yakitoriRecords`、`streakRecords` |
| 入力途中の状態 | `pointDrafts`、`currentInputIndex`、`inputBuffer`、`editingRoundIndex` |
| 履歴 | `history`。履歴用データには `date`、`names`、合計 `score`、合計 `chips` があり、現在の対局から作る要約には回戦別データと役満・焼き鳥・連勝の記録も入る。 |
| 設定と表示状態 | `startPoint`、`returnPoint`、`uma`、`scoreRate`、`chipRate`、`tableFee`、`analysisPlayerIndex`、`analysisTrendMode`、`historyFilterPlayers` |
| アイコン | `playerIconMap`、`customPlayerIcons`、`playerIconLabels`、`deletedPlayerIconIds` |

履歴用データの追加フィールドは [v53の要約処理](../index.html#L8234)と [v113の要約処理](../index.html#L21119)、アイコンのフィールドは [v84の初期化](../index.html#L17899)を参照。JSONの解析に失敗した場合は別キーへの退避を試み、通常の `save` による上書きを止める。書き込みに失敗した場合も別キーへの退避を試みる。[保存保護](../index.html#L5254)

この資料はコードの静的確認に基づく。ブラウザごとの表示・操作結果は未確認。
