// 快手招财鸭 Loon 版: 借 App 捕获的签名模板自动签到/喂食/领奖/收饲料
const NAME = "快手招财鸭";
const KEY = "ks_loon_cookie_v1";
const UA = "Mozilla/5.0 (iPad; CPU OS 16_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 ksNebula/14.10.30.4489";
const API = "https://nebula.kuaishou.com/rest/n/encourage/game/luckyDuck/";
const arg = (typeof $argument !== "undefined" && $argument) || {};
function notify(t,b){ if(arg.notify!==false) $notification.post(NAME,t,b||""); }
function load(k){ try{return JSON.parse($persistentStore.read(k)||"{}");}catch(e){return {};} }
function sleep(ms){ return new Promise(r=>setTimeout(r,ms)); }
run().then(()=>$done(),e=>{notify("任务异常",String(e&&e.message||e).slice(0,120));$done();});
function req(method, url, headers, body) {
  return new Promise((resolve, reject) => {
    const opts = { url: url, headers: headers, timeout: 20000 };
    if (body !== undefined && body !== "") opts.body = body;
    const cb = (err, resp, data) => {
      if (err) return reject(new Error(/timeout/i.test(String(err)) ? "请求超时" : String(err).slice(0, 80)));
      let json = null;
      try { json = JSON.parse(data || ""); } catch (e) {}
      resolve(json || {});
    };
    if (method === "GET") $httpClient.get(opts, cb); else $httpClient.post(opts, cb);
  });
}
async function run() {
  const st = load(KEY);
  if (!st.cookie) { notify("尚未获取 CK", "请先用快手极速版插件捕获登录态"); return; }
  const tpl = load("ksduck_templates_v1");
  const read = (path) => req("GET", API + path, { Cookie: st.cookie, "User-Agent": UA });
  const replay = async (key) => {
    const t = tpl[key];
    if (!t) return null;
    return req(t.method, t.url, t.headers, t.body);
  };
  const lines = [];
  const missing = [];

  // 签到
  const sign = await replay("signIn/report");
  if (sign) {
    if (sign.result === 1) lines.push("签到成功 +" + ((sign.data && sign.data.amount) || 0));
    else if (sign.result === 102802) lines.push("签到：今日已签");
    else if (sign.result === 50) missing.push("签到签名过期，进招财鸭点一次签到刷新");
    else lines.push("签到未成：" + (sign.error_msg || sign.result));
    await sleep(800);
  } else missing.push("签到模板未捕获，进招财鸭签到一次");

  // 收饲料仓 / 饲料雨
  const granary = await replay("collectFeed");
  if (granary && granary.result === 1) lines.push("收饲料仓成功");
  const rain = await replay("collectFeedRain");
  if (rain && rain.result === 1) lines.push("领饲料雨成功");


  // 赚饲料任务领奖 (已完成可领的)
  try {
    const tl = await read("getTaskList");
    const tasks = (tl.data && tl.data.tasks) || [];
    for (const t of tasks) {
      if (t.taskStatus !== "TASK_COMPLETED") continue;
      const r = await replay("taskReward:" + t.taskId);
      if (r && r.result === 1) lines.push("领奖「" + t.title + "」成功");
      else if (!r) missing.push("「" + t.title + "」可领奖，进招财鸭领一次刷新模板");
      await sleep(600);
    }
  } catch (e) {}

  // 喂食循环
  let status = await read("statusRefresh");
  let fd = status.data || {};
  let fed = 0;
  if (tpl["feed"]) {
    for (let i = 0; i < 8; i++) {
      if (!(fd.feedAmount >= 100) || !(fd.awardFeedingRemainingTimes > 0)) break;
      const r = await replay("feed");
      if (r.result === 1) { fed++; }
      else if (r.result === 50) { missing.push("喂食签名过期，进招财鸭喂一次刷新"); break; }
      else { lines.push("喂食未成：" + (r.error_msg || r.result)); break; }
      await sleep(2500);
      status = await read("statusRefresh");
      fd = status.data || {};
    }
  } else if (fd.feedAmount >= 100 && fd.awardFeedingRemainingTimes > 0) missing.push("喂食模板未捕获，进招财鸭喂一次");
  if (fed) lines.push("自动喂食 " + fed + " 次");

  // 心情任务领奖 (逐个模板)
  try {
    const atl = await read("activenessTaskList");
    const tasks = (atl.data && atl.data.tasks) || [];
    for (const t of tasks) {
      if (t.status === 2) continue;
      const r = await replay("activenessTaskReport:" + t.taskId);
      if (r && r.result === 1 && r.data && r.data.success) lines.push("领奖「" + t.title + "」+" + (r.data.activenessAmount || t.rewardAmount));
      await sleep(600);
    }
  } catch (e) {}

  status = await read("statusRefresh");
  fd = status.data || {};
  if (fd.feedAmount !== undefined) lines.push("饲料 " + fd.feedAmount + " | 蛋 " + fd.eggAmount + " | 心情 " + fd.activeness + "/100 | 可喂 " + fd.awardFeedingRemainingTimes);
  if (missing.length) lines.push(missing.join("\n"));
  notify("任务完成", lines.join("\n"));
}
