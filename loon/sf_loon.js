// 顺丰速运+ Loon 版: 双通道签到 + 积分任务 (由青龙脚本 sf_qinglong.js 移植)
const NAME = "顺丰速运";
const KEY = "sf_loon_auth_v1";
const UCM_HOST = "https://ucmp.sf-express.com";
const MCS_HOST = "https://mcs-mimp-web.sf-express.com";
const UCM_APPID = "wxapp-valid-0328";
const UCM_KEY = "2b08f7f6bf564a1dada1570535fd44ba";
const MCS_TOKEN = "wwesldfs29aniversaryvdld29";
const MCS_SYS = "MCS-MIMP-CORE";
const DEVICE_ID = "4fb7848b-4464-b178";
const WX_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/144.0.0.0 Safari/537.36 MicroMessenger/7.0.20.1781(0x6700143B) NetType/WIFI MiniProgramEnv/Windows WindowsWechat/WMPF WindowsWechat(0x63090a13) UnifiedPCWindowsWechat(0xf2541f37) XWEB/25799";
const BLOCKLIST = ["B0C30EA64EFB4828B6CD7BB6F002E6E5","D66A32227E964E959D19E52004A753F3","D95612AEF0D44FEEBE7157017BDBCB1A","1ED31ACAC5C24A1DAC8660D57701A146","7A9A0EF217074583935DDB3D84C0DF97","5645921EFDAD48DE94950DD5DA6C6231","90D8EC03765A422ABC99F01067479485","A431239561DC456289C3E7C1F421DA12"];
const arg = (typeof $argument !== "undefined" && $argument) || {};
function notify(t,b){ if(arg.notify!==false) $notification.post(NAME,t,b||""); }
function load(){ try{return JSON.parse($persistentStore.read(KEY)||"{}");}catch(e){return {};} }
function save(o){ $persistentStore.write(JSON.stringify(o), KEY); }
function sleep(ms){ return new Promise(r=>setTimeout(r,ms)); }
function header(h,name){ if(!h) return ""; const k=Object.keys(h).find(x=>x.toLowerCase()===name.toLowerCase()); return k?h[k]:""; }
function randomStr(n){ const c="abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"; let o=""; for(let i=0;i<n;i++) o+=c[Math.floor(Math.random()*c.length)]; return o; }

if (typeof $request !== "undefined") {
  // 捕获模式
  try {
    const old = load();
    const next = Object.assign({}, old);
    const suuid = header($request.headers, "suuid");
    if (suuid) next.suuid = suuid;
    const cookie = header($request.headers, "cookie") || "";
    cookie.split(";").forEach(p => {
      const i = p.indexOf("=");
      if (i <= 0) return;
      const k = p.slice(0, i).trim(), v = p.slice(i + 1).trim();
      if (k === "sessionId" || k === "_login_mobile_" || k === "_login_user_id_") next[k] = v;
    });
    if (JSON.stringify(next) !== JSON.stringify(old)) {
      save(next);
      if (next.sessionId && !old.sessionId) notify("CK 获取成功", "登录态已保存，定时任务将自动签到");
      else if (next.suuid && !old.suuid) notify("CK 已补充", "suuid 已保存");
    }
  } catch (e) { console.log("[顺丰] capture err " + e); }
  $done({});
} else {
  run().then(()=>$done(),e=>{notify("任务异常",String(e&&e.message||e).slice(0,120));$done();});
}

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


