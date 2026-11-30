# FC支援端末

FF14 フリーカンパニー(Masamune / Mana)のメンバー用ツールです。

- **ステータス**:日本時間・エオルゼア時間、デイリー/GC納品/ウィークリー/ジャンボくじ/ファッションチェックまでのカウントダウン、ハウジング抽選の期間、メンテナンス警告
- **イベントカレンダー**:公式イベント・メンテナンス(Lodestoneから自動取得)、FC予定、ハウジング抽選、定期リセットを月表示
- **チェックリスト**:デイリー/ウィークリーの自分用チェック(各自のブラウザに保存、リセット時刻で自動で外れます)
- **Discord通知**:毎朝の「今日のまとめ」、メンテ開始1時間前、ハウジング抽選の最終日リマインド

## 仕組み

GitHub Actions(`.github/workflows/pages.yml`)が30分ごとに動き、

1. 公式Lodestoneのフィードを取得して `data/lodestone.json` を作る(`scripts/fetch-lodestone.mjs`)
2. 必要なら Discord に通知する(`scripts/notify-discord.mjs`)
3. サイトを `gh-pages` ブランチに書き出して GitHub Pages で公開する

サーバー代はかかりません。時刻計算はサイトと通知で `assets/ff14time.js` を共有しています。

## 初回セットアップ(1回だけ)

1. サイトはワークフローが `gh-pages` ブランチに書き出して公開します。もし表示されないときは、Settings → Pages の Source を「Deploy from a branch」/ ブランチ `gh-pages` ・ `/(root)` にしてください
2. (Discord通知を使う場合)以下の 3〜5 を行う
3. **Discord の Webhook を作る**:Discordで通知したいチャンネルの「チャンネルの編集」→「連携サービス」→「ウェブフック」→「新しいウェブフック」→「ウェブフックURLをコピー」
4. **Webhook URL を GitHub に保存**:Settings → Secrets and variables → Actions → 「Secrets」タブ → New repository secret
   - Name: `DISCORD_WEBHOOK_URL` / Secret: コピーしたURL
   - ※URLを知っていれば誰でもそのチャンネルに投稿できるので、チャットやファイルには貼らないでください
5. (任意)**サイトURLを通知に載せる**:同じ画面の「Variables」タブ → New repository variable
   - Name: `SITE_URL` / Value: `https://ff14tea-time.github.io/tea-time/`
6. Actions タブ → 「FCツール更新」→ **Run workflow** で一度手動実行して動作確認
7. 公開されたURLを Discord のチャンネルにピン留め

## FC予定の追加・変更

`data/fc-events.json` を GitHub 上で編集(鉛筆アイコン)→「Commit changes」。30分以内にサイトと通知に反映されます。

```json
{
  "title": "FCミーティング",
  "date": "2026-12-12",
  "time": "21:00",
  "end": "22:00",
  "place": "FCハウス",
  "memo": "やりたいことを持ち寄り",
  "repeat": "weekly",
  "until": "2027-03-31"
}
```

- `date` と `title` は必須。`time` を省くと終日扱い
- `repeat` は `"weekly"`(毎週)か `"biweekly"`(隔週)。`until` で終了日
- 最初に入っている2件は `"sample": true` の**例**です。不要なら消してください

## FC設立日時(FCハウス申込のカウントダウン)

`data/fc.json` の `founded`(FC設立日時・日本時間)と `houseEligibleHours`(申込可能になるまでの時間、既定720時間=30日)から、トップのカウントダウンとカレンダーの「FCハウス申込 解禁」を表示します。

## 通知の時刻を変えたいとき

`scripts/notify-discord.mjs` の `SUMMARY_HOUR`(今日のまとめ、既定 8時)と `EVENING_HOUR`(抽選最終日の夜リマインド、既定 20時)を変更します。GitHub の定期実行は混雑時に数分〜十数分遅れることがあります。

## 手元での確認

```sh
DRY_RUN=1 node scripts/notify-discord.mjs                          # 送信せずに内容だけ表示
DRY_RUN=1 NOW=2026-12-01T05:10:00Z node scripts/notify-discord.mjs # 時刻を指定して試す
```

## 注意

ハウジング抽選は周期(応募5日+結果発表4日)からの自動計算です。メンテなどでずれたら `assets/ff14time.js` の `HOUSING_ANCHOR` を直してください。
当サイトは非公式のファンサイトです。© SQUARE ENIX
