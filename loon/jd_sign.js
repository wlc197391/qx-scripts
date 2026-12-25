const UA='Mozilla/5.0 (iPhone; CPU iPhone OS 15_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.0 Mobile/15E148 Safari/604.1';
function uuid(){return 'xxxxxxxxxxxx4xxxyxxxxxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return (c==='x'?r:(r&0x3|0x8)).toString(16);});}
function api(cookie,fid,body){
  return new Promise(res=>{
    const ts=Date.now();
    const url=`https://api.m.jd.com/client.action?functionId=${fid}&appid=ld&client=android&clientVersion=11.0.0&networkType=wifi&osVersion=31&uuid=${uuid()}&timestamp=${ts}`;
    $httpClient.post({url,headers:{'User-Agent':UA,'Content-Type':'application/x-www-form-urlencoded; charset=UTF-8',Accept:'*/*',Cookie:cookie,Referer:'https://h5.m.jd.com/',Origin:'https://h5.m.jd.com'},body:'body='+encodeURIComponent(JSON.stringify(body))+'&build=167728',timeout:20000},(e,r,d)=>{
      if(e)return res({error:String(e)});
      try{res(JSON.parse(d));}catch(_){res({error:String(d).slice(0,100)});}
    });
  });
}
(async()=>{
  const cookie=$persistentStore.read('CookieJD');
  if(!cookie){$notification.post('京东京豆签到','未获取 CK','Safari 打开 home.m.jd.com 登录');return $done();}
  const body={flag:'cp_sign',version:2,channel:'签到领京豆'};
  await api(cookie,'signBeanIndex',body);
  const act=await api(cookie,'signBeanAct',body);
  let msg;
  if((act.success||act.code==='0'||act.code===0)&&!act.errorCode){
    const d=act.data||{};
    msg='签到成功'+(d.beanNum?(' +'+d.beanNum+' 京豆'):(d.message?(' '+d.message):''));
  }else msg='签到结果：'+(act.errorMessage||act.message||act.echo||act.error||JSON.stringify(act).slice(0,80));
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  let done=0;const logs=[];
  try{
    await api(cookie,'beanHomeIconDoTask',{flag:'0',viewChannel:'myjd'});
    await sleep(3000);
    const r2=await api(cookie,'beanHomeIconDoTask',{flag:'1',viewChannel:'AppHome'});
    if((r2.code==='0'||r2.code===0)&&!r2.errorCode){done++;logs.push('逛首页OK');}
    const res=await api(cookie,'beanTaskList',{viewChannel:'AppHome',beanVersion:1});
    const tasks=(res.data&&res.data.taskInfos)||[];
    for(const t of tasks){
      if(done>=10)break;
      if((t.times||0)>=(t.maxTimes||1))continue;
      for(const sub of (t.subTaskVOS||[])){
        if(sub.status!==1||!sub.taskToken)continue;
        const r1=await api(cookie,'beanDoTask',{actionType:1,taskToken:sub.taskToken});
        if(t.taskType===8||t.taskType===9){
          await sleep(Math.min(t.waitDuration||5,15)*1000+2000);
          const r0=await api(cookie,'beanDoTask',{actionType:0,taskToken:sub.taskToken});
          if((r0.code==='0'||r0.code===0)&&!r0.errorCode){done++;logs.push(t.taskName+'OK');}
        }else if((r1.code==='0'||r1.code===0)&&!r1.errorCode){done++;logs.push(t.taskName+'OK');}
        await sleep(4000);
        break;
      }
    }
  }catch(e){logs.push('任务异常');}
  $notification.post('京东京豆签到',msg+'；任务完成'+done+'个',logs.join(' '));
  $done();
})();
