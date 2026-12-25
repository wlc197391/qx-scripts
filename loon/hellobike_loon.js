// 哈啰出行 Loon 简化版: 福利中心签到 / 积分奖励金播报
// 由青龙脚本 hellobike_welfare.js 移植; 不做激励视频广告回调
const NAME = "哈啰出行";
const KEY = "hellobike_loon_auth_v1";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/144.0.0.0 Safari/537.36 MicroMessenger/7.0.20.1781(0x6700143B) NetType/WIFI MiniProgramEnv/Windows WindowsWechat/WMPF WindowsWechat(0x63090a13) UnifiedPCWindowsWechat(0xf2541f38) XWEB/25819 miniProgram/wxb937e3d0b3ca117e";
const arg = (typeof $argument !== "undefined" && $argument) || {};
function notify(t,b){ if(arg.notify!==false) $notification.post(NAME,t,b||""); }
function load(){ try{return JSON.parse($persistentStore.read(KEY)||"{}");}catch(e){return {};} }
function save(v){ $persistentStore.write(JSON.stringify(v),KEY); }
function header(h,n){ if(!h) return ""; for(const k in h){ if(k.toLowerCase()===n.toLowerCase()) return h[k]; } return ""; }
if (typeof $request!=="undefined" && $request && $request.url) {
  try{
    let token = header($request.headers,"token");
    if(!token && $request.body){ try{ token = JSON.parse($request.body).token || ""; }catch(e){} }
    if(token){
      const old=load();
      if(token!==old.token){ save({token:String(token),updatedAt:Date.now()}); notify(old.token?"CK 已刷新":"CK 获取成功","登录态已保存，定时任务将自动执行"); }
    }
  }catch(e){ console.log("[哈啰出行] 捕获失败: "+e); }
  $done({});
} else {
  run().then(()=>$done(),e=>{notify("任务异常",String(e&&e.message||e).slice(0,120));$done();});
}
function req(action, body, token) {
  return new Promise((resolve, reject) => {
    const rid = "5T1" + Array.from({length:13},()=>"0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"[Math.floor(Math.random()*62)]).join("");
    $httpClient.post({ url: "https://api.hellobike.com/api?" + action, headers: { accept: "application/json, text/plain, */*", "content-type": "application/json", origin: "https://m.hellobike.com", referer: "https://m.hellobike.com/", "user-agent": UA, requestid: rid, token: token, xweb_xhr: "1" }, body: JSON.stringify(body), timeout: 20000 }, (err, resp, data) => {
      if (err) return reject(new Error(/timeout/i.test(String(err)) ? "请求超时" : String(err).slice(0, 80)));
      let json = null;
      try { json = JSON.parse(data || ""); } catch (e) {}
      resolve(json || {});
    });
  });
}
async function run() {
  const st = load();
  if (!st.token) { notify("尚未获取 CK", "请打开哈啰出行小程序福利中心一次，自动捕获登录态"); return; }
  const token = st.token;
  const base = (action, extra) => Object.assign({ from: "h5", systemCode: 64, platform: 2, version: "7.0.30", action: action, token: token }, extra || {});
  const lines = [];

  const chk = await req("user.login.checkToken", { from: "weChat", action: "user.login.checkToken", oldToken: token, systemCode: "64" }, token);
  if (!(chk.code === 0 && chk.data === true)) { notify("登录态失效", "请打开哈啰出行小程序福利中心重新捕获"); return; }

  const infoRes = await req("common.welfare.new.signInfo", base("common.welfare.new.signInfo", { newWelfare: true, manufacturer: "" }), token);
  const info = infoRes.data || {};
  if (infoRes.code !== 0) lines.push("签到信息：" + (infoRes.msg || infoRes.code));
  else if (info.didSignToday) lines.push("签到：今日已签" + (info.signBtnText ? "（" + info.signBtnText + "）" : ""));
  else {
    const r = await req("common.welfare.sign", base("common.welfare.sign", { newWelfare: true }), token);
    if (r.code === 0) lines.push("签到：成功" + (r.data && r.data.title ? " · " + r.data.title : ""));
    else if (/已签|重复/.test(r.msg || "")) lines.push("签到：今日已签");
    else lines.push("签到失败：" + (r.msg || r.code));
  }

  const pt = await req("user.taurus.pointInfo", base("user.taurus.pointInfo", { pointType: 1 }), token);
  if (pt.code === 0 && pt.data) {
    const d = pt.data;
    const points = Number(d.point || d.points || d.totalPoint || 0);
    const amount = d.amount !== undefined ? d.amount : (points / 1000).toFixed(2);
    lines.push("积分 " + points + "（≈¥" + amount + "）" + (d.bounty !== undefined ? "，奖励金 ¥" + d.bounty : ""));
  }
  notify("任务完成", lines.join("\n"));
}
