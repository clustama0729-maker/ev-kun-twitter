const { TwitterApi } = require("twitter-api-v2");
const dotenv = require("dotenv");
const fs = require("fs");
const path = require("path");

dotenv.config({ path: path.join(__dirname, ".env") });

const client = new TwitterApi({
  appKey: process.env.TWITTER_API_KEY,
  appSecret: process.env.TWITTER_API_SECRET,
  accessToken: process.env.TWITTER_ACCESS_TOKEN,
  accessSecret: process.env.TWITTER_ACCESS_SECRET,
});

const tweetsFile = path.join(__dirname, "content", "tweets.json");
const logFile = path.join(__dirname, "post_log.json");

function loadTweets() {
  return JSON.parse(fs.readFileSync(tweetsFile, "utf-8"));
}

function loadLog() {
  if (fs.existsSync(logFile)) {
    return JSON.parse(fs.readFileSync(logFile, "utf-8"));
  }
  return [];
}

function saveLog(log) {
  fs.writeFileSync(logFile, JSON.stringify(log, null, 2), "utf-8");
}

function getTodayStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getTimeSlot() {
  const hour = new Date().getHours();
  if (hour < 11) return "morning";
  if (hour < 17) return "noon";
  return "evening";
}

async function postTweet(text) {
  try {
    const result = await client.v2.tweet(text);
    console.log(`[OK] Tweet posted: ${result.data.id}`);
    console.log(`     Text: ${text.substring(0, 60)}...`);
    return { success: true, id: result.data.id };
  } catch (err) {
    console.error(`[ERROR] Failed to post tweet:`, err.message);
    if (err.data) {
      console.error(`        Details:`, JSON.stringify(err.data));
    }
    return { success: false, error: err.message };
  }
}

async function postScheduled() {
  const today = getTodayStr();
  const slot = getTimeSlot();
  const tweets = loadTweets();
  const log = loadLog();

  // 今日のツイートデータを探す
  const todayTweet = tweets.find((t) => t.date === today);

  if (!todayTweet) {
    // 日付が一致しない場合、day番号で計算
    const startDate = new Date(tweets[0].date);
    const now = new Date(today);
    const diffDays = Math.floor((now - startDate) / (1000 * 60 * 60 * 24));
    const dayIndex = diffDays % tweets.length;

    if (dayIndex < 0 || dayIndex >= tweets.length) {
      console.log(`[SKIP] No tweet found for ${today}`);
      return;
    }

    const tweet = tweets[dayIndex];
    const content = tweet[slot];

    if (!content) {
      console.log(`[SKIP] No ${slot} tweet for day ${tweet.day}`);
      return;
    }

    // 既に投稿済みか確認
    const alreadyPosted = log.some(
      (l) => l.date === today && l.slot === slot
    );
    if (alreadyPosted) {
      console.log(`[SKIP] Already posted ${slot} tweet for ${today}`);
      return;
    }

    const result = await postTweet(content.text);
    if (result.success) {
      log.push({
        date: today,
        slot,
        day: tweet.day,
        theme: tweet.theme,
        result,
        timestamp: new Date().toISOString(),
      });
      saveLog(log);
    }
    return;
  }

  const content = todayTweet[slot];
  if (!content) {
    console.log(`[SKIP] No ${slot} tweet for ${today}`);
    return;
  }

  // 既に投稿済みか確認
  const alreadyPosted = log.some(
    (l) => l.date === today && l.slot === slot
  );
  if (alreadyPosted) {
    console.log(`[SKIP] Already posted ${slot} tweet for ${today}`);
    return;
  }

  const result = await postTweet(content.text);
  if (result.success) {
    log.push({
      date: today,
      slot,
      day: todayTweet.day,
      theme: todayTweet.theme,
      result,
      timestamp: new Date().toISOString(),
    });
    saveLog(log);
  }
}

// コマンドライン引数で動作を切り替え
const args = process.argv.slice(2);

