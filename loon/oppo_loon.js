// OPPO商城 Loon 版: 签到 / 日常任务 / 抽奖
// 由青龙脚本 oppo_store_daily.js 移植 (yang7758258/ohhh_QL-Script)
// 2026-12-25 修复: 捕获的 JWT 是 NEWOPPOSID, 必须同时以 NEWOPPOSID+TOKENSID 发送,
// 只发 TOKENSID 接口判 login=false 导致签到失败。签到/任务活动改为页面自动发现。
const NAME = "OPPO商城";
const KEY = "oppo_loon_auth_v1";
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)  oppostore/500300 IOS/27.2 brand/iPhone model/iPhone17,1";
const HOST = "https://hd.opposhop.cn";
const API = HOST + "/api/cn/oapi/marketing";
const PAGE = HOST + "/bp/b371ce270f7509f0?nightModelEnable=true";
let CREDITS_ADD = "1788913e6d9e4683b8b9ab0088733560";
let CREDITS_DEDUCT = "d5e44c73030a4b1287bff7bfa3df0320";
const SIGN_FALLBACK = "2127323960231337984";
const TASK_ACTIVITIES = ["1919591795180969984", "2109541068549922816", "2115337871702630400", "2114637499455512576", "2102679739289575424"];
const KNOWN_RAFFLES = ["2109483209141129216", "2115336828990132224", "2114563279899725824", "2102655036441104384"];
const TYPE_NAME = {1:"浏览",2:"分享",3:"下单",4:"预约",5:"邀请",6:"购买",7:"签到",13:"添加导购",14:"学生认证",15:"绑定手机",16:"填地址",17:"首单付费",22:"添加社群",30:"邀请绑定",31:"发布内容"};
const arg = (typeof $argument !== "undefined" && $argument) || {};
function notify(t,b){ if(arg.notify!==false) $notification.post(NAME,t,b||""); }
function load(){ try{return JSON.parse($persistentStore.read(KEY)||"{}");}catch(e){return {};} }
function save(v){ $persistentStore.write(JSON.stringify(v),KEY); }
function sleep(ms){ return new Promise(r=>setTimeout(r,ms)); }
function header(h,n){ if(!h) return ""; for(const k in h){ if(k.toLowerCase()===n.toLowerCase()) return h[k]; } return ""; }
function parseCookie(s){ const o={}; String(s||"").split(";").forEach(p=>{const i=p.indexOf("="); if(i>0) o[p.slice(0,i).trim()]=p.slice(i+1).trim();}); return o; }
function cookieOf(token){ return "NEWOPPOSID=" + token + "; TOKENSID=" + token; }
if (typeof $request!=="undefined" && $request && $request.url) {
  try{
    const jar=parseCookie(header($request.headers,"Cookie"));
    const tok=jar.NEWOPPOSID||jar.TOKENSID;
    if(tok){
      const old=load();
      if(tok!==old.token){ save({token:tok,updatedAt:Date.now()}); notify(old.token?"CK 已刷新":"CK 获取成功","登录态已保存，定时任务将自动执行"); }
    }
  }catch(e){ console.log("[OPPO商城] 捕获失败: "+e); }
  $done({});
} else {
  run().then(()=>$done(),e=>{notify("任务异常",String(e&&e.message||e).slice(0,120));$done();});
}
function req(method, url, token, body, raw) {
  return new Promise((resolve, reject) => {
    const opts = { url: url, headers: { Cookie: cookieOf(token), "User-Agent": UA, Accept: raw ? "text/html,*/*" : "application/json, text/plain, */*", "Accept-Language": "zh-CN,zh-Hans;q=0.9", Referer: PAGE + "&showFloat=1", Origin: HOST, s_channel: "ios_oppostore", s_version: "500300", source_type: "505", clientPackage: "com.oppo.store", brand: "iPhone", model: "iPhone17%2C1", screen_size: "375x812", timeStamp: String(Date.now()) }, timeout: 20000 };
    if (body !== undefined) { opts.body = JSON.stringify(body); opts.headers["Content-Type"] = "application/json"; }
    const cb = (err, resp, data) => {
      if (err) return reject(new Error(/timeout/i.test(String(err)) ? "请求超时" : String(err).slice(0, 80)));
      if (raw) return resolve(String(data || ""));
      let json = null;
      try { json = JSON.parse(data || ""); } catch (e) {}
      resolve(json || {});
    };
    if (method === "GET") $httpClient.get(opts, cb); else $httpClient.post(opts, cb);
  });
}
async function discover(token) {
  const out = { signId: "", signName: "", taskId: "", taskName: "" };
  try {
    const t = await req("GET", PAGE, token, undefined, true);
    const hit = t.match(/"activityId":"(\d{15,})","activityName":"([^"]*(?:签到|簽到)[^"]*)"/);
    if (hit) { out.signId = hit[1]; out.signName = hit[2]; }
    const th = t.match(/"taskActivityInfo":\{"activityId":"(\d{15,})","activityName":"([^"]*)"\}/);
    if (th) { out.taskId = th[1]; out.taskName = th[2]; }
    const a = t.match(/"creditsAddActionId":"([0-9a-f]{16,})"/);
    const d = t.match(/"creditsDeductActionId":"([0-9a-f]{16,})"/);
    if (a) CREDITS_ADD = a[1];
    if (d) CREDITS_DEDUCT = d[1];
  } catch (e) { console.log("[OPPO商城] 活动发现失败: " + e); }
  return out;
}
async function profile(token) {
  const r = await req("GET", API + "/member/queryMemberCreditInfo", token).catch(() => ({}));
  const d = r.data || {};
  return { login: d.login === true, amount: d.amount, level: d.userLevel };
}
async function run() {
  const st = load();
  if (!st.token) { notify("尚未获取 CK", "请打开 OPPO 商城小程序积分页一次，自动捕获登录态"); return; }
  const token = st.token;
  const wanted = String(arg.tasks || "sign,task,raffle").split(",").map(s => s.trim());
  const lines = [];
  const raffles = {};
  KNOWN_RAFFLES.forEach(id => raffles[id] = true);
  let points = 0;

  const before = await profile(token);
  if (!before.login) { notify("登录态失效", "请打开 OPPO 商城小程序积分页刷新登录态后重试"); return; }
  lines.push("积分余额：" + before.amount);

  const disc = await discover(token);
  const signId = disc.signId || String(arg.signActivity || SIGN_FALLBACK);
  if (disc.signName) lines.push("签到活动：" + disc.signName);

  if (wanted.indexOf("sign") >= 0) {
    const q = await req("GET", API + "/cumulativeSignIn/getSignInDetail?activityId=" + signId, token);
    const d = q.data || {};
    const awardDays = Array.isArray(d.baseAwards) ? d.baseAwards.map(x => String(x.signTime || "")) : [];
    const today = new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
    if (awardDays.length && today > awardDays[awardDays.length - 1]) {
      lines.push("签到：活动周期已过（" + awardDays[0] + "~" + awardDays[awardDays.length - 1] + "）");
    } else if (d.todaySignIn) {
      lines.push("签到：今日已签（累计 " + (d.signInDayNum || "?") + " 天）");
    } else {
      const r = await req("POST", API + "/cumulativeSignIn/signIn", token, { activityId: signId, creditsAddActionId: CREDITS_ADD, business: 1 });
      const rd = r.data || {};
      if (r.code === 200 && rd.awardValue !== undefined) {
        if (Number(rd.awardType) === 1) points += Number(rd.awardValue) || 0;
        lines.push("签到：成功 +" + rd.awardValue + (Number(rd.awardType) === 1 ? " 分" : ""));
      } else if (/已签|签到过/.test(r.message||"")) lines.push("签到：今日已签");
      else lines.push("签到未成：" + (r.msg || r.message || r.errorMessage || JSON.stringify(r).slice(0, 60)));
    }
  }

  if (wanted.indexOf("task") >= 0) {
    let done = 0, manual = 0; const doneNames = [];
    const actIds = TASK_ACTIVITIES.slice();
    if (disc.taskId && actIds.indexOf(disc.taskId) < 0) actIds.unshift(disc.taskId);
    for (const actId of actIds) {
      try {
        const r = await req("GET", API + "/task/queryTaskList?activityId=" + actId + "&source=c", token);
        const list = (r.data && r.data.taskDTOList) || [];
        for (const task of list) {
          const status = Number(task.taskStatus);
          if (status === 3) continue;
          const type = Number(task.taskType);
          if (status === 1) {
            if (type !== 1 && type !== 2 && type !== 5) { manual++; continue; }
            const crowd = await req("GET", API + "/task/checkCrowd?activityId=" + actId + "&taskId=" + task.taskId, token).catch(() => ({}));
            if (crowd.data && crowd.data.result === false) continue;
            await req("GET", API + "/taskReport/signInOrShareTask?taskId=" + task.taskId + "&activityId=" + actId + "&taskType=" + type, token).catch(() => ({}));
            await sleep(700);
          }
          const rw = await req("GET", API + "/task/receiveAward?taskId=" + task.taskId + "&activityId=" + actId + "&creditsAddActionId=" + CREDITS_ADD + "&business=1", token);
          const rd = rw.data || {};
          if (rw.code === 200 && (rd.awardValue !== undefined || rd.receiveStatus !== undefined)) {
            done++; if (task.taskName) doneNames.push(task.taskName);
            if (Number(rd.awardType) === 1) points += Number(rd.awardValue) || 0;
            if (rd.raffleId) raffles[String(rd.raffleId)] = true;
          }
          const ac = task.awardAttachConfig || {};
          if (ac.raffleId) raffles[ac.raffleId] = true;
          await sleep(500);
        }
      } catch (e) {}
    }
    lines.push("日常任务：领奖 " + done + " 项" + (doneNames.length ? "（" + doneNames.join("、") + "）" : "") + (manual ? "，需手动 " + manual + " 项（学生认证/首单等）" : ""));
  }

  if (wanted.indexOf("raffle") >= 0) {
    let draws = 0;
    const won = [];
    for (const actId of Object.keys(raffles)) {
      for (let i = 0; i < 20; i++) {
        const c = await req("GET", API + "/raffle/queryRaffleCount?activityId=" + actId, token).catch(() => ({}));
        if (!c.data || Number(c.data.count) <= 0) break;
        const r = await req("GET", API + "/raffle/clickRaffle?activityId=" + actId + "&creditsAddActionId=" + CREDITS_ADD + "&creditsDeductActionId=" + CREDITS_DEDUCT + "&business=1", token);
        const d = r.data || {};
        const code = d.inspectionQualification && d.inspectionQualification.code;
        if (code === 204) break;
        draws++;
        const w = d.raffleWinnerVO || {};
        if (w.exhibitAwardName) won.push(w.exhibitAwardName);
        await sleep(800);
      }
    }
    if (draws) lines.push("抽奖：" + draws + " 次" + (won.length ? "（" + won.join("、") + "）" : ""));
  }

  const after = await profile(token);
  if (after.login && before.amount !== undefined && after.amount !== undefined) {
    lines.push("积分：" + before.amount + " → " + after.amount + (points ? "（本轮 +" + points + "）" : ""));
  } else if (points) lines.push("本轮积分 +" + points);
  console.log("[OPPO商城] " + lines.join(" | "));
  notify("任务完成", lines.join("\n"));
}
