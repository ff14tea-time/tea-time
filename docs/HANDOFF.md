# 引き継ぎ(2026-11-29 時点)

## 目的
Claude のトークン消費を減らし、定期的に点検する。

## 完了
- 導入して評価: SkillSpector, Agent Reach, ponytail, Lemo-Opuscar, FreeLLMAPI。
- 削除: ponytail, Lemo-Opuscar, FreeLLMAPI(`~/freellmapi`)。
- 残存: SkillSpector, Agent Reach(uv ツール。常駐なし、呼んだときだけ動く)。
- 無効化: small-business, social-media-skills, marketing, design, data, eddyter, postiz, cowork-plugin-management(`.claude/settings.json` に記録済み)。
- 有効のまま: codex-dispatch, codex-review, codex-hud, playwright。

## 定期タスク(日本時間・新規セッションで実行・報告のみ)
- 週次トークン棚卸し: 毎週月曜 10:43。
- 月末トークン成果まとめ: 28〜31日 18:21(月末のみ実行)。
- 日次トークン異常チェック: 毎日 21:07。基準は初期値(1セッション5ドル、1ターン目入力30万トークン、24時間合計15ドル)。実測を見て調整する。

## 未完了・注意
- Codex 側(`~/.codex/config.toml`、AGENTS.md の長さ、reasoning effort)は未確認。PC に接続できていない。
- コネクタ(Adobe, Canva, Zoom, Gmail ほか)の切断は claude.ai 側でのみ可能。
- 削減量は件数からの概算(約9,000トークン/ターン、誤差±50%)。実測は日次チェックで蓄積する。
- 異常検知で見えるのは Claude Code のセッションのみ。claude.ai チャットと Codex は含まれない。
