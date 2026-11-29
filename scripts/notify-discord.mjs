// Discord へ自動通知する(GitHub Actions から30分ごとに実行)。
//   ・毎朝の「今日のまとめ」(既定 8:00 JST 以降の最初の実行で1回)
//   ・ゲームのメンテナンス開始1時間前
//   ・ハウジング抽選の応募最終日/結果発表最終日(まとめに加えて夜 20:00 にもう一度)
// 環境変数:
//   DISCORD_WEBHOOK_URL  … Discord の Webhook URL(GitHub の Secrets に保存)
//   SITE_URL             … まとめに付けるサイトのURL(任意)
//   DRY_RUN=1            … 送信せずに内容を表示するだけ
//   NOW=2026-12-01T05:30:00Z … 現在時刻を差し替えてテストする
import { readFile, writeFile } from "node:fs/promises";
import {
  H, D, dayStart, parts, fmtDate, fmtTime, span, housingAt, expandFcEvents,
  nextJumbo, nextWeekly, fashion,
} from "../assets/ff14time.js";

const WEBHOOK = process.env.DISCORD_WEBHOOK_URL || "";
const DRY = process.env.DRY_RUN === "1" || !WEBHOOK;
const SITE = process.env.SITE_URL || "";
const STATE = new URL("../.notify-state.json", import.meta.url);
const SUMMARY_HOUR = 8, EVENING_HOUR = 20;

const now = process.env.NOW ? Date.parse(process.env.NOW) : Date.now();
const readJson = async (u, fb) => { try { return JSON.parse(await readFile(u, "utf8")); } catch { return fb; } };
const lode = await readJson(new URL("../data/lodestone.json", import.meta.url), { maintenance: [], events: [] });
const fc = await readJson(new URL("../data/fc-events.json", import.meta.url), { events: [] });
const state = await readJson(STATE, {});
// 古い記録は掃除する
for (const k in state) if (now - state[k] > 40 * D) delete state[k];

const COLOR = { info: 0xc9c4ad, warn: 0x9c3a2c, fc: 0x3f6f5e };
const posts = [];
const once = (key, embed) => { if (state[key]) return; state[key] = now; posts.push(embed); };
const link = (t, u) => u ? `[${t}](${u})` : t;

const today = dayStart(now), p = parts(now);
const gameMaint = lode.maintenance.filter(m => m.game);

/* ---------- メンテ1時間前 ---------- */
for (const m of gameMaint) {
  const left = m.start - now;
  if (left > 0 && left <= 75 * 60e3) {
    once(`maint:${m.start}`, {
      title: `⚠ まもなくメンテナンス(あと約${span(left, false)})`,
      description: `**${fmtDate(m.start)} ${fmtTime(m.start)}〜${fmtTime(m.end)}頃**\n${link(m.title, m.url)}\n\nログアウトの準備を。マーケットの出品やリテイナーの回収はお早めに。`,
      color: COLOR.warn,
    });
  }
}

/* ---------- ハウジング最終日(夜のリマインド) ---------- */
const hz = housingAt(now);
const lastDay = hz.end - now <= D;
if (lastDay && p.h >= EVENING_HOUR) {
  once(`house-eve:${hz.start}`, hz.kind === "entry"
    ? { title: "🏠 ハウジング抽選の応募は今日まで", description: "応募する人は今日中に。", color: COLOR.warn }
    : { title: "🏠 ハウジング抽選の結果発表は今日が最終日", description: "当選していたら今日中に購入手続きを(期限を過ぎると権利がなくなります)。", color: COLOR.warn });
}

/* ---------- 今日のまとめ ---------- */
if (p.h >= SUMMARY_HOUR) {
  const lines = [];
  // メンテ
  const mt = gameMaint.filter(m => m.end > now && m.start < today + 3 * D);
  lines.push("**■ メンテナンス**");
  if (mt.length) for (const m of mt) lines.push(`・${fmtDate(m.start)} ${fmtTime(m.start)}〜${fmtTime(m.end)}頃 ${link(m.title, m.url)}`);
  else lines.push("・3日以内の予定なし");
  // ハウジング
  lines.push("", "**■ ハウジング抽選**");
  lines.push(`・${hz.name} ${hz.day}/${hz.total}日目(${fmtDate(hz.start)}〜${fmtDate(hz.end - 1)})`);
  if (lastDay) lines.push(hz.kind === "entry" ? "・**応募は今日まで**" : "・**結果発表の最終日。当選者は今日中に購入を**");
  // FC予定
  const fcToday = expandFcEvents(fc.events, today, today + 2 * D);
  lines.push("", "**■ FCの予定(今日・明日)**");
  if (fcToday.length) for (const e of fcToday) lines.push(`・${fmtDate(e.start)} ${e.allDay ? "" : fmtTime(e.start) + " "}${e.title}${e.sample ? "(例)" : ""}${e.place ? ` @${e.place}` : ""}`);
  else lines.push("・なし");
  // 公式イベント(今日始まる/もうすぐ終わる)
  const evs = lode.events.filter(e => !e.open && e.start !== null).flatMap(e => {
    const out = [];
    if (e.start >= today && e.start < today + D) out.push(`・今日から:${link(e.title, e.url)}`);
    if (e.end && e.end > now && e.end - now <= 3 * D) out.push(`・まもなく終了(${fmtDate(e.end)}まで):${link(e.title, e.url)}`);
    return out;
  });
  if (evs.length) lines.push("", "**■ 公式イベント**", ...evs.slice(0, 5));
  // 週の予定
  const wk = [];
  if (p.wd === 6) wk.push(`・今夜 21:00 ジャンボくじテンダー抽選`);
  if (p.wd === 2) wk.push(`・今日 17:00 ウィークリーリセット`);
  const fr = fashion(now);
  if (p.wd === 5) wk.push(`・今日 17:00 ファッションチェック採点開始`);
  if (wk.length) lines.push("", "**■ 今日の定期イベント**", ...wk);
  if (SITE) lines.push("", `▶ ${link("FCツールを開く", SITE)}`);
  once(`summary:${today}`, {
    title: `📋 今日のまとめ ${fmtDate(now)}`,
    description: lines.join("\n").slice(0, 4000),
    color: COLOR.info,
    footer: { text: `次のウィークリーまで ${span(nextWeekly(now) - now, false)} / ジャンボくじまで ${span(nextJumbo(now) - now, false)}${fr.judging ? " / ファッションチェック採点中" : ""}` },
  });
}

/* ---------- 送信 ---------- */
if (!posts.length) { console.log("通知なし"); }
for (const embed of posts) {
  if (DRY) { console.log("---- (DRY RUN) ----\n" + JSON.stringify(embed, null, 2)); continue; }
  const r = await fetch(WEBHOOK, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "fortune luck Cat 支援ユニット", embeds: [embed] }),
  });
  if (!r.ok) { console.error(`Discord 送信失敗: HTTP ${r.status}`); process.exitCode = 1; }
}
if (!DRY) await writeFile(STATE, JSON.stringify(state));
