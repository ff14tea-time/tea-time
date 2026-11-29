// 公式Lodestoneのフィード(ニュース・トピックス)を取得し、data/lodestone.json を書き出す。
// GitHub Actions から定期実行する想定。手元では:
//   node scripts/fetch-lodestone.mjs                     … 公式から取得
//   node scripts/fetch-lodestone.mjs news.xml topics.xml … 保存済みのXMLから生成(テスト用)
import { readFile, writeFile, mkdir } from "node:fs/promises";

const NEWS = "https://jp.finalfantasyxiv.com/lodestone/news/news.xml";
const TOPICS = "https://jp.finalfantasyxiv.com/lodestone/news/topics.xml";
const OUT = new URL("../data/lodestone.json", import.meta.url);

const H = 3600e3, D = 86400e3;
const jst = (y, mo, d, h = 0, mi = 0) => Date.UTC(y, mo - 1, d, h - 9, mi);

const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const unesc = s => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) =>
  e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m);
const htmlText = h => unesc(String(h)
  .replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|h\d|li|div)>/gi, "\n").replace(/<[^>]+>/g, ""));

function parseFeed(xml) {
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => {
    const g = n => { const m = e.match(new RegExp(`<${n}[^>]*>([\\s\\S]*?)</${n}>`)); return m ? unesc(m[1]) : ""; };
    const link = e.match(/<link rel="alternate"[^>]*href="([^"]+)"/);
    const cat = e.match(/<category term="([^"]*)"/);
    return {
      title: g("title").trim(),
      url: link ? unesc(link[1]) : "",
      pub: Date.parse(g("published")) || 0,
      cat: cat ? unesc(cat[1]) : "",
      text: htmlText(g("content") || g("summary")),
    };
  });
}

// メンテナンス: 「日 時：2026年12月1日(火) 15:00より19:00頃まで」形式を読む
function parseMaint(entries, now) {
  const out = [];
  for (const e of entries) {
    if (e.cat !== "メンテナンス") continue;
    const m = e.text.match(/日\s*時[：:]\s*(\d{4})年\s*(\d{1,2})月\s*(\d{1,2})日[^\d\n]*?(\d{1,2}):(\d{2})([\s\S]{0,80})/);
    if (!m) continue;
    const start = jst(+m[1], +m[2], +m[3], +m[4], +m[5]);
    let end = start + 4 * H;
    const em = m[6].match(/より[\s\S]{0,8}?(?:(\d{4})年\s*(\d{1,2})月\s*(\d{1,2})日[^\d\n]*?)?(\d{1,2}):(\d{2})/);
    if (em) {
      const d = em[1] ? jst(+em[1], +em[2], +em[3], +em[4], +em[5]) : jst(+m[1], +m[2], +m[3], +em[4], +em[5]);
      if (d > start) end = d;
    }
    if (end < now - 14 * D) continue;
    // ゲームにログインできなくなるもの(全ワールド/データセンター/ワールド)を区別する
    const game = /ワールド|データセンター/.test(e.title) && !/モグステーション|Lodestone|コンパニオン/.test(e.title);
    out.push({ title: e.title, start, end, url: e.url, game });
  }
  // 同じ枠の「終了時間変更」は後から出た方を優先
  const byKey = new Map();
  for (const m of out.sort((a, b) => a.start - b.start)) {
    const k = (m.game ? "g" : m.title.replace(/[\s(（].*$/, "")) + m.start;
    byKey.set(k, m);
  }
  return [...byKey.values()].sort((a, b) => a.start - b.start);
}

const EVT = /イベント|キャンペーン|開催|開始|スタート|クロスオーバー|ランキング|放送|祭|PLL|シーズン|登場|コラボ|開幕/;
const SKIP = /グッズ|動画|プロデューサーレター|オーケストラ|データセンタートラベル|オプションアイテム|POP UP|自販機|チョコボレースVR|パッチノート/;
function parseEvents(entries, now) {
  const t9 = new Date(now + 9 * H), cy = t9.getUTCFullYear(), cm = t9.getUTCMonth() + 1;
  const yr = (y, mo) => y ? +y : (mo < cm - 6 ? cy + 1 : cy);
  const out = [];
  for (const e of entries) {
    if (!EVT.test(e.title + e.cat) || SKIP.test(e.title)) continue;
    const t = e.text.replace(/\s+/g, " ");
    let start = null, end = null;
    const r = t.match(/(?:(\d{4})年\s*)?(\d{1,2})月\s*(\d{1,2})日(?:\s*[（(][^）)]*[）)])?\s*(?:(\d{1,2}):(\d{2})\s*頃?\s*)?[～〜~]\s*(?:(\d{4})年\s*)?(?:(\d{1,2})月\s*)?(\d{1,2})日(?:\s*[（(][^）)]*[）)])?\s*(?:(\d{1,2}):(\d{2}))?/);
    if (r) {
      const y1 = yr(r[1], +r[2]);
      start = jst(y1, +r[2], +r[3], r[4] ? +r[4] : 0, r[5] ? +r[5] : 0);
      const mo2 = r[7] ? +r[7] : +r[2];
      let y2 = r[6] ? +r[6] : y1; if (!r[6] && mo2 < +r[2]) y2 = y1 + 1;
      end = jst(y2, mo2, +r[8], r[9] ? +r[9] : 23, r[10] ? +r[10] : 59);
      if (end < start) end = null;
    } else {
      const s = e.title.match(/(\d{1,2})月\s*(\d{1,2})日/) || t.match(/(\d{1,2})月\s*(\d{1,2})日/);
      if (s) {
        const tm = e.title.match(/(\d{1,2})月\s*(\d{1,2})日[^)）]*[)）]\s*(\d{1,2}):(\d{2})/);
        start = jst(yr(null, +s[1]), +s[1], +s[2], tm ? +tm[3] : 0, tm ? +tm[4] : 0);
      }
    }
    if (start === null && now - e.pub > 21 * D) continue;
    if ((end ?? (start !== null ? start + D : now + D)) < now - 14 * D) continue;
    out.push({ title: e.title.trim(), start, end, url: e.url, open: start === null });
  }
  return out;
}

async function get(src) {
  if (!/^https?:/.test(src)) return readFile(src, "utf8");
  const r = await fetch(src, { headers: { "user-agent": "fc-tool-feed/1.0" } });
  if (!r.ok) throw new Error(`${src}: HTTP ${r.status}`);
  return r.text();
}

const [newsSrc = NEWS, topicsSrc = TOPICS] = process.argv.slice(2);
const now = Date.now();
const [news, topics] = await Promise.all([get(newsSrc), get(topicsSrc)]);
const ne = parseFeed(news), te = parseFeed(topics);
if (!ne.length || !te.length) { console.error("フィードの解析に失敗しました"); process.exit(1); }

const data = {
  updatedAt: now,
  maintenance: parseMaint(ne, now),
  events: parseEvents(te, now),
};
await mkdir(new URL("../data/", import.meta.url), { recursive: true });
await writeFile(OUT, JSON.stringify(data, null, 2) + "\n");
console.log(`maintenance: ${data.maintenance.length}, events: ${data.events.length}`);
