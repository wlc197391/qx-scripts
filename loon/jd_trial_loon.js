// 京东试用领京豆 Loon 适配版
// 上游 QX 打包版: https://github.com/xiaotaiye88/qx-jd-scripts (jd_deliverySign_sign.qx.js, 上游 6dylan6/jdpro)
// 复用已有 CookieJD 存储, 注入为 JD_COOKIE 环境变量
var $prefs = {
  valueForKey: function (key) {
    if (key === 'CookiesJD') {
      var ck2 = $persistentStore.read('CookieJD');
      if (ck2) return JSON.stringify([{ cookie: ck2 }]);
      return null;
    }
    if (key === 'JD_ENV_JSON') {
      var ck = $persistentStore.read('CookieJD');
      if (ck) return JSON.stringify({ JD_COOKIE: ck });
      return null;
    }
    return $persistentStore.read(key);
  },
  setValueForKey: function (value, key) { return $persistentStore.write(value, key); }
};
var $notify = function (title, subtitle, body) {
  if (typeof $argument !== "undefined" && $argument && $argument.notify === false) return;
  $notification.post(title || "", subtitle || "", body || "");
};
var $task = {
  fetch: function (options) {
    return new Promise(function (resolve, reject) {
      var method = String(options.method || "GET").toLowerCase();
      var req = { url: options.url, headers: options.headers || {}, body: options.body, timeout: 30000 };
      var cb = function (error, response, data) {
        if (error) reject({ error: String(error) });
        else resolve({ statusCode: response.status, headers: response.headers, body: data });
      };
      if (method === "post") $httpClient.post(req, cb);
      else $httpClient.get(req, cb);
    });
  }
};
if (!$persistentStore.read('CookieJD')) {
  $notification.post("京东试用领京豆", "未获取 CK", "Safari 打开 home.m.jd.com 登录捕获");
  $done({});
} else {
  $httpClient.get(
    { url: "https://raw.githubusercontent.com/xiaotaiye88/qx-jd-scripts/master/scripts/jd_trial_bean.qx.js", timeout: 30000 },
    function (error, response, data) {
      if (error || !data) {
        $notification.post("京东试用领京豆", "脚本加载失败", String(error || "empty"));
        $done({});
        return;
      }
      try { eval(data); } catch (e) {
        console.log("[京东试用领京豆] 执行失败: " + (e && e.message || e));
        $notification.post("京东试用领京豆", "执行失败", String(e && e.message || e));
        $done({});
      }
    }
  );
}
