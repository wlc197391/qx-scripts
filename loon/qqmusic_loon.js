// QQ音乐签到 Loon 适配版
// 原 QX 脚本: https://raw.githubusercontent.com/ZenmoFeiShi/Qx/refs/heads/main/teld.js
// 原理: 定义 QX 的 $prefs/$notify/$task.fetch 兼容层, 再加载原脚本执行, 原逻辑一行不改

var $prefs = {
  valueForKey: function (key) { return $persistentStore.read(key); },
  setValueForKey: function (value, key) { return $persistentStore.write(value, key); },
  removeValueForKey: function (key) { return $persistentStore.write(null, key); }
};

var $notify = function (title, subtitle, body) {
  if (typeof $argument !== "undefined" && $argument && $argument.notify === false) return;
  $notification.post(title || "", subtitle || "", body || "");
};

var $task = {
  fetch: function (options) {
    return new Promise(function (resolve, reject) {
      var method = String(options.method || "GET").toLowerCase();
      var req = { url: options.url, headers: options.headers || {}, body: options.body };
      var cb = function (error, response, data) {
        if (error) reject(error);
        else resolve({ statusCode: response.status, headers: response.headers, body: data });
      };
      if (method === "post") $httpClient.post(req, cb);
      else $httpClient.get(req, cb);
    });
  }
};

$httpClient.get(
  "https://raw.githubusercontent.com/ZenmoFeiShi/Qx/refs/heads/main/qqmusic.js?v=2.0.1",
  function (error, response, data) {
    if (error || !data) {
      $notification.post("QQ音乐", "脚本加载失败", String(error || "empty"));
      $done({});
      return;
    }
    try {
      eval(data);
    } catch (e) {
      console.log("[QQ音乐] 执行失败: " + (e && e.message || e));
      $done({});
    }
  }
);
