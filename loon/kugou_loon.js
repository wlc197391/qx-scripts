// 酷狗概念版 Loon 简化版: 签到 / 全任务刷金币 / 提现监控提醒
// 由青龙脚本 kugou_concept_daily.js 移植; 只监控余额与档位并通知, 不自动提交提现, 保留人工确认
const NAME = "酷狗概念版";
const KEY = "kugou_loon_auth_v1";
const HOST = "gateway.kugou.com";
const SALT = "NVPh5oo715z5DIWAeQlhMDsWXXQV4hwt";
const arg = (typeof $argument !== "undefined" && $argument) || {};
function notify(t,b){ if(arg.notify!==false) $notification.post(NAME,t,b||""); }
function notifyOpen(t,b){ if(arg.notify!==false && arg.withdrawNotify!==false) $notification.post(NAME,t,b||"",{openUrl:String(arg.withdrawUrl||"kugouURL://")}); }
function load(){ try{return JSON.parse($persistentStore.read(KEY)||"{}");}catch(e){return {};} }
function save(v){ $persistentStore.write(JSON.stringify(v),KEY); }
function sleep(ms){ return new Promise(r=>setTimeout(r,ms)); }
function queryOf(url){ const out={}; const q=String(url||"").split("?")[1]||""; q.split("&").forEach(p=>{const i=p.indexOf("="); if(i>0){try{out[decodeURIComponent(p.slice(0,i))]=decodeURIComponent(p.slice(i+1));}catch(e){}}}); return out; }
if (typeof $request!=="undefined" && $request && $request.url) {
  try{
    const q=queryOf($request.url);
    if(q.userid && q.token){
      const old=load();
      const next={userid:String(q.userid),token:String(q.token),mid:String(q.mid||old.mid||""),dfid:String(q.dfid||old.dfid||""),updatedAt:Date.now()};
      if(next.userid!==old.userid||next.token!==old.token||next.mid!==old.mid||next.dfid!==old.dfid){
        save(next); notify(old.token?"CK 已刷新":"CK 获取成功","登录态已保存，定时任务将自动执行");
      }
    }
  }catch(e){ console.log("[酷狗概念版] 捕获失败: "+e); }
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

function signWeb(params, bodyStr) {
  const keys = Object.keys(params).filter(k => k !== "signature").sort();
  return md5(SALT + keys.map(k => k + "=" + params[k]).join("") + (bodyStr || "") + SALT);
}
function req(method, url, headers, body) {
  return new Promise((resolve, reject) => {
    const opts = { url: url, headers: headers || {}, timeout: 20000 };
    if (body !== undefined) opts.body = body;
    const cb = (err, resp, data) => {
      if (err) return reject(new Error(/timeout/i.test(String(err)) ? "请求超时" : String(err).slice(0, 80)));
      let json = null;
      try { json = JSON.parse(data || ""); } catch (e) {}
      resolve({ status: resp && resp.status, json: json, text: data || "" });
    };
    if (method === "GET") $httpClient.get(opts, cb); else $httpClient.post(opts, cb);
  });
}
async function run() {
  const acc = load();
  if (!acc.userid || !acc.token) { notify("尚未获取 CK", "请打开酷狗概念版任务中心一次，自动捕获登录态"); return; }
  const withdrawOnly = !arg.tasks;
  const wanted = withdrawOnly ? [] : String(arg.tasks).split(",").map(s => s.trim());
  const lines = [];
  let gain = 0;

  async function call(method, path, extra, body) {
    const params = { srcappid: "2919", clientver: "12530", clienttime: String(Date.now()), mid: acc.mid || "", uuid: acc.mid || "", dfid: acc.dfid || "", appid: "3114", userid: acc.userid, token: acc.token, from: "client" };
    if (extra) Object.keys(extra).forEach(k => params[k] = extra[k]);
    const bodyStr = body ? JSON.stringify(body) : "";
    params.signature = signWeb(params, bodyStr);
    const qs = Object.keys(params).map(k => k + "=" + encodeURIComponent(params[k])).join("&");
    const headers = { "User-Agent": "IPhone-12530-WebACKGetData", "KG-THash": "000000010dc79eac", "KG-Rec": "1", "KG-RC": "1", "KG-RFB": "0", "KG-FAKE": acc.userid, "UNI-UserAgent": "iOS27.2-Phone12530-1008-0-WiFi", Accept: "*/*" };
    if (body) headers["Content-Type"] = "application/json";
    return req(method, "https://" + HOST + path + "?" + qs, headers, body ? bodyStr : undefined);
  }
  const okOf = r => !!(r && r.json && (r.json.errcode === 0 || r.json.status === 1));
  const dataOf = r => (r && r.json && r.json.data) || null;
  const errOf = r => { const j = (r && r.json) || {}; return j.error || j.errmsg || j.msg || ("errcode=" + j.errcode); };
  async function userInfo() {
    const r = await call("GET", "/yutc/youth/v1/user/info", { spec: "31", h5: "1" });
    const d = dataOf(r);
    return { ok: okOf(r), balance: d && d.account ? Number(d.account.balance_coins || 0) : 0, cash: d && d.account ? Number(d.account.cash || 0) : 0, rate: (d && Number(d.coin_rmb_rate)) || 10000, nickname: (d && d.base && d.base.nickname) || "", err: errOf(r) };
  }

  const u0 = await userInfo();
  if (!u0.ok) { notify("登录态失效", u0.err + "，请打开酷狗概念版任务中心重新捕获"); return; }
  lines.push((u0.nickname || "账号") + " 金币 " + u0.balance + "（≈¥" + (u0.balance / u0.rate).toFixed(2) + "）");

  if (wanted.indexOf("sign") >= 0) {
    try {
      const r = await call("GET", "/yutc/youth/v1/task/sign_state", {});
      const list = (dataOf(r) || {}).list || [];
      const today = list.filter(x => Number(x.today) === 1)[0];
      if (!okOf(r)) lines.push("签到状态：" + errOf(r));
      else if (!today) lines.push("签到：未返回今日条目");
      else if (Number(today.state) === 1) lines.push("签到：今日已完成（" + today.award_coins + " 金币）");
      else {
        const sg = await call("POST", "/yutc/youth/v1/task/signon", {}, { code: String(today.code), source: "1" });
        if (okOf(sg)) { const coins = Number(((dataOf(sg) || {}).awards || {}).coins || 0); gain += coins; lines.push("签到：成功 +" + coins); }
        else lines.push("签到未成功：" + errOf(sg));
      }
    } catch (e) { lines.push("签到异常：" + e.message); }
    await sleep(600);
  }

  if (wanted.indexOf("tasks") >= 0) {
    try {
      const r = await call("GET", "/yutc/youth/v1/system/infos", { with_top_cards: "1", spec: "15", channel: "12530", source: "1", appver: "1000", retain_task_count: "0", pagename: "netearn" });
      if (!okOf(r)) lines.push("任务列表：" + errOf(r));
      else {
        const tasks = (dataOf(r) || {}).tasks || [];
        let doneTasks = 0, taskCoins = 0, submits = 0;
        const skipped = [];
        for (const t of tasks) {
          const p = t.profile || {}, s = t.state || {};
          const taskid = String(p.taskid), name = p.name || taskid;
          const max = Number(s.max_done_count || 1), done = Number(s.done_count || 0);
          if ((max > 0 && done >= max) || p.open === 0) continue;
          if (taskid === "2191") {
            const list = s.award_2191_list || [];
            let need = 0;
            list.forEach(a => {
              if (Number(a.finish || 0) === 1 || Number(a.award_status || 0) > 0) return;
              need += Math.max(0, Number(a.req_view_ad_count || 0) - Number(a.finish_view_ad_count || 0))
                    + Math.max(0, Number(a.req_download_ad_count || 0) - Number(a.finish_download_ad_count || 0))
                    + Math.max(0, Number(a.req_video_ad_count || 0) - Number(a.finish_video_ad_count || 0));
            });
            if (need > 0) skipped.push("惊喜好礼还差" + need + "次广告");
            continue;
          }
          if (taskid === "1105") {
            const ti = await call("GET", "/yutc/youth/v1/task/info", { taskid: "1105" });
            const st = (dataOf(ti) || {}).state || {};
            if (st.next_award_time && st.server_time && Number(st.next_award_time) > Number(st.server_time)) continue;
          }
          const remain = Math.min(max > 0 ? max - done : 1, 50);
          let got = 0, gotCoins = 0, lastErr = "";
          for (let i = 0; i < remain && submits < 200; i++) {
            const cr = await call("GET", "/yutc/youth/v1/task/check_risk", { taskid: taskid });
            const tk = (cr.json || {}).tk || "";
            if (!tk) { lastErr = "check_risk 无 tk"; break; }
            const sub = await call("POST", "/yutc/youth/v1/task/submit", {}, { actionType: "1", taskid: taskid, tk: tk });
            submits++;
            if (okOf(sub)) { got++; const d = dataOf(sub) || {}; gotCoins += Number((d.awards || {}).coins || (d.state || {}).coins || 0); }
            else { lastErr = errOf(sub); break; }
            await sleep(300);
          }
          if (got > 0) { doneTasks += got; taskCoins += gotCoins; }
          else if (lastErr) skipped.push(name + "：" + String(lastErr).slice(0, 30));
          await sleep(400);
        }
        gain += taskCoins;
        lines.push("任务：" + doneTasks + " 次 +" + taskCoins + " 金币");
        if (skipped.length) lines.push("待完成：" + skipped.slice(0, 3).join("；") + (skipped.length > 3 ? " 等" + skipped.length + "项" : ""));
      }
    } catch (e) { lines.push("任务异常：" + e.message); }
  }

  const u1 = await userInfo();
  if (u1.ok) lines.push("金币 " + u0.balance + " → " + u1.balance + "（+" + (u1.balance - u0.balance) + "）");

  // 提现监控模块(独立): 只查余额/档位/额度并通知, 不调用任何提现申请接口
  if (arg.withdrawNotify !== false && (withdrawOnly || wanted.indexOf("levels") >= 0)) {
    try {
      const r = await call("GET", "/yutc/youth/v1/withdraw/levels", { appver: "1000" });
      if (!okOf(r)) lines.push("提现监控：" + errOf(r));
      else {
        const d = dataOf(r) || {};
        const bal = u1.ok ? u1.balance : u0.balance;
        const minCoins = Number(arg.withdrawMin || 3000);
        const list = (d.list || []).filter(x => Number(x.coins || 0) >= minCoins).sort((a,b)=>Number(a.coins)-Number(b.coins));
        const eligible = list.filter(x => bal >= Number(x.coins || 0));
        const avail = eligible.filter(x => x.can_apply && !x.no_stock);
        const soldOut = eligible.filter(x => x.no_stock || !x.can_apply);
        const next = list.filter(x => bal < Number(x.coins || 0))[0];
        const fmt = x => x.coins + "金币(≈¥" + (Number(x.coins)/u0.rate).toFixed(2) + ")";
        console.log("[酷狗提现监控] balance=" + bal + " levels=" + list.map(x=>x.coins+":can="+x.can_apply+",no_stock="+x.no_stock).join(",") + " day=" + (d.day_apply_count||0) + "/" + (d.max_apply_count||0));
        if (avail.length) lines.push("提现：可提 " + avail.map(fmt).join("/") + "，点通知打开App手动提现");
        else if (soldOut.length) lines.push("提现：余额够 " + soldOut.map(fmt).join("/") + " 但今日额度已兑完，0点刷新");
        else if (next) lines.push("提现：还差 " + (Number(next.coins)-bal) + " 金币到 " + fmt(next));
        else lines.push("提现：暂无符合阈值的档位");
        lines.push("今日已申请 " + (d.day_apply_count || 0) + "/" + (d.max_apply_count || 0));
        const now = new Date();
        const hour = now.getHours();
        const mode = !withdrawOnly ? "run" : (hour === 23 ? "pre2358" : (hour === 0 ? "recheck0001" : "monitor"));
        const sig = now.getFullYear()+"-"+(now.getMonth()+1)+"-"+now.getDate()+"|"+mode+"|"+avail.map(x=>x.coins).join(",")+"|"+soldOut.map(x=>x.coins).join(",");
        const lastSig = $persistentStore.read("kugou_withdraw_notify_v1") || "";
        if ((avail.length || withdrawOnly) && sig !== lastSig) {
          $persistentStore.write(sig, "kugou_withdraw_notify_v1");
          const title = avail.length ? "有可提档位，手动提现" : (mode === "recheck0001" ? "0点重查：暂无可提档位" : "0点额度刷新提醒");
          const body = avail.length
            ? "余额 " + bal + " 金币，可提 " + avail.map(fmt).join("/") + "。点通知打开酷狗，进 我的→赚钱中心→提现 手动确认（不自动提交）"
            : "余额 " + bal + " 金币" + (soldOut.length ? "，够 " + soldOut.map(fmt).join("/") + " 但今日已兑完" : "") + "。0点额度刷新，提前打开酷狗 我的→赚钱中心→提现 准备手动抢";
          notifyOpen(title, body);
        }
      }
    } catch (e) { lines.push("提现监控异常：" + e.message); }
  }

  if (!withdrawOnly) notify(gain > 0 ? "任务完成 +" + gain + " 金币" : "任务完成", lines.join("\n"));
  else console.log("[酷狗提现监控] " + lines.join(" | "));
}
