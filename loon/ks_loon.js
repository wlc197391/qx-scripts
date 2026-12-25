// 快手极速版 Loon 简化版: 签到 / 任务卡领奖 / 宝箱(可开时) / 余额
// 由青龙脚本 ks_nebula_daily.js 移植普通逻辑; 不含需 __NS_sig3 签名的任务上报与点击上报
// 前提: 捕获到的 Cookie 为 App 包 (含 egid + kuaishou.api_st), 写接口免签名可用
const NAME = "快手极速版";
const KEY = "ks_loon_cookie_v1";
const HOST = "https://nebula.kuaishou.com";
const HOST_ENC = "https://encourage.kuaishou.com";
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 ksNebula/14.9.21.4453 ISLP/0 KDT/PHONE NetType/WIFI locale/zh-Hans WebViewType/WK";
const arg = (typeof $argument !== "undefined" && $argument) || {};

function notify(title, body) { if (arg.notify !== false) $notification.post(NAME, title, body || ""); }
function load() { try { return JSON.parse($persistentStore.read(KEY) || "{}"); } catch (e) { return {}; } }
function save(v) { $persistentStore.write(JSON.stringify(v), KEY); }
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
function header(headers, name) {
  const ks = Object.keys(headers || {});
  for (let i = 0; i < ks.length; i++) if (ks[i].toLowerCase() === name.toLowerCase()) return String(headers[ks[i]] || "");
  return "";
}
function parseCookie(str) {
  const jar = {};
  String(str || "").split(";").forEach(p => { const i = p.indexOf("="); if (i > 0) jar[p.slice(0, i).trim()] = p.slice(i + 1).trim(); });
  return jar;
}
function plain(s) { return String(s == null ? "" : s).replace(/<[^>]+>/g, ""); }

// ---- capture ----
if (typeof $request !== "undefined" && $request && $request.url) {
  try {
    const cookie = header($request.headers, "Cookie");
    const jar = parseCookie(cookie);
    if (!jar.egid && !jar["kuaishou.api_st"] && !jar.userId) {
      // 诊断: 请求命中了但没带 CK 字段, 10 分钟最多提示一次
      const st = load();
      if (!st.cookie && Date.now() - (st.diagAt || 0) > 600000) {
        st.diagAt = Date.now(); save(st);
        notify("捕获诊断", "请求已命中但没带 CK 字段（Cookie " + (cookie ? "有但缺 egid/api_st/userId" : "为空") + "），请在赚钱页多停留/刷新");
      }
    }
    if (jar.egid || jar["kuaishou.api_st"] || jar.userId) {
      const old = load();
      const merged = Object.assign({}, parseCookie(old.cookie || ""), jar);
      if (merged.kpn && !/NEBULA/i.test(merged.kpn)) merged.kpn = "KUAISHOU_NEBULA";
      const next = { cookie: Object.keys(merged).map(k => k + "=" + merged[k]).join("; "), updatedAt: Date.now() };
      if (next.cookie !== old.cookie) {
        save(next);
        const isApp = !!merged.egid && !!merged["kuaishou.api_st"];
        notify(old.cookie ? "CK 已刷新" : "CK 获取成功", isApp ? "App 包登录态已保存，定时任务将自动执行" : "已保存，但缺 egid/api_st，写接口可能被签名拦");
      }
    }
  } catch (e) { console.log("[快手极速版] 捕获失败: " + e); }
  $done({});
} else {
  run().then(() => $done(), e => { notify("任务异常", String(e && e.message || e).slice(0, 120)); $done(); });
}

// ---- http ----
function req(method, url, headers, body) {
  return new Promise((resolve, reject) => {
    const opts = { url: url, headers: headers || {}, timeout: 20000 };
    if (body !== undefined) opts.body = body;
    const cb = (err, resp, data) => {
      if (err) return reject(new Error(/timeout/i.test(String(err)) ? "请求超时" : String(err).slice(0, 80)));
      let json = null;
      try { json = JSON.parse(data || ""); } catch (e) {}
      resolve({ status: resp && resp.status, headers: (resp && resp.headers) || {}, json: json, text: data || "" });
    };
    if (method === "GET") $httpClient.get(opts, cb); else $httpClient.post(opts, cb);
  });
}

