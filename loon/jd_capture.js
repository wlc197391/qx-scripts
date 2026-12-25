try{
  const h=($request&&$request.headers)||{};
  const cookie=h.Cookie||h.cookie||'';
  const m=cookie.match(/(pt_key=[^;]+;?\s*pt_pin=[^;]+;?|pt_pin=[^;]+;?\s*pt_key=[^;]+;?)/);
  if(m){
    const ck=m[1].replace(/\s+/g,'');
    const old=$persistentStore.read('CookieJD');
    if(old!==ck){$persistentStore.write(ck,'CookieJD');$notification.post('京东京豆签到','CK 获取成功','每天 0:05 自动签到');}
  }
}catch(e){}
$done({});
