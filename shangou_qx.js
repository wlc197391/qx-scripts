/*
淘宝闪购/饿了么签到与任务 (Quantumult X 版)
免单签到+抽奖 / 幸运星签到 / 任务打点领奖

[rewrite_local]
^https:\/\/[^\/]*\.(ele\.me|taobao\.com)\/.* url script-request-header https://muse.ai/files/1578420418680148/1891626015595456/hrcrpem7mz817dvwbxjbevlf/shangou_qx.js

[task_local]
20 9 * * * https://muse.ai/files/1578420418680148/1891626015595456/hrcrpem7mz817dvwbxjbevlf/shangou_qx.js, tag=淘宝闪购签到, enabled=true

[mitm]
hostname = *.ele.me, *.taobao.com

首次使用: 打开淘宝闪购/饿了么免单或幸运星页面一次捕获登录态, 之后定时自动执行。
*/
const NAME = "淘宝闪购";
const KEY = "shangou_qx_auth_v1";
const GATEWAY = "waimai-guide.ele.me";
const APP_KEY = "12574478";
const arg = {};
function notify(t,b){ $notify(NAME,t,b||""); }
function load(){ try{return JSON.parse($prefs.valueForKey(KEY)||"{}");}catch(e){return {};} }
function save(v){ $prefs.setValueForKey(JSON.stringify(v),KEY); }
function sleep(ms){ return new Promise(r=>setTimeout(r,ms)); }
function header(h,n){ if(!h) return ""; for(const k in h){ if(k.toLowerCase()===n.toLowerCase()) return h[k]; } return ""; }
function parseCookie(s){ const o={}; String(s||"").split(";").forEach(p=>{const i=p.indexOf("="); if(i>0) o[p.slice(0,i).trim()]=p.slice(i+1).trim();}); return o; }
if (typeof $request!=="undefined" && $request && $request.url) {
  try{
    const jar=parseCookie(header($request.headers,"Cookie"));
    if(jar.SID || jar.UTUSER || jar.unb){
      const old=load(); const oldJar=parseCookie(old.cookie||"");
      Object.keys(jar).forEach(k=>oldJar[k]=jar[k]);
      const cookie=Object.keys(oldJar).map(k=>k+"="+oldJar[k]).join("; ");
      let loc=old.loc||null;
      try{
        const m=/[?&]data=([^&]+)/.exec($request.url);
        if(m){ const d=JSON.parse(decodeURIComponent(m[1]));
          if(d.latitude&&d.longitude) loc={lat:Number(d.latitude),lng:Number(d.longitude),cityId:Number(d.cityId||(loc&&loc.cityId)||0)};
          else if(d.cityId&&loc) loc.cityId=Number(d.cityId);
        }
      }catch(e){}
      const next={cookie:cookie,umt:header($request.headers,"x-umt")||old.umt||"",utdid:header($request.headers,"x-utdid")||old.utdid||"",eleUa:header($request.headers,"x-ele-ua")||old.eleUa||"",loc:loc,copyId:old.copyId||"",updatedAt:Date.now()};
      if(cookie!==old.cookie){ save(next); notify(old.cookie?"CK 已刷新":"CK 获取成功","登录态已保存，定时任务将自动执行"); }
    }
  }catch(e){ console.log("[淘宝闪购] 捕获失败: "+e); }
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

function req(url, headers) {
  return $task.fetch({ url: url, method: "POST", headers: headers, body: "" }).then(resp => {
    let json = null;
    try { json = JSON.parse(resp.body || ""); } catch (e) {}
    return { status: resp.statusCode, headers: resp.headers || {}, json: json };
  }, err => { throw new Error(String(err && err.error || err).slice(0, 80)); });
}
async function run() {
  const st = load();
  if (!st.cookie) { notify("尚未获取 CK", "请打开淘宝闪购/饿了么免单或幸运星页面一次，自动捕获登录态"); return; }
  const wanted = String(arg.tasks || "etmd,lucky,task").split(",").map(s => s.trim());
  const loc = st.loc || {};
  const lat = loc.lat || Number(arg.lat) || 39.90923;
  const lng = loc.lng || Number(arg.lng) || 116.397428;
  const cityId = loc.cityId || Number(arg.cityId) || 126;
  let cookie = st.cookie;
  const uid = (parseCookie(cookie).UTUSER || parseCookie(cookie).unb || "");
  const h = md5(cookie + "|mp");
  const models = ["22081212C", "PHB110", "V2134A", "SM-S9080", "PJZ110", "LIO-AN00", "M2011K2C", "PGT-AN10"];
  const vers = ["13", "12", "14", "11"];
  const model = models[parseInt(h.slice(0, 2), 16) % models.length];
  const aver = vers[parseInt(h.slice(2, 4), 16) % vers.length];
  const ua = "Mozilla/5.0 (Linux; Android " + aver + "; " + model + " Build/TKQ1.220829.002; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/107.0.0.0 Mobile Safari/537.36 XWEB/1160 MMWEBSDK/20230805 MicroMessenger/8.0.58 WeChat/arm64 Weixin NetType/WIFI Language/zh_CN ABI/arm64 MiniProgramEnv/android";
  const eleUa = "RenderWay/miniProgram MiniAppId/wxece3a9a4c82f58c9 MiniAppVersion/12.8.8 DeviceId/" + uid + " AppName/Wechat Xiaomi/" + model + "/Android " + aver + " Wechat/8.0.58 channel/wechat_app subChannel/wechat_app.default Longitude/" + lng.toFixed(4) + " Latitude/" + lat.toFixed(4);
  const lines = [];
  let dead = false;

  function token() { const tk = parseCookie(cookie)._m_h5_tk || ""; return tk ? tk.split("_")[0] : ""; }
  function absorb(headers) {
    let sc = header(headers, "Set-Cookie");
    if (!sc) return;
    if (!Array.isArray(sc)) sc = [sc];
    const jar = parseCookie(cookie);
    sc.forEach(line => {
      String(line).split(/,(?=[^;,]+=)/).forEach(part => {
        const pair = part.split(";")[0];
        const i = pair.indexOf("=");
        if (i > 0) {
          const name = pair.slice(0, i).trim();
          if (name === "_m_h5_tk" || name === "_m_h5_tk_enc") jar[name] = pair.slice(i + 1).trim();
        }
      });
    });
    cookie = Object.keys(jar).map(k => k + "=" + jar[k]).join("; ");
  }
  function headers(asac) {
    const hd = { cookie: cookie, "user-agent": ua, accept: "application/json,text/plain,*/*", "accept-language": "zh-CN,zh;q=0.9", "content-type": "application/x-www-form-urlencoded", referer: "https://servicewechat.com/wxece3a9a4c82f58c9/831/page-frame.html", origin: "https://servicewechat.com", "x-tap": "wx", "x-utdid": (h + h).slice(0, 24), "x-ele-ua": eleUa };
    if (uid) hd["x-uid"] = uid;
    if (asac) hd.asac = asac;
    return hd;
  }
  async function prime() {
    if (token()) return true;
    const path = "/h5/mtop.alsc.user.session.ele.check/1.0/5.0/?jsv=2.7.5&appKey=" + APP_KEY + "&t=" + Date.now() + "&sign=0&api=mtop.alsc.user.session.ele.check&v=1.0&type=originaljson&dataType=json&data=%7B%7D";
    try { const r = await req("https://" + GATEWAY + path, headers()); absorb(r.headers); } catch (e) {}
    return !!token();
  }
  async function call(api, ver, data, asac, aladdin) {
    for (let attempt = 0; attempt < 3; attempt++) {
      let payloadObj = data;
      if (aladdin) payloadObj = Object.assign({}, data, { platform: "android", product: "eleme", prodVersion: "12.8.8", ttid: "android@eleme_android_12.8.8", locationInfos: JSON.stringify([JSON.stringify({ lng: lng, lat: lat })]) });
      const payload = JSON.stringify(payloadObj);
      const t = String(Date.now());
      const sign = md5(token() + "&" + t + "&" + APP_KEY + "&" + payload);
      const qsArr = ["jsv=2.7.5", "appKey=" + APP_KEY, "t=" + t, "sign=" + sign, "api=" + api, "v=" + ver, "type=originaljson", "dataType=json", "data=" + encodeURIComponent(payload)];
      if (aladdin) { qsArr.push("platform=android", "product=eleme", "prodVersion=12.8.8", "ttid=" + encodeURIComponent("android@eleme_android_12.8.8"), "locationInfos=" + encodeURIComponent(JSON.stringify([JSON.stringify({ lng: lng, lat: lat })]))); }
      const qs = qsArr.join("&");
      const hd = headers(asac);
      hd["x-eleme-requestid"] = md5(t + Math.random()).toUpperCase() + "|" + t;
      const r = await req("https://" + GATEWAY + "/h5/" + api + "/" + ver + "/5.0/?" + qs, hd);
      absorb(r.headers);
      const body = r.json || {};
      const ret = Array.isArray(body.ret) ? body.ret[0] || "" : String(body.ret || "");
      const out = { ok: ret.indexOf("SUCCESS") === 0, ret: ret, data: (body.data && body.data.data) || body.data || {} };
      if (/SESSION_EXPIRED|NOT_LOGIN|USER_STATUS_ERROR/i.test(ret)) { dead = true; return out; }
      if (/TOKEN_EMPTY|TOKEN_EXOIRED|TOKEN_EXPIRED/i.test(ret)) { await prime(); await sleep(400); continue; }
      return out;
    }
    return { ok: false, ret: "无响应", data: {} };
  }
  const inner = r => (r.data && r.data.data) || r.data || {};


  async function runTasks(biz, collectionId, label) {
    const locInfo = JSON.stringify([JSON.stringify({ lng: lng, lat: lat })]);
    const body = { bizScene: biz, accountPlan: "HAVANA_COMMON", longitude: lng, latitude: lat, locationInfos: locInfo, missionCollectionId: collectionId, launchChannels: "[]" };
    const first = await call("mtop.ele.biz.growth.task.core.querytask", "1.0", body, null, true);
    if (!first.ok) {
      if (/USER_VALIDATE/.test(first.ret)) { lines.push(label + "任务：需人机验证，请打开活动页手动过一次滑块"); return; }
      lines.push(label + "任务查询：" + first.ret.slice(0, 40)); return;
    }
    const list = (first.data && first.data.mlist) || [];
    if (!list.length) { lines.push(label + "任务：无任务"); return; }
    let acted = 0, limited = 0;
    for (const task of list) {
      const type = ((task.actionConfig || {}).actionType || "").toUpperCase();
      const kv = (task.actionConfig || {}).actionValue || {};
      if (type === "PAGEVIEW") {
        const stageTime = parseInt(kv.pageStageTime, 10);
        const payload = { sync: true, bizScene: biz, accountPlan: "HAVANA_COMMON", longitude: lng, latitude: lat, locationInfos: locInfo, collectionId: task.missionCollectionId, missionId: task.missionDefId, pageFrom: kv.pageSpm || "", actionCode: "PAGEVIEW", viewTime: String(stageTime > 0 ? stageTime : 15), asac: "alscFS8BNTO6jivYS7XOAM" };
        if (task.instanceId) payload.instanceId = task.instanceId;
        const r = await call("mtop.ele.biz.growth.task.event.pageview", "1.1", payload, "alscFS8BNTO6jivYS7XOAM", true);
        if (r.ok) acted++;
        else if (/405|行为受限/.test(r.ret)) { limited++; if (limited >= 20) break; }
        await sleep(3000 + Math.random() * 2000);
      } else if (type === "THIRD") {
        const scenceCode = kv.scenceCode || "";
        const finalStage = Number(kv.finalStageCount) || 1;
        let bizScene = String(task.missionDefId), done = false;
        for (let k = 0; k < finalStage; k++) {
          const now = Date.now();
          const payload = { bizScene: bizScene, latitude: lat, longitude: lng, riskScene: "duobao_external", eventType: "THIRD", eventSubType: "EVENT_FINISH", eventId: now, eventIdemPotent: now, eventTime: now, triggerType: "SYNC", collectionId: String(task.missionCollectionId), missionId: String(task.missionDefId), missionXId: task.missionXId || "", accountPlan: "HAVANA_COMMON", locationInfos: locInfo };
          const r = await call("mtop.ele.biz.growth.task.event.trigger", "1.1", payload, "2A21607NIIT1ND5C4YXJ6C", true);
          if (/417/.test(r.ret) && scenceCode && bizScene !== scenceCode) { bizScene = scenceCode; k--; await sleep(2000); continue; }
          if (r.ok) done = true;
          else if (/405|行为受限/.test(r.ret)) break;
          await sleep(2000 + Math.random() * 1000);
        }
        if (done) acted++;
      }
    }
    await sleep(2500);
    const second = await call("mtop.ele.biz.growth.task.core.querytask", "1.0", body, null, true);
    const fresh = (second.data && second.data.mlist) || [];
    let claimed = 0, reward = 0, blocked = 0;
    for (const task of fresh) {
      const stages = task.missionStageDTOS || [];
      let hit = null;
      for (const st of stages) {
        const sa = st.sourceAction || {};
        if (st.status === "FINISH" && st.rewardStatus !== "SUCCESS" && sa.actionSubtype !== "NO_REWARD" && sa.actionSubSubType !== "REWARD_SEND_AUTO" && sa.actionSubSubType !== "NOTIFY_REACH_STAGE") { hit = st; break; }
      }
      if (!hit) continue;
      const payload = { missionCollectionId: task.missionCollectionId, missionId: task.missionDefId, missionXId: task.missionXId, extInfo: JSON.stringify({ triggerScene: "MISSION_LIST" }), asac: "alscadOjfleDPawx9zVoT0", bizScene: biz, accountPlan: "HAVANA_COMMON", latitude: lat, longitude: lng, locationInfos: locInfo };
      if (task.instanceId) payload.instanceId = task.instanceId;
      if (hit.stageCount) payload.count = hit.stageCount;
      if (hit.stageSum) payload.sum = hit.stageSum;
      const r = await call("mtop.ele.biz.growth.task.core.receiveprize", "1.0", payload, "alscadOjfleDPawx9zVoT0", true);
      if (r.ok) { claimed++; reward += (hit.rewards || []).reduce((n, it) => n + Number(it.value || 0), 0); }
      else if (/RISK|risk_check_error|用户存在风险/.test(JSON.stringify(r.data) + r.ret)) blocked++;
      await sleep(2200 + Math.random() * 900);
    }
    lines.push(label + "任务：打点 " + acted + "/" + list.length + "，领奖 " + claimed + " 项" + (reward ? " +" + reward + " 星" : "") + (blocked ? "，被拦 " + blocked + " 项" : ""));
  }

  await prime();

  if (wanted.indexOf("etmd") >= 0) {
    try {
      const q = await call("mtop.koubei.interactioncenter.sign.component.querysigninfo", "1.0", { bizScene: "ETMD", latitude: lat, longitude: lng }, "alscTE55RJS59KBpKaL4kk");
      if (dead) { notify("登录态失效", "请打开淘宝闪购/饿了么页面重新捕获"); return; }
      const sd = inner(q);
      if (!q.ok) lines.push("免单签到查询：" + q.ret.slice(0, 40));
      else if (sd.signIn) lines.push("免单签到：今日已签（连签第 " + (sd.index || 1) + " 天）");
      else {
        const rs = await call("mtop.koubei.interactioncenter.sign.component.recordsignin", "1.1", { bizScene: "ETMD", latitude: lat, longitude: lng }, "alscTE55RJS59KBpKaL4kk");
        const rd = inner(rs);
        if (rs.ok) lines.push("免单签到：成功");
        else if (/HAS_SIGN_IN|ALREADY|已签到/i.test(JSON.stringify(rd) + rs.ret)) lines.push("免单签到：今日已签");
        else lines.push("免单签到未成：" + String(rd.errorMsg || rs.ret).slice(0, 40));
      }
      const home = await call("mtop.alsc.interact.et.md.homepage", "1.0", { bizScene: "ETMD", version: "1.10.29", latitude: lat, longitude: lng }, "alsc6AD8Rni21gsqJ5rceg");
      const mainPage = ((inner(home).mainPage || {}).data) || {};
      const text = JSON.stringify(mainPage);
      const m = /可抽(\d+)次/.exec(text) || /当前还有(\d+)次/.exec(text) || /还有(\d+)次/.exec(text) || /(\d+)次抽奖机会/.exec(text);
      let chances = m ? Number(m[1]) : 0;
      let draws = 0;
      const won = [];
      while (chances > 0 && draws < 6) {
        const r = await call("mtop.ele.growth.fission.client.etmd.et.icondraw", "1.0", { bizScene: "ETMD", version: "1.10.29", latitude: lat, longitude: lng, cityId: cityId, districtId: 0, provinceId: 0, token: "" }, "alsc6AD8Rni21gsqJ5rceg");
        const d = inner(r);
        if (r.ok && !d.errorCode) {
          draws++; chances--;
          const win = d.popupShareWinV2 || {};
          const cards = d.mainCard || d.cardList || [];
          const first = Array.isArray(cards) ? cards[0] || {} : {};
          won.push(win.prizeName || win.name || first.prizeName || first.name || first.title || "已抽");
          await sleep(1000);
        } else { lines.push("免单抽奖：" + String(d.errorMsg || d.errorCode || r.ret).slice(0, 40)); break; }
      }
      if (draws > 0) lines.push("免单抽奖：" + draws + " 次（" + won.join("、") + "）");
      else if (chances === 0) lines.push("免单抽奖：今日无机会");
    } catch (e) { lines.push("免单异常：" + e.message); }
  }

  if (wanted.indexOf("lucky") >= 0 && !dead) {
    try {
      const sq = await call("mtop.alsc.interact.playapp.signin.component.querysignin", "1.0", { bizScene: "interact_center", latitude: lat, longitude: lng }, "alscFS8BNTO6jivYS7XOAM");
      const sd = inner(sq).data || inner(sq);
      const payload0 = (sd.signInQueryPrizeDTOS || []).filter(x => x && x.today)[0] || {};
      const copyId = (sd.extInfo || {}).copyId || (payload0.extInfo || {}).copyId || st.copyId || "";
      if (copyId && copyId !== st.copyId) { st.copyId = copyId; }
      if (payload0.signIn) lines.push("幸运星：今日已签（连签第 " + (payload0.dayNo || 1) + " 天）");
      else if (!copyId) lines.push("幸运星：签到组件无数据（" + sq.ret.slice(0, 30) + "）");
      else {
        const award = ((payload0.extInfo || {}).stageAward || [])[0] || {};
        const payload = { bizScene: "interact_center", latitude: lat, longitude: lng, copyId: copyId };
        ["actCode", "sceneCode", "prizeMark", "signInDay"].forEach(k => { if (award[k] !== undefined && award[k] !== "") payload[k] = award[k]; });
        const order = sd.signInRewardStrategy === "SIGNIN_AND_RECEIVE"
          ? ["mtop.alsc.interact.playapp.signin.component.signinandreceive", "mtop.alsc.interact.playapp.signin.component.recordsignin"]
          : ["mtop.alsc.interact.playapp.signin.component.recordsignin", "mtop.alsc.interact.playapp.signin.component.signinandreceive"];
        let done = false, lastMsg = "";
        for (const api of order) {
          const r = await call(api, "1.0", payload, "alsc3Lhy681SA5TT4iLHgL3");
          const d = inner(r);
          if (r.ok) {
            const sum = (d.rewards || []).reduce((n, it) => n + Number(it.equityValue || it.prizeValue || it.value || 0), 0);
            lines.push("幸运星签到：成功" + (sum ? " +" + sum + " 星" : ""));
            done = true; break;
          }
          lastMsg = [d.errorMsg, d.errorCode, r.ret].filter(Boolean).join(" | ");
          if (/ALREADY|已签到|REPEAT|HAS_SIGN/i.test(lastMsg)) { lines.push("幸运星：今日已签"); done = true; break; }
        }
        if (!done) lines.push("幸运星签到未成：" + lastMsg.slice(0, 40));
      }
    } catch (e) { lines.push("幸运星异常：" + e.message); }
  }

  if (wanted.indexOf("task") >= 0 && !dead) {
    try { await runTasks("interact_center", "3112", "幸运星"); } catch (e) { lines.push("幸运星任务异常：" + e.message); }
    try { await runTasks("ETMD", "2602", "免单"); } catch (e) { lines.push("免单任务异常：" + e.message); }
  }

  st.cookie = cookie;
  save(st);
  notify("任务完成", lines.join("\n") || "无结果");
}
