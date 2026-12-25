// 波点音乐 Loon 简化版: 只做不用广告票的任务
// 由青龙脚本 bodian_music_daily.py 的普通奖励逻辑移植: 签到/开宝箱/听歌/吃饭/免费抽奖
// 不含: 视频拆红包、翻卡、广告加码、摇钱树 (需要广告取票模板与私有设备配置)
const NAME = "波点音乐";
const KEY = "bodian_loon_auth_v1";
const HOST = "https://bd-api.kuwo.cn";
const arg = (typeof $argument !== "undefined" && $argument) || {};

function notify(title, body) {
  if (arg.notify === false) return;
  $notification.post(NAME, title, body || "");
}
function load() {
  try { return JSON.parse($persistentStore.read(KEY) || "{}"); } catch (e) { return {}; }
}
function save(v) { $persistentStore.write(JSON.stringify(v), KEY); }
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
function header(headers, name) {
  const ks = Object.keys(headers || {});
  for (let i = 0; i < ks.length; i++) if (ks[i].toLowerCase() === name.toLowerCase()) return String(headers[ks[i]] || "");
  return "";
}
function queryOf(url) {
  const out = {};
  const q = String(url || "").split("?")[1] || "";
  q.split("&").forEach(p => {
    const i = p.indexOf("=");
    if (i > 0) { try { out[decodeURIComponent(p.slice(0, i))] = decodeURIComponent(p.slice(i + 1)); } catch (e) {} }
  });
  return out;
}

// ---- capture ----
if (typeof $request !== "undefined" && $request && $request.url) {
  try {
    const q = queryOf($request.url);
    const cookie = header($request.headers, "Cookie");
    const ck = {};
    cookie.split(";").forEach(p => { const i = p.indexOf("="); if (i > 0) ck[p.slice(0, i).trim()] = p.slice(i + 1).trim(); });
    const uid = q.uid || ck.uid || "";
    const token = q.token || ck.token || ck.h5_token || "";
    const payload = header($request.headers, "payload");
    let kwflag = "";
    try { const b = JSON.parse($request.body || "{}"); if (b && b.kwflag) kwflag = String(b.kwflag); } catch (e) {}
    if (uid && token) {
      const old = load();
      const next = {
        uid: String(uid), token: String(token),
        payload: payload || old.payload || "",
        kwflag: kwflag || old.kwflag || "",
        updatedAt: Date.now()
      };
      if (next.uid !== old.uid || next.token !== old.token || next.payload !== old.payload || next.kwflag !== old.kwflag) {
        save(next);
        notify(old.token ? "CK 已刷新" : "CK 获取成功", "登录态已保存，定时任务将自动执行");
      }
    }
  } catch (e) { console.log("[波点音乐] 捕获失败: " + e); }
  $done({});
} else {
  run().then(() => $done(), e => { notify("任务异常", String(e && e.message || e)); $done(); });
}

// ---- http ----
function req(method, url, headers, body) {
  return new Promise((resolve, reject) => {
    const opts = { url: url, headers: headers || {}, timeout: 20000 };
    if (body !== undefined) opts.body = body;
    const cb = (err, resp, data) => {
      if (err) return reject(new Error(/timeout/i.test(String(err)) ? "请求超时" : String(err).slice(0, 80)));
      let json = {};
      try { json = JSON.parse(data || "{}"); } catch (e) { json = { code: resp && resp.status, msg: String(data || "").slice(0, 120) }; }
      resolve(json);
    };
    if (method === "GET") $httpClient.get(opts, cb); else $httpClient.post(opts, cb);
  });
}
function h5(auth, method, path, extra, body) {
  const now = Date.now();
  const q = { uid: auth.uid, token: auth.token, platform: "ip", _t: String(now), timestamp: String(now) };
  if (extra) Object.keys(extra).forEach(k => q[k] = extra[k]);
  const qs = Object.keys(q).map(k => k + "=" + encodeURIComponent(q[k])).join("&");
  const headers = { payload: auth.payload || "" };
  if (method !== "GET") headers["Content-Type"] = "application/json";
  return req(method, HOST + path + "?" + qs, headers, method === "GET" ? undefined : JSON.stringify(body || {}));
}
function doTask(auth, body) {
  body.kwflag = auth.kwflag || "";
  body.uid = /^\d+$/.test(auth.uid) ? Number(auth.uid) : auth.uid;
  body.platform = "ip";
  body._t = Date.now();
  return h5(auth, "POST", "/api/advert/earning/h5/doTask", null, body);
}
function taskInfo(auth, taskType) {
  return h5(auth, "GET", "/api/advert/earning/h5/task/info", { taskType: taskType });
}

