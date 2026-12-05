# MJ STATS 保存リファレンス

対象はテスト版の `index.html`。HTMLの閉じタグより後にあるスクリプトも含めた静的確認に基づく。ブラウザでの実行結果は未確認。

## 保存キーとデータ構造

通常の保存先は `localStorage` の **`mahjongMobileTarget.v3`**（定数 `STORAGE`）。値はメモリ上の `state` 全体を `JSON.stringify` した文字列。後続スクリプトが `state` に追加したプロパティも、書き込み時にJSONへシリアライズされるものは同じキーに入る。[キー定義](../index.html#L5189)・[保存処理](../index.html#L5271)

| データ | 主なフィールド |
| --- | --- |
| 名簿と着席順 | `roster` は名簿、`players` は現在の対局の参加者順、`seatCount` は人数。 |
| 現在の対局 | `date`、`rounds`（回戦別pt）、`roundEndPoints`（回戦別終局点）、`roundChips`（回戦別チップ）、`chips`（対局のチップ合計）、`roundExtras`、役満・焼き鳥・連勝の記録。 |
| 対局履歴 | `history` は対局の配列。各対局の基本項目は `date`、`names`、`score`（対局合計pt）、`chips`。現在の対局から作る要約には回戦別のデータや役満・焼き鳥・連勝の記録も入る。 |
| ルール設定 | `startPoint`、`returnPoint`、`uma`、`scoreRate`、`chipRate`、`tableFee`。 |
| 編集状態 | `pointDrafts`、`currentInputIndex`、`inputBuffer`、`inputMode`、`editingRoundIndex`、履歴編集の識別情報や未終了対局の控え。 |
| 表示とアイコン | `historyFilterPlayers`、`analysisPlayerIndex`、`analysisTrendMode`、`playerIconMap`、`customPlayerIcons`、`playerIconLabels`、`deletedPlayerIconIds` など。 |

[初期値・補正](../index.html#L5209)・[対局要約の基本定義](../index.html#L5794)・[回戦情報の追加](../index.html#L8224)・[記録の追加](../index.html#L21021)・[アイコン項目](../index.html#L17887)

## 起動時の読み込みと通常保存

1. 起動時の即時実行処理が `localStorage.getItem(STORAGE)` を呼ぶ。その結果を `JSON.parse` し、`defaultState` に浅く重ねて `state` を作る。キーが未作成か空文字列なら初期値を使う。初期値には名簿・回戦・履歴が含まれる。続けて名簿や下書きを配列に、入力位置を数値に、入力バッファを文字列に補正する箇所がある。[初期値](../index.html#L5209)・[読み込みと補正](../index.html#L5242)
2. 読み取りが例外になった場合は `mjDataProtectionLoadFailed` を立てて初期値を使う。JSON解析の例外でも同じフラグを立て、さらに元の文字列をメモリ上の `mjDataProtectionCorruptRaw` に保持し、別キーへのコピーを試みる。コピー時の例外は捕捉する。どちらの読み込み失敗でも警告ダイアログを出し、基本の `save` は通常キーへの書き込みに進まず `false` を返す。[読み込みと失敗通知](../index.html#L5242)
3. `save` は `JSON.stringify(state)` に失敗すると `false` を返す。文字列長が4,000,000を超えるとトーストでバックアップを促し、通常キーへの書き込みを試みる。書き込み成功時は `true`、例外時は書き込もうとした文字列の別キーへの退避を試み、トーストを出して `false` を返す。退避時の例外も捕捉する。[基本の `save`](../index.html#L5271)
4. 後続のv82では `save` を包み、基本の保存を呼ぶ前に `cleanupDeletedHistory82` を実行する。削除記録 `v82DeletedHistoryKeys` に該当する履歴を除き、空履歴フラグやフィルタを整理する。このメモリ上の処理は、基本の `save` が読み込み失敗フラグを確認するより先に実行される。[削除記録](../index.html#L16104)・[履歴の整理](../index.html#L16145)・[保存のラッパー](../index.html#L16342)

## ブラウザ内の退避キー

以下のキーは `mahjongMobileTarget.v3` から始まる。末尾の `<日時>` は `new Date().toISOString()` のコロンとピリオドをハイフンに置換したもの。

| 接尾辞 | 退避する値と条件 |
| --- | --- |
| `.corrupt-<日時>` | 起動時に読み取れたものの、JSONとして解析できなかった文字列。 |
| `.save-failed-<日時>` | `save` で通常キーへの書き込みが例外になったとき、その書き込みに使ったJSON文字列。 |
| `.before-restore-<日時>` | JSON復元の承認後に読み取った、通常キーの元の文字列。書き戻したコピーを読み取り、元の文字列との一致を確認する。 |

起動時の読み込み先は通常キー。画面での復元はファイル入力から `importJson` を呼ぶ経路で、上記の退避キーを列挙・選択する処理は `index.html` にない。[起動時の退避](../index.html#L5244)・[保存失敗時の退避](../index.html#L5284)・[復元前の退避](../index.html#L5902)・[ファイル選択時の処理](../index.html#L6833)

## JSONバックアップの書き出しと復元

- 書き出しは `backupJson` がメモリ上の `state` を整形したJSONを `download` に渡す。`download` はBlobへのリンクをクリックして `mahjong-backup.json` のダウンロードを開始する。v67の `backupJson` は `v58EditingHistoryDate` と `v67LiveGameSnapshot` が両方ある場合、現在の対局項目を控えてから未終了対局の控えを適用し、`save` を呼んで書き出す。書き出しの呼び出しが戻った後は、控えた対局項目をメモリ上に適用し直す。[書き出しの基本処理](../index.html#L5807)・[履歴編集中の書き出し](../index.html#L13649)
- `importJson` は選択されたファイルを `FileReader` でテキストとして読み、JSONを解析する。`history` と `roster` が配列で、履歴各件の `date` が文字列、`names` と `score` が配列であることを確認する。次に履歴件数、先頭と末尾の日時、名簿人数、レート・場代・ウマを現在のデータと並べて表示し、`dramaticConfirm`（利用できなければ `window.confirm`）で承認を求める。キャンセルした場合はこの時点で終了する。[解析・検証・確認](../index.html#L5843)
- 承認後に通常キーを読み、値が `null` 以外なら `.before-restore-<日時>` へ原文をコピーして照合する。読み取り・退避・照合が失敗した場合、またはメモリ上の `state` をJSONで複製できなかった場合は、取り込みデータの適用前に中止する。[復元前の退避と複製](../index.html#L5902)
- 復元は `Object.assign(state, { ...defaultState, ...data })` で行う。このため、復元元と初期値のどちらにもない既存プロパティは適用時点で残る。読み込み失敗フラグをいったん解除して `save` を呼ぶ。戻り値が偽なら `state` のプロパティを消して控えから戻し、読み込み失敗フラグも元に戻す。この分岐で復元前の退避キーを通常キーに書き戻す処理はない。保存成功時は `mjDataProtectionCorruptRaw` をクリアし、設定画面に成功を表示する。[適用・保存・失敗時の巻き戻し](../index.html#L5923)

## 履歴・設定・編集中データの保存タイミング

- **通常対局の履歴**　`addRound` や `finishGame` が `archiveCurrentGame` でメモリ上の履歴に反映し、`save` で永続化する。基本の `archiveCurrentGame` は、同日時の履歴が複数あるか、同日時の履歴の参加者配列が要約と一致しなければ警告して履歴更新を中止する。条件を通過すると同日時の履歴を置換し、該当がなければ先頭に追加する。[回戦追加](../index.html#L7017)・[対局終了](../index.html#L6519)・[履歴反映](../index.html#L5959)
- **履歴の編集中**　`load109` は履歴を現在の対局項目へ読み込み、`v58EditingHistoryDate` と `v109EditingHistoryKey` を記録する。履歴から対局詳細に移ると、v113の `show` のラッパーは焼き鳥・連勝などの記録を履歴から分離して `save` を呼ぶ。編集中に `archiveCurrentGame` から履歴へ自動反映する経路には抑止条件がある。`saveHistoryDraft104` は編集元のキーに一致する履歴が1件で、日時と参加者配列が現在の対局・要約と一致するときに対象を書き換え、編集用のキーなどを消して `save` を呼ぶ。[履歴の読み込み](../index.html#L20798)・[画面遷移時の保存](../index.html#L20991)・[履歴編集の確定と抑止](../index.html#L20263)
- **入力中の通常対局**　`commitPoint` は確定した終局点を `pointDrafts` に入れ、入力位置とバッファを更新して `save` を呼ぶ。v67の `storeLiveSnapshotBeforeHistoryEdit` は、対象の履歴ボタンを開く処理で未終了対局がある場合、対局項目を `v67LiveGameSnapshot` に控えて保存する。v73の `startNewGame` は人数切り替え時などに `v73LiveBySeat` に人数別の控えを置く。再開時は必要に応じて `applyGame` で選択人数の控えを適用し、`beginPointInput` で入力モードと回戦編集位置を初期化して保存する。[下書き確定](../index.html#L5724)・[履歴編集前の控え](../index.html#L13578)・[人数別の控えと再開](../index.html#L14812)・[入力開始時の初期化](../index.html#L5418)
- **設定**　`saveSettings` は設定欄の値を `state` に入れて `save` を呼ぶ。対局詳細の `openDetailRuleEditorV77` も、確定時に同じ設定項目を更新して `save` を呼ぶ。[設定画面の保存](../index.html#L6551)・[対局詳細からの設定保存](../index.html#L17079)

通常の操作には、`save` の戻り値を確認せず処理を続行する箇所がある。例えば `saveHistoryDraft104` は `save` の後に再描画と完了トーストを実行する。JSON復元では戻り値を確認して、失敗時にメモリ上の状態を戻す。[履歴編集の保存](../index.html#L20277)・[復元の保存結果の確認](../index.html#L5926)
