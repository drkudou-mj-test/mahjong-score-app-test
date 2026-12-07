# 対局履歴リファレンス

テスト版の [index.html](../index.html) にある履歴の構造、表示、編集、削除を扱う。保存全般は [保存リファレンス](STORAGE-REFERENCE.md)、ポイントの計算は [計算リファレンス](CALC-REFERENCE.md) を参照。

## 履歴1件の構造

`state.history` の各要素が1対局の `game`。参加者別の値は `names` と同じ順序で、回戦別の配列は回戦順に並ぶ。基本の `currentGameSummary` に v53、v63、v64、v113 が項目を追加・上書きする。[基本要約](../index.html#L5803)・[v53](../index.html#L8233)・[v63](../index.html#L11732)・[v64](../index.html#L12854)・[v113](../index.html#L20986)

| フィールド | 内容 |
| --- | --- |
| `date` | 対局の日時文字列。`state.date` が要約に入る。 |
| `names` | 参加者名の配列。`state.players` のコピー。 |
| `score` | 参加者別の対局合計pt。`totals()` の結果。 |
| `chips` | 参加者別の対局合計チップ。`state.chips` のコピー。 |
| `rounds` | 回戦ごとの参加者別ptの配列。 |
| `roundChips` | 回戦ごとの参加者別チップの配列。 |
| `roundExtras` | 回戦ごとの付加収支。`yakitori` は焼き鳥、`shugi` は祝儀の参加者別配列。v113の要約では両配列の要素を `Number` で変換する。 |
| `roundEndPoints` | 回戦ごとの参加者別終局点の配列。回戦修正時の初期値に使う。 |
| `yakumanRecords` | 役満記録の配列。 |
| `yakitoriRecords` | 焼き鳥記録の配列。`selected` と `income` を扱う。 |
| `streakRecords` | 連勝記録の配列。 |

## 並び替えと日付表示

- v116 は `state.history` をその場で降順に並べ替える。起動時の `ready` と、v116 が包んだ `renderHistory` の呼び出し時に実行する。比較式は `historyTime116(b) - historyTime116(a)` で、同値に対する追加の比較条件はない。個別の描画関数を直接呼ぶ経路もある。[v116](../index.html#L21013)・[v108の直接描画](../index.html#L20691)
- `historyTime116` は文字列の途中からでも、4桁年、1〜2桁の月・日を拾う。年の後は `/`・`年`・`-`、月の後は `/`・`月`・`-` のいずれかで、日の後の `日` は任意。空白または `T` に続く時刻は、時が1〜2桁、分と任意の秒が2桁。省略した時・分・秒は0とし、月から1を引いて `Date.UTC` に渡す。タイムゾーンの接尾辞は読み取らず、暦の範囲も独自には検証しない。日付に一致する部分がなければ0を返す。[日時の解釈](../index.html#L21014)
- `dateOnly108` は値を文字列にし、参照できれば `v59DateOnly`、次に `v58DateOnly` を試す。両関数はそれぞれの即時実行関数内に定義されているため、v108からは自身の代替処理に進む。文字列中のスラッシュ区切りの日付を取り出し、月・日を2桁にそろえる。一致しなければ空白で区切った先頭部分を返し、それが空なら元の文字列を返す。[v108の日付表示](../index.html#L20561)・[v59のスコープ](../index.html#L10362)・[v58のスコープと日付処理](../index.html#L9949)
- `historyDateLabelFromText` は、v59の `v59DateOnly` などから使われる共通関数。文字列の先頭が `YYYY/MM/DD` ならその部分を返し、そうでなければ半角スペースで区切った先頭部分を返す。月・日のゼロ埋めは行わない。[共通関数](../index.html#L3981)・[v59の日付表示](../index.html#L10445)

## 履歴一覧の描画とボタン

- v107 は既存の履歴行に対するクリック処理を追加する。対象の検索順はキー、正規化した日時、同日、配列インデックス。v108の「編集で開く」は対象外。v107では `renderHistory` の差し替えは行われない。[v107](../index.html#L20426)
- v108 は `renderHistory` を `renderHistory108` に差し替える。`state.history` から元のインデックスと編集キーを持つ行を作り、`historyFilterPlayers` が空でなければ、選択名を1人以上含む対局を表示する。履歴自体が空の場合と、フィルタの該当がない場合は別のメッセージを表示する。[行の抽出](../index.html#L20574)・[一覧の描画](../index.html#L20623)
- v108 の行は日付と「開く」を表示し、折りたたみ内に参加者名・合計pt・チップ、「編集で開く」「削除」を置く。v108の開閉ハンドラーはインデックスとキーで本文を探し、`hidden`、`aria-expanded`、ボタン文言を切り替える。v107には `window` のキャプチャ段階で「開く」を拾う文言判定があり、除外リストに `data-v108-history-toggle` は含まれない。v107が拾ったクリックは伝播を停止する。[v108のHTMLと開閉処理](../index.html#L20639)・[v107のクリック判定](../index.html#L20530)
- v108 は履歴画面がアクティブなら `render` 後にも一覧を直接描画する。v81・v82にもそれぞれの一覧を直接描き直す経路が残る。v113は履歴画面から離れるときにウィンドウ・履歴ビュー・`.phone` のスクロール位置を控え、履歴画面への遷移後に復元する。[v108](../index.html#L20691)・[v81](../index.html#L17396)・[v82](../index.html#L16368)・[v113](../index.html#L20921)

## 履歴を開いて回戦を修正する

1. `historyEditGameKey` は `date` を文字列にし、`names`、`score`、`chips`、`rounds`、`roundChips` は配列でなければ空配列として、この順にオブジェクトを組み立てる。JSONをUTF-8のバイト列に変換しBase64化する。処理が例外になった場合は、日時、カンマ区切りの参加者、カンマ区切りの合計ptを `|` で連結する。`game` がなければ空文字列を返す。[編集キー](../index.html#L3986)
2. v108の編集ボタンはキーで最初の一致を探し、見つからなければインデックスを使う。後続のv109も同じ優先順で、`window` と `document` のキャプチャ段階で `pointerdown`、`touchstart`、`click` を処理する。対象を捕捉すると伝播を停止して `load109` を呼ぶ。v108の編集ボタンもこの対象に含まれる。[v108の対象検索](../index.html#L20587)・[v109の対象検索とイベント](../index.html#L20724)
3. `load109` は参加者・回戦別配列・各種記録を現在の対局項目へコピーし、`date`、`v58EditingHistoryDate`、`v109EditingHistoryKey` を設定して対局詳細を開く。回戦別pt・チップが欠けていれば、対応する合計の配列を1回戦分として読み込む。チップ合計は回戦別の行から再集計する。v113は履歴から詳細へ移る際に焼き鳥・連勝記録と付加収支を取り直し、`save` を呼ぶ。この取り直しは、独自の正規化キーでの検索と、正規化した編集日時での最初の一致という順序で行う。[読み込み](../index.html#L20762)・[v113の検索と分離](../index.html#L20869)・[画面遷移](../index.html#L20957)
4. 詳細の回戦ラベルまたはptセルにある `data-edit-round` から `openRoundEdit` を呼ぶ。終局点の行が人数分そろっていればそれを使い、なければ `estimateEndPointsFromPtRow` が保存ptと現在の設定から終局点の初期値を推定する。入力モードを `editRound` に変更し、対象回戦と参加者別の `pointDrafts` を保持して、持ち点入力画面を開く。テンキーのバッファは、数値の絶対値が1000未満なら100倍して点数にする。`commitPoint` は現在の参加者の点数を下書きに確定する。[回戦ボタン](../index.html#L8317)・[終局点の初期値](../index.html#L6915)・[入力画面を開く処理](../index.html#L6942)・[点数変換](../index.html#L5689)・[入力確定](../index.html#L5733)
5. 回戦の「修正保存」では、未入力や終局点・ptの合計差を検査し、確認後に `state.rounds` と `state.roundEndPoints` の対象行を置き換える。続いて `archiveCurrentGame` と `save` を呼んで詳細へ戻る。履歴編集中は `v59AllowHistoryWrite` が立っていなければ `archiveCurrentGame` の履歴反映が抑止される。入力状態の `save` と、履歴行を置換する「履歴へ保存」は別の処理。[回戦確定](../index.html#L7024)・[履歴反映の抑止](../index.html#L20263)・[履歴へ保存ボタン](../index.html#L10682)

### 「履歴へ保存」の処理

- v103とv104はともに `document` のキャプチャ段階で保存ボタンを監視する。v103の登録が先で、`v103EditingHistoryKey`、`v101EditingHistoryKey`、`v58EditingHistoryDate` のいずれかがある場合、後続への伝播を停止する。`load109` も `v58EditingHistoryDate` を設定するため、この条件に入る。v103の保存処理はv103・v101のキーを使い、どちらもなければ `dateOnly103` で同日と判定した履歴をすべて置換する。置換対象がなくv103のスナップショットがあれば先頭に追加する。その後、所定の編集フラグを削除し、保存と再描画を行う。[v103の日付比較](../index.html#L4121)・[v103の保存](../index.html#L4265)・[v103のイベント](../index.html#L4336)・[v109の編集フラグ](../index.html#L20783)
- v104の `saveHistoryDraft104` は、v109・v108・v104・v101の順で最初に存在するキーを使う。一致する履歴が1件で、現在の対局とその要約の両方で日時・参加者配列が対象と一致する場合に、その1件を置換する。元の日時と参加者配列を保持し、所定の編集キーなどを消して保存・再描画する。v104にもボタンのハンドラー登録があるが、先行処理がイベントを止めた場合は到達しない。[v104の保存](../index.html#L20236)・[v104のイベント](../index.html#L20299)

## 削除と履歴の整理

1. v108の削除ボタンは `data-v82-delete-history` に元の配列インデックスを持つ。v82の `deleteHistoryIndex82` は先に `cleanupDeletedHistory82` を実行し、その後の配列から対象を取得して確認ダイアログを出す。承認後は対象インデックスと同じ行、および削除キーが一致する行を除く。[削除ボタン](../index.html#L20657)・[v82の削除操作](../index.html#L16280)
2. `keyGame82` は日時・参加者・合計pt・チップ・回戦別pt・回戦別チップと、役満・焼き鳥・連勝の記録を材料にする。オブジェクトのキー順を `stable82` でそろえたJSON文字列が削除キーになる。`v82DeletedHistoryKeys` にキーと `Date.now()` を記録し、200件を超えれば古いものから整理する。削除キーが現在の対局要約と一致する場合は `v82DeletedCurrentHistoryKey` を設定し、`v58EditingHistoryDate` と `v59AllowHistoryWrite` を消す。[削除キーと記録](../index.html#L16075)・[現在の対局との照合](../index.html#L16299)
3. `cleanupDeletedHistory82` は削除記録に該当する履歴を除去する。履歴が空なら `v81HistoryEmpty` と `v82HistoryEmpty` を立て、`historyFilterPlayers` を削除する。履歴があれば空履歴フラグを両方消す。v82は `save` の前にも整理し、`archiveCurrentGame` では現在の要約のキーが削除済みなら再登録を抑止する。削除後には保存し、v82の一覧描画と成績・分析の更新を呼ぶ。[整理](../index.html#L16145)・[削除直後の更新](../index.html#L16308)・[保存と履歴登録のラッパー](../index.html#L16342)

ブラウザーでの画面表示とタッチ操作の実機確認は未確認。ここで記載した操作経路は、`index.html` の関数、セレクター、イベント登録順に基づく。
