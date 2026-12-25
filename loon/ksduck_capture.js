// 快手招财鸭签名模板捕获: 存最新签名请求供定时任务重放 (仅本机)
try {
  const url = $request.url || "";
  const signed = url.indexOf("__NS_sig4") >= 0 || url.indexOf("__NS_sig3") >= 0;
  if (signed) {
    const isDuck = url.indexOf("/luckyDuck/") >= 0;
    const isReport = /task\/report|taskReward|reportTask/.test(url);
    if (isDuck || isReport) {
      let key;
      if (isDuck) {
        key = url.split("?")[0].replace("https://nebula.kuaishou.com/rest/n/encourage/game/luckyDuck/", "");
      } else {
        key = "report:" + url.split("?")[0].replace("https://nebula.kuaishou.com", "");
      }
      try { const b = JSON.parse($request.body || "{}"); if (b.activenessTaskId) key += ":" + b.activenessTaskId; if (b.taskId) key += ":" + b.taskId; } catch (e) {}
      const tpl = JSON.parse($persistentStore.read("ksduck_templates_v1") || "{}");
      tpl[key] = { t: Date.now(), method: $request.method, url: url, headers: $request.headers || {}, body: $request.body || "" };
      $persistentStore.write(JSON.stringify(tpl), "ksduck_templates_v1");
      console.log("[招财鸭] 捕获签名模板 " + key);
    }
  }
} catch (e) { console.log("[招财鸭] capture err " + e); }
$done({});