function req(method, url, headers, body) {
  return new Promise((resolve, reject) => {
    const opts = { url: url, headers: headers, timeout: 20000 };
    if (body !== undefined) opts.body = body;
    const cb = (err, resp, data) => {
      if (err) return reject(new Error(/timeout/i.test(String(err)) ? "请求超时" : String(err).slice(0, 80)));
      let json = {};
      try { json = JSON.parse(data || "{}"); } catch (e) {}
      resolve(json);
    };
    if (method === "GET") $httpClient.get(opts, cb); else $httpClient.post(opts, cb);
  });
}
function mcsHeaders(auth) {
  const ts = String(Date.now());
  let cookie = "sessionId=" + auth.sessionId;
  if (auth._login_user_id_) cookie += "; _login_user_id_=" + auth._login_user_id_;
  if (auth._login_mobile_) cookie += "; _login_mobile_=" + auth._login_mobile_;
  return {
    "User-Agent": WX_UA + " miniProgram/wxd4185d00bf7e08ac",
    Accept: "application/json, text/plain, */*",
    "Content-Type": "application/json",
    syscode: MCS_SYS, timestamp: ts,
    signature: md5("token=" + MCS_TOKEN + "&timestamp=" + ts + "&sysCode=" + MCS_SYS),
    channel: "mypoint", platform: "MINI_PROGRAM",
    Origin: MCS_HOST, Referer: MCS_HOST + "/up-member/newPoints",
    Cookie: cookie
  };
}
function mcs(auth, path, body) {
  return req("POST", MCS_HOST + path, mcsHeaders(auth), JSON.stringify(body || {}));
}
function mcsPost(auth, service, action, body) {
  return mcs(auth, "/mcs-mimp/commonPost/~" + service + "~" + action, body);
}
async function run() {
  const auth = load();
  if (!auth.sessionId) { notify("尚未获取 CK", "请打开顺丰速运+小程序进入积分页一次，自动捕获登录态"); return; }
  const lines = [];
  const probe = await mcs(auth, "/mcs-mimp/ifLogin", {});
  if (String(probe.errorCode) === "100111" || !(probe.success && probe.obj && probe.obj.loginStatus === 1)) {
    notify("登录态失效", "请打开顺丰速运+小程序重新进入积分页刷新 CK");
    return;
  }
  // 通道一签到
  const today = await mcsPost(auth, "memberNonactivity~integralSignV2Service", "getTodaySign", {});
  if (today.obj && today.obj.signed === true) lines.push("签到：今日已签（连续 " + (today.obj.dayCount || 0) + " 天）");
  else {
    const r = await mcsPost(auth, "memberNonactivity~integralSignV2Service", "sign", {});
    if (r.errorCode === "3400002" || /已签到/.test(r.errorMessage || "")) lines.push("签到：今日已签");
    else if (r.success) {
      const o = r.obj || {};
      lines.push("签到成功 +" + (o.awardNum || 0) + "（连续 " + (o.dayCount || 0) + " 天）");
    } else lines.push("签到未成：" + (r.errorMessage || r.errorCode || "未知"));
  }
  await sleep(800);
  // 通道二签到
  const auto = await mcsPost(auth, "memberNonactivity~integralTaskSignPlusService", "automaticSignFetchPackage", { comeFrom: "vioin", channelFrom: "WEIXIN" });
  if (auto.success) {
    const o = auto.obj || {};
    const packets = o.integralTaskSignPackageVOList || [];
    lines.push(packets.length ? "第二通道签到 +" + packets.map(p => p.packetName).filter(Boolean).join("、") : "第二通道：今日已签");
  }
  await sleep(800);
  // 积分任务
  const seen = {};
  const tasks = [];
  let totalPoint = null;
  for (const ct of ["1", "2", "3", "4"]) {
    const r = await mcsPost(auth, "memberNonactivity~integralTaskStrategyService", "queryPointTaskAndSignFromES", { channelType: ct, deviceId: DEVICE_ID });
    if (!(r.success && r.obj)) continue;
    if (totalPoint == null && r.obj.totalPoint != null) totalPoint = r.obj.totalPoint;
    (r.obj.taskTitleLevels || []).forEach(t => {
      if (!t.taskCode || seen[t.taskCode]) return;
      seen[t.taskCode] = 1;
      tasks.push(t);
    });
    await sleep(400);
  }
  let gained = 0, doneCount = 0;
  for (const t of tasks) {
    if (BLOCKLIST.indexOf(t.taskCode) >= 0) continue;
    if (t.status === 3) continue;
    const fr = await mcs(auth, "/mcs-mimp/commonRoutePost/memberEs/taskRecord/finishTask", { taskCode: t.taskCode });
    await sleep(600);
    const fi = await mcsPost(auth, "memberNonactivity~integralTaskStrategyService", "fetchIntegral", {
      strategyId: t.strategyId, taskId: t.taskId, taskCode: t.taskCode, deviceId: DEVICE_ID
    });
    if (fi.success) { gained += (fi.obj && fi.obj.point) || 0; doneCount++; }
    await sleep(600);
  }
  if (doneCount) lines.push("积分任务完成 " + doneCount + " 个 +" + gained + " 分");
  if (totalPoint != null) lines.push("当前积分 " + (totalPoint + gained));
  notify("任务完成", lines.join("\n"));
}
