/**
 * 毎日30ツイート分のスケジュールを動的生成する
 * tweets-pool.json のテンプレートからランダムに選んで組み合わせる
 */
const fs = require("fs");
const path = require("path");

const poolFile = path.join(__dirname, "../content/tweets-pool.json");
const outputFile = path.join(__dirname, "../content/today.json");

function getTodayStr() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}`;
}

// 今日のスロット番号 (0〜29) を環境変数 SLOT から取得
function getSlot() {
  return parseInt(process.env.SLOT || "0", 10);
}

function seededRandom(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) & 0xffffffff;
    return (s >>> 0) / 0xffffffff;
  };
}

function pickRandom(arr, rng) {
  return arr[Math.floor(rng() * arr.length)];
}

function main() {
  const pool = JSON.parse(fs.readFileSync(poolFile, "utf-8"));
  const today = getTodayStr();
  const slot = getSlot();

  // 今日の日付をシードにして再現性のあるランダム選択
  const dateSeed = today.split("-").reduce((acc, n) => acc * 100 + parseInt(n), 0);
  const rng = seededRandom(dateSeed + slot);

  // スロットの時間 (1日30投稿 = 48分間隔、7:00スタート)
  const startHour = 7 * 60; // 7:00 in minutes
  const intervalMin = 48;
  const totalMin = startHour + slot * intervalMin;
  const hour = Math.floor(totalMin / 60) % 24;
  const min = totalMin % 60;
  const timeStr = `${String(hour).padStart(2,"0")}:${String(min).padStart(2,"0")}`;

  // スロット番号でカテゴリを決定
  const categories = [
    "quiz","quiz","quiz","quiz",           // 0-3:  何切る問題
    "answer","answer","answer",            // 4-6:  解答・解説
    "tips","tips","tips","tips","tips",    // 7-11: 麻雀Tips
    "ev_concept","ev_concept","ev_concept",// 12-14: EV概念解説
    "data","data","data",                  // 15-17: データ・統計
    "dev","dev","dev",                     // 18-20: 開発日記
    "app_promo","app_promo",               // 21-22: アプリ紹介
    "humor","humor","humor",               // 23-25: ユーモア
    "engagement","engagement","engagement","engagement", // 26-29: エンゲージメント
  ];

  const category = categories[slot % categories.length];
  const tweets = pool[category];

  if (!tweets || tweets.length === 0) {
    console.error(`No tweets for category: ${category}`);
    process.exit(1);
  }

  const tweet = pickRandom(tweets, rng);
  // 変数置換
  const text = tweet
    .replace("{DATE}", today)
    .replace("{SLOT}", slot + 1)
    .replace("{TIME}", timeStr);

  console.log(text);
}

main();