if (args[0] === "now") {
  // 現在の時間帯のツイートを投稿
  postScheduled();
} else if (args[0] === "slot" && args[1]) {
  // 指定した時間帯のツイートを投稿
  const originalGetTimeSlot = getTimeSlot;
  const slot = args[1]; // morning, noon, evening
  async function postSpecificSlot() {
    const today = getTodayStr();
    const tweets = loadTweets();
    const log = loadLog();

    const todayTweet = tweets.find((t) => t.date === today);
    if (!todayTweet) {
      // day番号で計算
      const startDate = new Date(tweets[0].date);
      const now = new Date(today);
      const diffDays = Math.floor((now - startDate) / (1000 * 60 * 60 * 24));
      const dayIndex = diffDays % tweets.length;
      const tweet = tweets[dayIndex >= 0 ? dayIndex : 0];
      const content = tweet[slot];
      if (!content) {
        console.log(`[SKIP] No ${slot} tweet`);
        return;
      }
      const alreadyPosted = log.some(
        (l) => l.date === today && l.slot === slot
      );
      if (alreadyPosted) {
        console.log(`[SKIP] Already posted`);
        return;
      }
      const result = await postTweet(content.text);
      if (result.success) {
        log.push({
          date: today,
          slot,
          day: tweet.day,
          result,
          timestamp: new Date().toISOString(),
        });
        saveLog(log);
      }
      return;
    }

    const content = todayTweet[slot];
    if (!content) {
      console.log(`[SKIP] No ${slot} tweet for ${today}`);
      return;
    }
    const alreadyPosted = log.some(
      (l) => l.date === today && l.slot === slot
    );
    if (alreadyPosted) {
      console.log(`[SKIP] Already posted`);
      return;
    }
    const result = await postTweet(content.text);
    if (result.success) {
      log.push({
        date: today,
        slot,
        day: todayTweet.day,
        theme: todayTweet.theme,
        result,
        timestamp: new Date().toISOString(),
      });
      saveLog(log);
    }
  }
  postSpecificSlot();
} else if (args[0] === "test") {
  // API接続テスト
  async function testConnection() {
    try {
      const me = await client.v2.me();
      console.log(`[OK] Connected as: @${me.data.username} (${me.data.name})`);
    } catch (err) {
      console.error(`[ERROR] Connection failed:`, err.message);
      if (err.data) {
        console.error(`        Details:`, JSON.stringify(err.data));
      }
    }
  }
  testConnection();
} else if (args[0] === "preview") {
  // 今日のツイートをプレビュー（投稿はしない）
  const today = getTodayStr();
  const tweets = loadTweets();
  const todayTweet = tweets.find((t) => t.date === today);

  if (todayTweet) {
    console.log(`=== ${today} (Day ${todayTweet.day}: ${todayTweet.theme}) ===\n`);
    for (const slot of ["morning", "noon", "evening"]) {
      if (todayTweet[slot]) {
        console.log(`--- ${slot} (${todayTweet[slot].time}) ---`);
        console.log(todayTweet[slot].text);
        console.log(`(${todayTweet[slot].text.length} chars)\n`);
      }
    }
  } else {
    console.log(`No tweet data for ${today}`);
    // Day番号で表示
    const startDate = new Date(tweets[0].date);
    const now = new Date(today);
    const diffDays = Math.floor((now - startDate) / (1000 * 60 * 60 * 24));
    const dayIndex = diffDays % tweets.length;
    const tweet = tweets[dayIndex >= 0 ? dayIndex : 0];
    console.log(`Using Day ${tweet.day} (${tweet.theme}):\n`);
    for (const slot of ["morning", "noon", "evening"]) {
      if (tweet[slot]) {
        console.log(`--- ${slot} (${tweet[slot].time}) ---`);
        console.log(tweet[slot].text);
        console.log(`(${tweet[slot].text.length} chars)\n`);
      }
    }
  }
} else {
  console.log(`
EV君 Twitter Bot
================

Usage:
  node post.js test      - API接続テスト
  node post.js preview   - 今日のツイートをプレビュー
  node post.js now       - 現在の時間帯のツイートを投稿
  node post.js slot morning|noon|evening - 指定時間帯を投稿
`);
}