// ---- md5 (for listen report sign) ----
function md5(input) {
  function rl(n, c) { return (n << c) | (n >>> (32 - c)); }
  function add(x, y) { const l = (x & 0xffff) + (y & 0xffff); const m = (x >> 16) + (y >> 16) + (l >> 16); return (m << 16) | (l & 0xffff); }
  const S = [7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22,5,9,14,20,5,9,14,20,5,9,14,20,5,9,14,20,4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23,6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21];
  const K = [];
  for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296);
  const bytes = [];
  const str = unescape(encodeURIComponent(input));
  for (let i = 0; i < str.length; i++) bytes.push(str.charCodeAt(i));
  const bitLen = bytes.length * 8;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  for (let i = 0; i < 8; i++) bytes.push(Math.floor(bitLen / Math.pow(2, 8 * i)) & 0xff);
  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  for (let off = 0; off < bytes.length; off += 64) {
    const M = [];
    for (let j = 0; j < 16; j++) M[j] = bytes[off + j * 4] | (bytes[off + j * 4 + 1] << 8) | (bytes[off + j * 4 + 2] << 16) | (bytes[off + j * 4 + 3] << 24);
    let A = a0, B = b0, C = c0, D = d0;
    for (let i = 0; i < 64; i++) {
      let F, g;
      if (i < 16) { F = (B & C) | (~B & D); g = i; }
      else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
      else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
      else { F = C ^ (B | ~D); g = (7 * i) % 16; }
      const tmp = D; D = C; C = B;
      B = add(B, rl(add(add(A, F), add(K[i], M[g])), S[i]));
      A = tmp;
    }
    a0 = add(a0, A); b0 = add(b0, B); c0 = add(c0, C); d0 = add(d0, D);
  }
  function hex(n) { let s = ""; for (let i = 0; i < 4; i++) { const b = (n >> (i * 8)) & 0xff; s += (b < 16 ? "0" : "") + b.toString(16); } return s; }
  return hex(a0) + hex(b0) + hex(c0) + hex(d0);
}

// ---- base64 helpers (payload derive) ----
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function b64decode(s) {
  s = String(s || "").replace(/[^A-Za-z0-9+/=]/g, "");
  const out = [];
  for (let i = 0; i < s.length; i += 4) {
    const a = B64.indexOf(s[i]), b = B64.indexOf(s[i + 1]);
    const c = s[i + 2] === "=" ? -1 : B64.indexOf(s[i + 2]);
    const d = s[i + 3] === "=" ? -1 : B64.indexOf(s[i + 3]);
    out.push(((a << 2) | (b >> 4)) & 0xff);
    if (c >= 0) out.push((((b & 15) << 4) | (c >> 2)) & 0xff);
    if (d >= 0) out.push((((c & 3) << 6) | d) & 0xff);
  }
  return out;
}
function b64encode(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i], b = i + 1 < bytes.length ? bytes[i + 1] : 0, c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    s += B64[a >> 2] + B64[((a & 3) << 4) | (b >> 4)];
    s += i + 1 < bytes.length ? B64[((b & 15) << 2) | (c >> 6)] : "=";
    s += i + 2 < bytes.length ? B64[c & 63] : "=";
  }
  return s;
}
function appPayload(auth) {
  try {
    const key = "bd2025@";
    const raw = b64decode(auth.payload);
    const text = raw.map((c, i) => String.fromCharCode(c ^ key.charCodeAt(i % key.length))).join("");
    const j = JSON.parse(text);
    const app = { devId: j.devid || j.devId, ver: j.ver || "6.0.8", plat: j.platform || "ip", net: j.net || "wifi", channel: j.channel || "appstore", qimei36: j.qimei36, ultraHD: 1, h265supported: 1, svrVer: j.svrVer || 25, currentOsVersion: 16 };
    const s = JSON.stringify(app);
    const bytes = [];
    for (let i = 0; i < s.length; i++) bytes.push(s.charCodeAt(i) ^ key.charCodeAt(i % key.length));
    return b64encode(bytes);
  } catch (e) { return ""; }
}
async function listenReport(auth, iid) {
  const ap = appPayload(auth);
  if (!ap) return { code: -1, msg: "payload 无法派生" };
  const path = "/api/advert/earning/app/listen/report";
  const ts = String(Date.now());
  const params = [["uid", auth.uid], ["token", auth.token], ["timestamp", ts], ["id", String(iid)]];
  const canon = params.map(p => p[0] + p[1]).join("");
  const sign = md5("kuwotest" + canon.split("").sort().join("") + path);
  params.push(["sign", sign]);
  const url = HOST + path + "?" + params.map(p => p[0] + "=" + encodeURIComponent(p[1])).join("&");
  return req("GET", url, { payload: ap, "user-agent": "Dart/3.11 (dart:io)", "api-ver": "application/json", "content-type": "application/json" }, "null");
}

