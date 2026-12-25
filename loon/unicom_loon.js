// 中国联通 Loon 简化版: 签到 / 任务中心浏览任务 / 月签有礼 / 积分红包播报
// 由青龙脚本 unicom_signin.js 移植; 不做密码登录续期/扩展模块, ecs_token 失效需打开 App 重新捕获
const NAME = "中国联通";
const KEY = "unicom_loon_auth_v1";
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)  unicom{version:iphone_c@13.0100};ltst;OSVersion/17.6.1";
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
    if(jar.ecs_token){
      const old=load();
      const mobile=jar.c_mobile||jar.u_account||old.mobile||"";
      if(jar.ecs_token!==old.ecs_token){ save({ecs_token:jar.ecs_token,mobile:mobile,updatedAt:Date.now()}); notify(old.ecs_token?"CK 已刷新":"CK 获取成功","登录态已保存，定时任务将自动执行"); }
    }
  }catch(e){ console.log("[中国联通] 捕获失败: "+e); }
  $done({});
} else {
  run().then(()=>$done(),e=>{notify("任务异常",String(e&&e.message||e).slice(0,120));$done();});
}
function req(method, url, token, body) {
  return new Promise((resolve, reject) => {
    const opts = { url: url, headers: { Cookie: "ecs_token=" + token, "User-Agent": UA, Referer: "https://img.client.10010.com/SigininApp/index.html", Origin: "https://img.client.10010.com", Accept: "application/json, text/plain, */*" }, timeout: 20000 };
    if (body !== undefined) { opts.body = body; opts.headers["Content-Type"] = "application/x-www-form-urlencoded"; }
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
  if (!st.ecs_token) { notify("尚未获取 CK", "请打开中国联通 App 签到页一次，自动捕获登录态"); return; }
  const token = st.ecs_token;
  const wanted = String(arg.tasks || "sign,task,month").split(",").map(s => s.trim());
  const ACT = "https://act.10010.com", AC = "https://activity.10010.com/sixPalaceGridTurntableLottery";
  const lines = [];
  const codeOf = r => String((r && (r.code || r.status)) || "");
  const dataOf = r => (r && r.data) || {};

  if (wanted.indexOf("sign") >= 0) {
    const q = await req("GET", AC + "/signin/getContinuous?taskId=&channel=shouye&imei=", token);
    if (codeOf(q) === "0001") { notify("登录态失效", "ecs_token 已过期，请打开中国联通 App 签到页重新捕获"); return; }
    const cur = (dataOf(q).current || [])[0] || {};
    if (cur.isSigned === "y") lines.push("签到：今日已签（连签 " + (dataOf(q).continueCount || "?") + " 天）");
    else {
      const r = await req("POST", AC + "/signin/daySign", token, "shareCl=&shareCode=");
      const d = dataOf(r);
      if (codeOf(r) === "0000" || codeOf(d) === "0000") lines.push("签到：成功" + (d.redSignMessage ? " " + d.redSignMessage : ""));
      else if (codeOf(r) === "0002" || codeOf(d) === "0002") lines.push("签到：今日已签");
      else lines.push("签到未成：" + (d.statusDesc || r.msg || codeOf(r)));
    }
  }

  if (wanted.indexOf("task") >= 0) {
    try {
      const r = await req("GET", AC + "/task/taskList?type=2", token);
      const d = dataOf(r);
      let list = (d.taskList || []).slice();
      (d.tagList || []).forEach(t => { list = list.concat(t.taskDTOList || []); });
      let done = 0, reward = 0, skipped = 0;
      const attempted = {};
      for (const task of list) {
        const id = task.taskId || task.id;
        if (!id || attempted[id]) continue;
        attempted[id] = true;
        if (Number(task.taskState) === 3) continue;
        if (Number(task.taskType) === 8) { skipped++; continue; }
        if (Number(task.taskState) === 1 && Number(task.taskType) === 5) {
          if (st.mobile) {
            const orderId = Array.from({length:32},()=>"0123456789ABCDEF"[Math.floor(Math.random()*16)]).join("");
            await req("GET", "https://m.client.10010.com/taskcallback/topstories/gettaskip?mobile=" + st.mobile + "&orderId=" + orderId, token).catch(()=>({}));
            await req("GET", AC + "/task/completeTask?taskId=" + id + "&orderId=" + orderId + "&systemCode=QDQD", token).catch(()=>({}));
          } else {
            await req("GET", AC + "/task/completeTask?taskId=" + id + "&orderId=&systemCode=QDQD", token).catch(()=>({}));
          }
          await sleep(800);
        }
        const rw = await req("GET", AC + "/task/getTaskReward?taskId=" + id, token);
        const rd = dataOf(rw);
        if (codeOf(rd) === "0000" || codeOf(rw) === "0000") { done++; if (rd.prizeNameRed) reward += parseFloat(String(rd.prizeNameRed).replace(/[^0-9.]/g, "")) || 0; }
        await sleep(600);
      }
      lines.push("任务中心：领奖 " + done + " 项" + (reward ? " +" + reward.toFixed(2) + " 元" : "") + (skipped ? "，跳过第三方 " + skipped + " 项" : ""));
    } catch (e) { lines.push("任务异常：" + e.message); }
  }

  if (wanted.indexOf("month") >= 0) {
    try {
      const r = await req("GET", AC + "/floor/getMonthSign", token);
      const list = dataOf(r).taskList || [];
      let claimed = 0;
      for (const t of list) {
        if (Number(t.taskStatus) === 1) {
          const rw = await req("GET", AC + "/task/getTaskReward?taskId=" + (t.taskId || t.id) + "&taskType=30&id=" + (t.id || ""), token);
          if (codeOf(dataOf(rw)) === "0000" || codeOf(rw) === "0000") claimed++;
          await sleep(600);
        }
      }
      if (claimed) lines.push("月签有礼：领奖 " + claimed + " 项");
    } catch (e) {}
  }

  try {
    const ig = await req("GET", AC + "/signin/getIntegral", token);
    const tel = await req("POST", ACT + "/SigninApp/convert/getTelephone", token, "");
    const parts = [];
    if (dataOf(ig).integralTotal !== undefined) parts.push("积分 " + dataOf(ig).integralTotal);
    if (dataOf(tel).telephone !== undefined) parts.push("话费红包 " + dataOf(tel).telephone + " 元");
    if (parts.length) lines.push(parts.join("，"));
  } catch (e) {}

  notify("任务完成", lines.join("\n"));
}
