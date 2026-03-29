/**
 * 麻雀界隈・雀魂界隈・Mリーグ界隈に自動いいね＆リプライ
 */
const { TwitterApi } = require("twitter-api-v2");
const dotenv = require("dotenv");
const fs = require("fs");
const path = require("path");

dotenv.config({ path: path.join(__dirname, "../.env"), quiet: true });

const client = new TwitterApi({
  appKey:       process.env.TWITTER_API_KEY,
  appSecret:    process.env.TWITTER_API_SECRET,
  accessToken:  process.env.TWITTER_ACCESS_TOKEN,
  accessSecret: process.env.TWITTER_ACCESS_SECRET,
});

const LOG_FILE = path.join(__dirname, "../engage_log.json");
const MAX_LIKES_PER_RUN   = 10;
const MAX_REPLIES_PER_RUN = 3;

// ── 検索クエリ ────────────────────────────────────────────────────────────────
const SEARCH_QUERIES = [
  "#雀魂 -is:retweet lang:ja",
  "#Mリーグ -is:retweet lang:ja",
  "#麻雀 -is:retweet lang:ja",
  "#麻雀強くなりたい -is:retweet lang:ja",
  "#段位戦 -is:retweet lang:ja",
];

// ── リプライテンプレート（キャラ一致） ───────────────────────────────────────
const REPLY_TEMPLATES = {
  // 負け・失点系のツイートへ
  losing: [
    "感覚で打ってへん？俺も同じで3年50万溶かした。EV計算始めてから変わったで。",
    "その負け、運やなくて判断ミスの積み重ねかもしれへん。牌譜でEV確認してみ。",
    "連敗してるとき一番大事なのはメンタルより判断の精度や。数字で見ると見えてくるで。",
  ],
  // リーチ・何切る系
  riichi: [
    "その局面、EV計算したら答え一発で出るやつや。感覚より先に数字が正解を知ってる。",
    "リーチかダマか迷ったとき、5200以上の手なら基本リーチ有利やで。",
    "判断に迷うのは感覚で考えてるから。EV出したら迷わんくなるで。",
  ],
  // 麻雀上達・勉強系
  study: [
    "上達の最速ルートは牌譜解析やで。俺は最初、判断の6割が間違いやってわかった。",
    "感覚を磨くより感覚を捨てるほうが早く強くなれる。それが俺の3年の結論や。",
    "EV思考を身につけたら負けても悔しくなくなる。判断が正しければ結果は後からついてくる。",
  ],
  // Mリーグ・プロ系
  mleague: [
    "プロが強いのは感覚じゃなくて理論があるから。俺らも理論で打てる。",
    "Mリーグ見てると「なぜその選択か」が全部説明できる。感覚と理論の差がそこに出てる。",
  ],
  // 段位・雀魂系
  rank: [
    "段位上がらへんのは才能やなくて判断精度の問題や。正しい判断の回数を増やすだけ。",
    "雀豪→雀聖の壁は放銃率1〜2%の差や。根拠ある守備を身につけると変わるで。",
  ],
  // 汎用
  general: [
    "感覚より先に数字が正解を知ってる。それがEV思考や。",
    "麻雀で大事なのは結果じゃなくて判断の質や。正しい判断を積み重ねれば結果はついてくる。",
    "俺も昔は感覚信者やった。数字に切り替えてから変わった。",
  ],
};

// ── ログ管理 ─────────────────────────────────────────────────────────────────
function loadLog() {
  if (fs.existsSync(LOG_FILE)) {
    try { return JSON.parse(fs.readFileSync(LOG_FILE, "utf-8")); }
    catch { return { liked: [], replied: [] }; }
  }
  return { liked: [], replied: [] };
}

function saveLog(log) {
  // 直近1000件だけ保持
  log.liked   = log.liked.slice(-1000);
  log.replied = log.replied.slice(-500);
  fs.writeFileSync(LOG_FILE, JSON.stringify(log, null, 2), "utf-8");
}

// ── キーワード判定 ────────────────────────────────────────────────────────────
function classifyTweet(text) {
  const t = text.toLowerCase();
  if (/負け|放銃|ロン|振り込|マイナス|連敗|ラス/.test(t))  return "losing";
  if (/リーチ|何切る|ダマ|立直/.test(t))                    return "riichi";
  if (/上達|勉強|強くなり|練習|牌譜/.test(t))               return "study";
  if (/mリーグ|mleague|プロ/.test(t))                       return "mleague";
  if (/段位|雀聖|雀豪|魂天|雀魂/.test(t))                   return "rank";
  return "general";
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

// ── メイン ────────────────────────────────────────────────────────────────────
async function main() {
  const log = loadLog();
  const me  = await client.v2.me();
  const myId = me.data.id;

  let likeCount  = 0;
  let replyCount = 0;

  // クエリをランダムに1つ選んで検索
  const query = pickRandom(SEARCH_QUERIES);
  console.log(`[SEARCH] ${query}`);

  let tweets;
  try {
    const resp = await client.v2.search(query, {
      max_results: 20,
      "tweet.fields": ["author_id", "text", "created_at"],
    });
    tweets = resp.data?.data || [];
  } catch (err) {
    console.error(`[ERR] Search failed: ${err.message}`);
    return;
  }

  if (!tweets.length) {
    console.log("[INFO] No tweets found");
    return;
  }

  for (const tweet of tweets) {
    // 自分のツイートはスキップ
    if (tweet.author_id === myId) continue;

    // ── いいね ──────────────────────────────────────────────────────────────
    if (likeCount < MAX_LIKES_PER_RUN && !log.liked.includes(tweet.id)) {
      try {
        await client.v2.like(myId, tweet.id);
        log.liked.push(tweet.id);
        likeCount++;
        console.log(`[LIKE] ${tweet.id} | ${tweet.text.substring(0, 40)}...`);
        await sleep(1500);
      } catch (err) {
        console.log(`[LIKE-SKIP] ${err.message}`);
      }
    }

    // ── リプライ ─────────────────────────────────────────────────────────────
    if (replyCount < MAX_REPLIES_PER_RUN && !log.replied.includes(tweet.id)) {
      const category = classifyTweet(tweet.text);
      const templates = REPLY_TEMPLATES[category] || REPLY_TEMPLATES.general;
      const replyText = pickRandom(templates);

      try {
        await client.v2.reply(replyText, tweet.id);
        log.replied.push(tweet.id);
        replyCount++;
        console.log(`[REPLY/${category}] ${tweet.id}`);
        console.log(`  → ${replyText.substring(0, 50)}...`);
        await sleep(3000);
      } catch (err) {
        console.log(`[REPLY-SKIP] ${err.message}`);
      }
    }

    if (likeCount >= MAX_LIKES_PER_RUN && replyCount >= MAX_REPLIES_PER_RUN) break;
  }

  saveLog(log);
  console.log(`[DONE] likes=${likeCount} replies=${replyCount}`);
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

main().catch(err => {
  console.error("[FATAL]", err.message);
  process.exit(1);
});