// ---- tasks (ordinary rewards only, no ad token) ----
async function run() {
  const auth = load();
  if (!auth.uid || !auth.token) { notify("尚未获取 CK", "请打开波点音乐 App 进入赚金币页一次，自动捕获登录态"); return; }
  const wanted = String(arg.tasks || "sign,floatBox,listen,dine,lottery").split(",").map(s => s.trim());
  const lines = [];
  let gained = 0;
  const cooldown = async () => sleep(3000 + Math.random() * 2000);

  async function balance() {
    try {
      const h = await h5(auth, "GET", "/api/advert/earning/h5/home", { refresh: "1" });
      const d = (h && h.data) || {};
      return d.userInfo && d.userInfo.balance;
    } catch (e) { return undefined; }
  }
  const bal0 = await balance();

  if (wanted.indexOf("sign") >= 0) {
    try {
      const j = await taskInfo(auth, "sign");
      const info = (j && j.data) || {};
      const arr = info.list || [];
      const today = Number(info.todayOfCycle || 1);
      const target = arr.filter(x => Number(x.stage) === today)[0];
      if (!target) lines.push("签到：未找到今日档位");
      else if (String(target.status) === "4") lines.push("签到：今日已完成");
      else {
        const r = await doTask(auth, { taskType: "sign", isExt: false, isTest: false, id: target.id, mergedAward: false, token: "", rewardType: 0 });
        if (r.code === 200) { const g = Number((r.data || {}).gold || 0); gained += g; lines.push("签到：成功" + (g ? " +" + g : "")); await cooldown(); }
        else lines.push("签到：" + (r.msg || r.code));
      }
    } catch (e) { lines.push("签到异常：" + e.message); }
  }

  if (wanted.indexOf("floatBox") >= 0) {
    try {
      const r = await doTask(auth, { isTest: false, taskType: "floatBox", id: 0, rewardType: 0 });
      if (r.code === 200) { const g = Number((r.data || {}).gold || 0); gained += g; lines.push("开宝箱：+" + g); await cooldown(); }
      else lines.push("开宝箱：" + (r.msg || "冷却中"));
    } catch (e) { lines.push("开宝箱异常：" + e.message); }
  }

  if (wanted.indexOf("listen") >= 0) {
    try {
      const j = await taskInfo(auth, "listen");
      const info = (j && j.data) || {};
      let claimed = 0;
      for (const it of (info.list || [])) {
        if (String(it.status) === "4") continue;
        if (String(it.status) === "2") {
          const rr = await listenReport(auth, it.id);
          if (rr.code !== 200) { lines.push("听歌上报失败：" + (rr.msg || rr.code)); break; }
          await sleep(2500);
        }
        const r = await doTask(auth, { taskType: "listen", id: it.id, type: "listen", token: "", rewardType: 0, isTest: false, isExt: false });
        if (r.code === 200) { claimed++; gained += Number((r.data || {}).gold || 0); await cooldown(); }
      }
      lines.push("听歌：新领 " + claimed + " 档");
    } catch (e) { lines.push("听歌异常：" + e.message); }
  }

  if (wanted.indexOf("dine") >= 0) {
    try {
      const j = await taskInfo(auth, "dineEarnMoney");
      const info = (j && j.data) || {};
      const groups = [["dineCheckIn", info.list || []], ["conDine", info.conRewardTaskItems || []]];
      let claimed = 0;
      for (const pair of groups) {
        for (const it of pair[1]) {
          if (String(it.status) !== "3") continue; // 3=可普通领取; 5=错过饭点需广告补领, 简化版跳过
          const r = await doTask(auth, { taskType: "dineEarnMoney", subTaskType: pair[0], id: it.id, rewardType: 0, isTest: false, isExt: false, token: "" });
          if (r.code === 200) { claimed++; gained += Number((r.data || {}).gold || 0); await cooldown(); }
        }
      }
      lines.push("吃饭：新领 " + claimed + " 次" + (info.currentMealName ? "（" + info.currentMealName + "）" : ""));
    } catch (e) { lines.push("吃饭异常：" + e.message); }
  }

  if (wanted.indexOf("lottery") >= 0) {
    try {
      let j = await taskInfo(auth, "dailyLottery");
      let info = (j && j.data) || {};
      let free = 0;
      while (info.code === "free" && Number(info.ulotterynums || 0) > 0 && free < 5) {
        const now = Date.now();
        const b = { taskType: "dailyLottery", token: "", type: "free", rewardType: 0, isExt: false, isTest: false, id: 0, uid: auth.uid, platform: "ip", _t: now, kwflag: auth.kwflag || "" };
        const r = await h5(auth, "POST", "/api/advert/earning/h5/doTask", null, b);
        if (!(r.code === 200 && r.msg === "success")) break;
        free++; gained += Number((r.data || {}).gold || 0);
        await cooldown();
        j = await taskInfo(auth, "dailyLottery");
        info = (j && j.data) || {};
      }
      lines.push("抽奖：免费抽 " + free + " 次" + (Number(info.ulotterynums || 0) > 0 ? "，剩余需看广告（简化版跳过）" : ""));
    } catch (e) { lines.push("抽奖异常：" + e.message); }
  }

  const bal1 = await balance();
  if (bal0 !== undefined && bal1 !== undefined) lines.push("余额：" + bal0 + " → " + bal1);
  else if (gained) lines.push("本轮金币：+" + gained);
  notify(gained > 0 ? "任务完成 +" + gained + " 金币" : "任务完成", lines.join("\n"));
}
