const { TwitterApi } = require("twitter-api-v2");
const dotenv = require("dotenv");
const fs = require("fs");
const path = require("path");

dotenv.config({ path: path.join(__dirname, "../.env") });

const client = new TwitterApi({
  appKey: process.env.TWITTER_API_KEY,
  appSecret: process.env.TWITTER_API_SECRET,
  accessToken: process.env.TWITTER_ACCESS_TOKEN,
  accessSecret: process.env.TWITTER_ACCESS_SECRET,
});

async function post(text) {
  try {
    const result = await client.v2.tweet(text);
    console.log(`[OK] ${result.data.id}`);
    console.log(`     ${text.substring(0, 50)}...`);
    return result.data.id;
  } catch (err) {
    console.error(`[ERR] ${err.message}`);
    if (err.data) console.error(JSON.stringify(err.data));
    return null;
  }
}

async function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

const tweets = [
  `「なんか安全」で切った牌の放銃率が
「なんか危ない」の2倍やった。

俺の感覚、3年間ずっと逆やった。

感覚は「自分が見たいもの」しか見えへん。
数字だけが本当のことを教えてくれる。

#麻雀 #EV君 #雀魂`,

  `正しく打って負けた夜が、
一番成長した夜やった。

「勝った=正解」やと思ってたから
3年間、何も学んでなかった。

正しい判断 × 100回 = 長期プラス。
これだけや。結果は後からついてくる。

#EV思考 #麻雀 #EV君`,

  `3年で50万負けた。全部、感覚のせいや。

「なんか当たりそう」でオリてロン牌4枚。
これを何十回繰り返したかわからん。

AIに計算させたら俺の判断の6割が間違いやった。

感覚は「自分に都合のいい記憶」しか参照せえへん。
これ、麻雀だけじゃなくて人生全部に言えるで。

#EV君 #麻雀 #雀魂`,

  `月100局打って毎回ダマるやつ、
毎月60,000点タダで捨ててるで。

リーチ有利でダマると1手-800点。
100局で-80,000点。

「1回くらいええやろ」の積み重ねがこれや。

正しい1手は、正しい100手になる。

#EV君 #麻雀EV #雀魂`,

  `負けた後に牌譜を見ないやつ、
同じ金額を毎月ドブに捨ててるで。

牌譜は「ミスの記録」や。
見ないのは教科書を捨てて試験を受けるのと同じやで。

俺は最初、判断の6割が間違いやった。
それを知れたのは牌譜を見たからや。

知らないミスは、永遠に直らへん。

#EV君 #麻雀 #牌譜解析`,
];

async function main() {
  const idx = parseInt(process.argv[2] ?? "0", 10);
  if (process.argv[2] === "all") {
    for (let i = 0; i < tweets.length; i++) {
      await post(tweets[i]);
      if (i < tweets.length - 1) await sleep(3000);
    }
  } else {
    await post(tweets[idx]);
  }
}

main();
