(function(root){
  const data=typeof require==='function'&&typeof module!=='undefined'?require('./data.js'):root.FootballData;
  const scoring=typeof require==='function'&&typeof module!=='undefined'?require('./scoring.js'):root.FootballScoring;
  const {DIMENSIONS}=data;
  const SCHEMA_VERSION=2;
  const STORAGE_PREFIX='football-persona:v0.4:';
  const LEGACY_PREFIX='football-persona:v0.3:';
  const DRAFT_KEY=`${STORAGE_PREFIX}draft`;

  function randomId(prefix){
    const bytes=new Uint8Array(12);
    if(root.crypto?.getRandomValues)root.crypto.getRandomValues(bytes);else for(let i=0;i<bytes.length;i++)bytes[i]=Math.floor(Math.random()*256);
    return `${prefix}_${Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')}`;
  }
  function encode(payload){
    const json=JSON.stringify(payload);
    const bytes=new TextEncoder().encode(json);
    let binary='';bytes.forEach(byte=>binary+=String.fromCharCode(byte));
    const b64=typeof btoa==='function'?btoa(binary):Buffer.from(binary,'binary').toString('base64');
    return b64.replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  }
  function decode(value){
    if(typeof value!=='string'||!value||value.length>12000)throw new Error('链接数据为空或过长');
    const padded=value.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((value.length+3)%4);
    let binary;
    try{binary=typeof atob==='function'?atob(padded):Buffer.from(padded,'base64').toString('binary')}catch(_){throw new Error('链接数据无法解码')}
    try{return JSON.parse(new TextDecoder().decode(Uint8Array.from(binary,c=>c.charCodeAt(0))))}catch(_){throw new Error('链接数据已经损坏')}
  }
  function assertText(value,label,max=40){if(typeof value!=='string'||!value.trim()||value.length>max)throw new Error(`${label}无效`)}
  function validatePayload(payload,type){
    if(!payload||typeof payload!=='object'||Array.isArray(payload))throw new Error('链接内容无效');
    if(payload.schemaVersion!==SCHEMA_VERSION)throw new Error('这个链接来自不受支持的版本');
    if(payload.type!==type)throw new Error('链接类型不匹配');
    assertText(payload.caseId,'档案编号',80);
    if(type==='invite'){
      if(!Number.isInteger(payload.friendSlot)||payload.friendSlot<0||payload.friendSlot>2)throw new Error('邀请位无效');
      assertText(payload.ownerName,'昵称',20);
      if(!Array.isArray(payload.claims)||payload.claims.length!==5)throw new Error('五条核验陈述不完整');
      payload.claims.forEach(claim=>{if(!DIMENSIONS.includes(claim.dim)||!['high','low'].includes(claim.polarity))throw new Error('核验维度无效');assertText(claim.text,'核验陈述',100)});
    }else{
      assertText(payload.responseId,'回传编号',80);
      if(!Number.isInteger(payload.friendSlot)||payload.friendSlot<0||payload.friendSlot>2)throw new Error('回传邀请位无效');
      assertText(payload.friendName,'朋友称呼',20);
      if(!Array.isArray(payload.feedback)||payload.feedback.length!==5)throw new Error('五条朋友反馈不完整');
      payload.feedback.forEach(item=>{if(!DIMENSIONS.includes(item.dim)||!Number.isFinite(item.value)||item.value<0||item.value>100)throw new Error('朋友反馈无效')});
    }
    return payload;
  }
  function parseHash(hash){
    const raw=(hash||'').replace(/^#/,'');if(!raw)return null;
    const at=raw.indexOf('=');if(at<1)throw new Error('无法识别这个分享链接');
    const key=raw.slice(0,at),type=key==='invite'?'invite':key==='response'?'response':null;
    if(!type)throw new Error('无法识别这个分享链接');
    return validatePayload(decode(raw.slice(at+1)),type);
  }
  function makeHash(type,payload){return `#${type}=${encode({...payload,schemaVersion:SCHEMA_VERSION,type})}`}
  function makeUrl(type,payload,base){return `${(base||'').split('#')[0]}${makeHash(type,payload)}`}
  function caseKey(caseId){return `${STORAGE_PREFIX}case:${caseId}`}
  function saveCase(record,storage=root.localStorage){storage.setItem(caseKey(record.caseId),JSON.stringify(record));storage.setItem(`${STORAGE_PREFIX}active`,record.caseId);return record}
  function loadCase(caseId,storage=root.localStorage){try{return JSON.parse(storage.getItem(caseKey(caseId))||storage.getItem(`${LEGACY_PREFIX}case:${caseId}`)||'null')}catch(_){return null}}
  function loadActiveCase(storage=root.localStorage){const id=storage.getItem(`${STORAGE_PREFIX}active`)||storage.getItem(`${LEGACY_PREFIX}active`);return id?loadCase(id,storage):null}
  function saveDraft(draft,storage=root.localStorage){storage.setItem(DRAFT_KEY,JSON.stringify(draft))}
  function loadDraft(storage=root.localStorage){try{return JSON.parse(storage.getItem(DRAFT_KEY)||storage.getItem(`${LEGACY_PREFIX}draft`)||'null')}catch(_){return null}}
  function clearDraft(storage=root.localStorage){storage.removeItem(DRAFT_KEY);storage.removeItem(`${LEGACY_PREFIX}draft`)}
  function newCase(name,answers,scores,persona){
    const now=new Date().toISOString();
    return {schemaVersion:SCHEMA_VERSION,caseId:randomId('case'),name,answers:[...answers],scores:{...scores},personaId:persona.id,createdAt:now,updatedAt:now,slots:[0,1,2].map(friendSlot=>({friendSlot,status:'idle'})),responses:[]};
  }
  function invitePayload(record,friendSlot){
    const dims=scoring.verificationDimensions(record.scores,friendSlot);
    const claims=scoring.buildClaims(record.scores,dims).map(({dim,polarity,text})=>({dim,polarity,text}));
    return {caseId:record.caseId,friendSlot,ownerName:record.name,personaId:record.personaId,claims,createdAt:new Date().toISOString()};
  }
  function responsePayload(invite,friendName,levels){
    if(!Array.isArray(levels)||levels.length!==5)throw new Error('请完成五条核验');
    const feedback=invite.claims.map((claim,index)=>{
      const level=levels[index];
      if(![1,.5,-.5,-1].includes(level))throw new Error('核验选择无效');
      const highValue={1:82,.5:66,'-0.5':38,'-1':18}[level];
      return {dim:claim.dim,level,value:claim.polarity==='high'?highValue:100-highValue};
    });
    return {caseId:invite.caseId,responseId:randomId('resp'),friendSlot:invite.friendSlot,friendName:friendName.trim(),feedback,createdAt:new Date().toISOString()};
  }
  function firstAvailableSlot(record){
    if(!record||!Array.isArray(record.slots)||!Array.isArray(record.responses))return null;
    const occupied=new Set(record.responses.map(item=>item.friendSlot));
    const slot=record.slots.find(item=>!occupied.has(item.friendSlot));
    return slot?slot.friendSlot:null;
  }
  function localResponsePayload(record,friendName,levels){
    const friendSlot=firstAvailableSlot(record);
    if(friendSlot===null)return {status:'full',response:null};
    const invite=invitePayload(record,friendSlot);
    return {status:'ready',response:responsePayload(invite,friendName,levels)};
  }
  function markWaiting(record,slot){record.slots[slot]={friendSlot:slot,status:'waiting',invitedAt:new Date().toISOString()};record.updatedAt=new Date().toISOString();return record}
  function importResponse(record,response){
    validatePayload({...response,schemaVersion:SCHEMA_VERSION,type:'response'},'response');
    if(record.caseId!==response.caseId)return {status:'wrong-case',record};
    if(record.responses.some(item=>item.responseId===response.responseId))return {status:'duplicate',record};
    const occupied=record.responses.find(item=>item.friendSlot===response.friendSlot);
    if(occupied)return {status:'slot-filled',record};
    record.responses.push(response);
    record.slots[response.friendSlot]={friendSlot:response.friendSlot,status:'received',responseId:response.responseId,friendName:response.friendName,receivedAt:new Date().toISOString()};
    record.updatedAt=new Date().toISOString();
    return {status:'imported',record};
  }
  function aggregate(record){
    const stats={};
    DIMENSIONS.forEach(dim=>{
      const values=record.responses.flatMap(r=>r.feedback.filter(f=>f.dim===dim).map(f=>f.value));
      if(!values.length){stats[dim]={count:0,average:null,spread:null};return}
      const average=values.reduce((a,b)=>a+b,0)/values.length;
      const variance=values.reduce((sum,v)=>sum+Math.pow(v-average,2),0)/values.length;
      stats[dim]={count:values.length,average:Math.round(average),spread:Math.round(Math.sqrt(variance))};
    });
    const covered=DIMENSIONS.filter(dim=>stats[dim].count>0);
    const friendScores=Object.fromEntries(covered.map(dim=>[dim,stats[dim].average]));
    const ratings=record.responses.reduce((n,r)=>n+r.feedback.length,0);
    const friendPersona=covered.length>=5&&ratings>=5?scoring.classifyPersona(friendScores,covered):null;
    const friendFactor=Math.min(record.responses.length/3,1);
    const coverageFactor=covered.length/5;
    const comparable=covered.filter(dim=>stats[dim].count>=2);
    const consistencyFactor=comparable.length?Math.max(0,1-comparable.reduce((sum,dim)=>sum+stats[dim].spread,0)/comparable.length/32):.5;
    const evidenceCompleteness=Math.round(100*(.40*friendFactor+.35*coverageFactor+.25*consistencyFactor));
    const stage=record.responses.length===0?'waiting':record.responses.length===1||covered.length<4?'initial':record.responses.length<3||covered.length<5?'forming':'stable';
    return {stats,covered,missing:DIMENSIONS.filter(d=>!covered.includes(d)),friendScores,friendPersona,evidenceCompleteness,confidence:evidenceCompleteness,consistencyFactor,stage};
  }
  const api={SCHEMA_VERSION,STORAGE_PREFIX,DRAFT_KEY,randomId,encode,decode,parseHash,makeHash,makeUrl,saveCase,loadCase,loadActiveCase,saveDraft,loadDraft,clearDraft,newCase,invitePayload,responsePayload,firstAvailableSlot,localResponsePayload,markWaiting,importResponse,aggregate,validatePayload};
  root.FootballShare=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
