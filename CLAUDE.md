# トークン節約の基本設定(このリポジトリの全セッションに適用)

## 応答
- 結論を先に書く。前置き・繰り返し・長い要約をしない。聞かれていない提案を足さない。
- 表や図は、実際に比較や構造を示すときだけ使う。
- 作業の最後の報告は、結果・未完了・次の一手の3点を短く。

## 調査・出力
- ログ、イベント、スキャン結果は必ず `head`/`limit`/絞り込みを付け、全量を読み出さない。
  - 例: `list_events` は `kinds` と小さい `limit` で。巨大な result イベントを丸ごと読まない。
- 同じ内容を再取得・再スキャンしない。分かっていることは再調査しない。
- 数値は実測と概算を区別して書く。

## セッション運用
- 会話が長くなり、話題が変わったら、新しいセッションを提案する(履歴は毎ターン読み込まれ、長いほど高コスト)。
- 引き継ぎは `docs/HANDOFF.md` を更新して行う。

## プラグイン基準
- 有効: codex-dispatch, codex-review, codex-hud, playwright のみ。
- 無効(`.claude/settings.json` で固定): small-business, social-media-skills, marketing, design, data, eddyter, postiz, cowork-plugin-management。
- 追加・再有効化は、用途を確認してから行う。
