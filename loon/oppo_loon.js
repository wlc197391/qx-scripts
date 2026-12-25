// OPPO商城 Loon 简化版: 签到 / 日常任务 / 抽奖
// 由青龙脚本 oppo_store_daily.js 移植
const NAME = "OPPO商城";
const KEY = "oppo_loon_auth_v1";
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)  oppostore/500300 IOS/27.2 brand/iPhone model/iPhone17,1";
const CREDITS_ADD = "1788913e6d9e4683b8b9ab0088733560";
const CREDITS_DEDUCT = "d5e44c73030a4b1287bff7bfa3df0320";
const SIGN_FALLBACK = "2127323960231337984";
const TASK_ACTIVITIES = ["1919591795180969984", "2109541068549922816", "2115337871702630400", "2114637499455512576", "2102679739289575424"];
const arg = (typeof $argument !== "undefined" && $argument) || {};
function notify(t,b){ if(arg.notify!==false) $notification.post(NAME,t,b||""); }
function load(){ try{return JSON.parse($persistentStore.read(KEY)||"{}");}catch(e){return {};} }
function save(v){ $persistentStore.write(JSON.stringify(v),KEY); }
function sleep(ms){ return new Promise(r=>setTimeout(r,ms)); }
function header(h,n){ if(!h) return ""; for(const k in h){ if(k.toLowerCase()===n.toLowerCase()) return h[k]; } return ""; }
function parseCookie(s){ const o={}; String(s||"").split(";").forEach(p=>{const i=p.indexOf("="); if(i>0) o[p.slice(0,i).trim()]=p.slice(i+1).trim();}); return o; }
if (typeof $request!=="undefined" && $request && $request.url) {
  try{
    const jar=parseCookie(header($request.headers,"Cookie"));
    const tok=jar.TOKENSID||jar.NEWOPPOSID;
    if(tok){
      const old=load();
      if(tok!==old.token){ save({token:tok,updatedAt:Date.now()}); notify(old.token?"CK 已刷新":"CK 获取成功","登录态已保存，定时任务将自动执行"); }
    }
  }catch(e){ console.log("[OPPO商城] 捕获失败: "+e); }
  $done({});
} else {
  run().then(()=>$done(),e=>{notify("任务异常",String(e&&e.message||e).slice(0,120));$done();});
}
function req(method, url, token, body) {
  return new Promise((resolve, reject) => {
    const opts = { url: url, headers: { Cookie: "TOKENSID=" + token, "User-Agent": UA, Accept: "application/json, text/plain, */*" }, timeout: 20000 };
    if (body !== undefined) { opts.body = JSON.stringify(body); opts.headers["Content-Type"] = "application/json"; }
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
  const st = load();
  if (!st.token) { notify("尚未获取 CK", "请打开 OPPO 商城积分商城/活动页一次，自动捕获登录态"); return; }
  const token = st.token;
  const wanted = String(arg.tasks || "sign,task,raffle").split(",").map(s => s.trim());
  const API = "https://hd.opposhop.cn/api/cn/oapi/marketing";
  const lines = [];
  const raffles = {};
  let points = 0;

  if (wanted.indexOf("sign") >= 0) {
    const actId = String(arg.signActivity || SIGN_FALLBACK);
    const q = await req("GET", API + "/cumulativeSignIn/getSignInDetail?activityId=" + actId, token);
    const d = q.data || {};
    if (d.todaySignIn) lines.push("签到：今日已签（累计 " + (d.signInDayNum || "?") + " 天）");
    else {
      const r = await req("POST", API + "/cumulativeSignIn/signIn", token, { activityId: actId, creditsAddActionId: CREDITS_ADD, business: 1 });
      const rd = r.data || {};
      if (rd.awardValue !== undefined) { points += Number(rd.awardValue) || 0; lines.push("签到：成功 +" + rd.awardValue + " 分"); }
      else lines.push("签到未成：" + (r.msg || r.message || JSON.stringify(r).slice(0, 60)));
    }
  }

  if (wanted.indexOf("task") >= 0) {
    let done = 0, skipped = 0;
    for (const actId of TASK_ACTIVITIES) {
      try {
        const r = await req("GET", API + "/task/queryTaskList?activityId=" + actId + "&source=c", token);
        const list = (r.data && r.data.taskDTOList) || [];
        for (const task of list) {
          if (Number(task.taskStatus) === 3) continue;
          const type = Number(task.taskType);
          if (Number(task.taskStatus) === 1) {
            if (type !== 1 && type !== 2) { skipped++; continue; }
            const crowd = await req("GET", API + "/task/checkCrowd?activityId=" + actId + "&taskId=" + task.taskId, token).catch(() => ({}));
            if (crowd.data && crowd.data.result === false) continue;
            await req("GET", API + "/taskReport/signInOrShareTask?taskId=" + task.taskId + "&activityId=" + actId + "&taskType=" + type, token).catch(() => ({}));
            await sleep(700);
          }
          const rw = await req("GET", API + "/task/receiveAward?taskId=" + task.taskId + "&activityId=" + actId + "&creditsAddActionId=" + CREDITS_ADD + "&business=1", token);
          const rd = rw.data || {};
          if (rd.awardValue !== undefined || rd.receiveStatus !== undefined) {
            done++;
            if (Number(rd.awardType) === 1) points += Number(rd.awardValue) || 0;
          }
          const ac = task.awardAttachConfig || {};
          if (ac.raffleId) raffles[ac.raffleId] = true;
          await sleep(500);
        }
      } catch (e) {}
    }
    lines.push("日常任务：领奖 " + done + " 项" + (skipped ? "，跳过手动 " + skipped + " 项" : ""));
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

  if (points) lines.push("本轮积分 +" + points);
  notify("任务完成", lines.join("\n"));
}