async function run() {
  const saved = load();
  if (!saved.cookie) { notify("尚未获取 CK", "请打开快手极速版赚钱页一次，自动捕获登录态"); return; }
  const jar = parseCookie(saved.cookie);
  const wanted = String(arg.tasks || "sign,cards,box").split(",").map(s => s.trim());
  const lines = [];
  let gain = 0;

  function cookieHeader() { return Object.keys(jar).map(k => k + "=" + jar[k]).join("; "); }
  async function call(path, o) {
    o = o || {};
    let url = (o.host || HOST) + path;
    if (o.params) {
      const q = Object.keys(o.params).map(k => encodeURIComponent(k) + "=" + encodeURIComponent(o.params[k])).join("&");
      if (q) url += "?" + q;
    }
    const headers = {
      "User-Agent": UA, Accept: "application/json, text/plain, */*",
      "Accept-Language": "zh-CN,zh-Hans;q=0.9",
      Referer: o.referer || HOST + "/nebula/task/cash?layoutType=4",
      Origin: HOST, Cookie: cookieHeader()
    };
    const method = (o.method || "GET").toUpperCase();
    let body;
    if (method !== "GET") { body = JSON.stringify(o.body || {}); headers["Content-Type"] = "application/json"; }
    const r = await req(method, url, headers, body);
    const sc = header(r.headers, "set-cookie");
    if (sc) { const kv = sc.split(";")[0]; const i = kv.indexOf("="); if (i > 0) jar[kv.slice(0, i).trim()] = kv.slice(i + 1).trim(); }
    return r;
  }
  const ok = r => !!(r && r.json && Number(r.json.result) === 1);
  function why(r) {
    if (!r || !r.json) return "HTTP " + (r && r.status) + " 非 JSON";
    const code = Number(r.json.result);
    if (code === 50) return "签名未通过（Cookie 可能不是 App 包）";
    if (code === 2) return "会话异常（Cookie 可能失效）";
    return "result=" + code + " " + plain(r.json.error_msg || r.json.msg || "");
  }

  // 探活 + 余额
  const base = await call("/rest/n/nebula/activity/earn/overview/basicInfo");
  if (!ok(base)) { notify("会话失效", why(base) + "，请打开快手极速版赚钱页重新捕获"); return; }
  const bd = base.json.data || {};
  const coin0 = Number(bd.totalCoin || 0);
  lines.push((bd.userName || "账号") + " 金币 " + coin0 + (bd.totalCash != null ? "，可提现 " + bd.totalCash + " 元" : ""));

  if (wanted.indexOf("sign") >= 0) {
    try {
      const r = await call("/rest/wd/encourage/unionTask/signIn/report", {
        method: "GET", params: { source: "cash" },
        referer: HOST_ENC + "/kwai/calendar?layoutType=4&source=card"
      });
      const code = r.json ? Number(r.json.result) : -1;
      if (code === 1) {
        const d = r.json.data || {}; const rr = d.reportRewardResult || {}; const toast = rr.awardToast || {};
        const amt = Number(toast.amount || (toast.title && toast.title.rewardCount) || rr.awardAmount || 0);
        gain += amt; lines.push("签到：成功" + (amt ? " +" + amt : ""));
      } else if (code === 102006) lines.push("签到：今日已签");
      else lines.push("签到失败：" + why(r));
    } catch (e) { lines.push("签到异常：" + e.message); }
    await sleep(1500);
  }

  if (wanted.indexOf("cards") >= 0) {
    try {
      const r = await call("/rest/n/nebula/activity/earn/overview/taskCard/list", { params: { source: "cash" } });
      if (!ok(r)) lines.push("任务卡：" + why(r));
      else {
        const cards = ((r.json.data || {}).taskCards) || [];
        let claimed = 0, claimable = 0;
        for (const c of cards) {
          const d = c.taskCardShowDetail || {}; const p = d.progressArea || {};
          if (!p.canReward || !d.taskId) continue;
          claimable++;
          const rr = await call("/rest/n/nebula/task/reward", { method: "POST", body: { taskId: d.taskId } });
          const code = rr.json ? Number(rr.json.result) : -1;
          if (code === 1) { claimed++; gain += Number(((rr.json.data || {}).popup || {}).amount || 0); }
          else if (code !== 90107) lines.push("任务卡「" + plain(d.title || "") + "」：" + why(rr));
          await sleep(1500);
        }
        lines.push("任务卡：可领 " + claimable + "，已领 " + claimed);
      }
    } catch (e) { lines.push("任务卡异常：" + e.message); }
  }

  if (wanted.indexOf("box") >= 0) {
    try {
      const info = await call("/rest/wd/encourage/unionTask/treasureBox/info");
      if (!ok(info)) lines.push("宝箱：" + why(info));
      else {
        const d = info.json.data || {};
        const ti = d.appTimerReportInfo || null;
        const needFill = !!ti && Number(ti.reportCount || 0) < Number(ti.stageCompleteAmount || 0);
        const remain = Number(d.remainSeconds || 0);
        if (needFill) lines.push("宝箱：进度未满（" + (ti.reportCount || 0) + "/" + (ti.stageCompleteAmount || 0) + "），需在 App 内攒进度");
        else if (remain > 0) lines.push("宝箱：冷却中，剩 " + remain + " 秒");
        else {
          const r = await call("/rest/wd/encourage/unionTask/treasureBox/report", { method: "POST", body: {} });
          const code = r.json ? Number(r.json.result) : -1;
          if (code === 1) {
            const rd = r.json.data || {}; const title = rd.title || {};
            if (Number(rd.type) === 1) { const g = Number(title.rewardCount || 0); gain += g; lines.push("宝箱：+" + g + (title.rewardUnit || "金币")); }
            else lines.push("宝箱：" + (plain(title.text || "") || "暂不可开"));
          } else lines.push("宝箱失败：" + why(r));
        }
      }
    } catch (e) { lines.push("宝箱异常：" + e.message); }
  }

  // 回写 Cookie (Set-Cookie 可能更新)
  save({ cookie: cookieHeader(), updatedAt: Date.now() });
  if (gain > 0) lines.push("本轮金币：+" + gain);
  notify(gain > 0 ? "任务完成 +" + gain + " 金币" : "任务完成", lines.join("\n"));
}
