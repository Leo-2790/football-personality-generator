const {DIMENSIONS,LABELS,PERSONAS,QUESTIONS,SCENES}=FootballData;
const {scoreAnswers,classifyPersona,buildClaims,rankedDimensions}=FootballScoring;
const Share=FootballShare;
const isEn=FootballI18n?.language==='en';
const $=selector=>document.querySelector(selector);
const $$=selector=>[...document.querySelectorAll(selector)];
const views=$$('.view');
const motionReduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const state={name:'',answers:[],scores:null,persona:null,record:null,invite:null,verifyIndex:0,verifyLevels:[],localInvite:null,localVerifyIndex:0,localVerifyLevels:[],localSubmitting:false,questionIndex:0,visited:new Set(),transitioning:false};
let sceneTimer=null,toastTimer=null;

function clearSceneTimer(){if(sceneTimer){clearTimeout(sceneTimer);sceneTimer=null}}
function toast(message){const el=$('#toast');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),1900)}
function show(id){views.forEach(v=>v.classList.toggle('active',v.id===id));$$('[data-name]').forEach(el=>el.textContent=state.name);updateStepper(id);scrollTo(0,0)}
function updateStepper(id){const map={setup:0,quiz:0,'self-result':1,'case-dashboard':2,'local-friend-intro':2,'local-verify':2,'local-friend-done':2,'friend-intro':2,verify:2,'friend-done':2,final:3,'link-error':0},index=map[id]??0;$$('[data-step]').forEach((el,i)=>{el.classList.toggle('current',i===index);el.classList.toggle('done',i<index)});$('#mobileStep').textContent=isEn?`Step ${index+1} / 4`:`第 ${index+1} / 4 步`}
function setHashless(){history.replaceState(null,'',location.href.split('#')[0])}
function copyText(text,success){if(navigator.clipboard?.writeText)return navigator.clipboard.writeText(text).then(()=>toast(success));const area=document.createElement('textarea');area.value=text;document.body.append(area);area.select();document.execCommand('copy');area.remove();toast(success);return Promise.resolve()}
function showLinkError(title,message){$('#linkErrorTitle').textContent=title;$('#linkErrorMessage').textContent=message;show('link-error')}

function bars(scores,stats){return DIMENSIONS.map(dim=>{const verified=stats?.[dim]?.count;return `<div class="bar-row"><span>${LABELS[dim]}</span><div class="bar"><i style="width:${scores[dim]}%"></i></div><b>${scores[dim]}${verified?`<small> · ${verified}${isEn?' checks':'人'}</small>`:''}</b></div>`}).join('')}
function claimPreview(scores){return rankedDimensions(scores).map((dim,i)=>`<div class="claim-item"><b>0${i+1}</b><span>“${FootballScoring.claimText(dim,scores[dim])}”</span><small>${LABELS[dim]}</small></div>`).join('')}

function startNewQuiz(name){clearSceneTimer();state.name=name.trim();state.answers=[];state.questionIndex=0;state.visited=new Set();state.transitioning=false;Share.saveDraft({schemaVersion:2,name:state.name,answers:[],questionIndex:0,updatedAt:new Date().toISOString()});renderQuestion();show('quiz')}
function resumeDraft(){const draft=Share.loadDraft();if(!draft||!draft.name)return;state.name=draft.name;state.answers=Array.isArray(draft.answers)?draft.answers:[];if(draft.completed&&state.answers.length===6){finishSelf(false);return}state.questionIndex=Math.min(Number.isInteger(draft.questionIndex)?draft.questionIndex:state.answers.length,5);state.visited=new Set(Array.from({length:state.questionIndex+1},(_,i)=>i));renderQuestion(true);show('quiz')}
function sceneConfig(){return SCENES[QUESTIONS[state.questionIndex].scene]}
function currentScene(){return $(`#${sceneConfig().id}`)}
function prepareScene(config){const branch=$(`#${config.branch}`);branch.removeAttribute('src');branch.alt='';config.types.forEach(type=>{const image=new Image();image.src=`assets/${config.dir}/${type}.png`})}
function revealDecision(){clearSceneTimer();const config=sceneConfig(),scene=currentScene();scene.classList.add('decision');$(`#${config.moment}`).textContent=config.decision;$('#scenarioOptions').classList.remove('waiting');$('#skipAnimation').hidden=true;state.transitioning=false}
function renderQuestion(skip=false){
  clearSceneTimer();state.transitioning=false;const question=QUESTIONS[state.questionIndex],config=sceneConfig(),scene=currentScene(),options=$('#scenarioOptions');
  $$('.match-scene').forEach(item=>item.hidden=true);scene.hidden=false;scene.className=config.className;prepareScene(config);
  $('#questionNumber').textContent=isEn?`Scenario ${state.questionIndex+1} / ${QUESTIONS.length}`:`场景 ${state.questionIndex+1} / ${QUESTIONS.length}`;$('#quizProgress').style.width=`${(state.questionIndex+1)/QUESTIONS.length*100}%`;
  $('#scenarioMeta').textContent=question.meta;$('#scenarioTitle').textContent=question.title;$('#scenarioPrompt').textContent=question.prompt;$('#backQuestion').style.visibility=state.questionIndex?'visible':'hidden';
  options.innerHTML=question.options.map((option,index)=>`<button class="option" data-option="${index}"><strong>${option.label}</strong><small>${option.hint}</small></button>`).join('');
  options.querySelectorAll('[data-option]').forEach(button=>button.onclick=()=>chooseAnswer(Number(button.dataset.option)));
  const instant=skip||state.visited.has(state.questionIndex)||motionReduced;
  state.visited.add(state.questionIndex);options.classList.toggle('waiting',!instant);$(`#${config.moment}`).textContent=instant?config.decision:config.start;$(`#${config.caption}`).textContent='';
  $('#skipAnimation').hidden=instant;
  if(instant){requestAnimationFrame(()=>scene.classList.add('decision'));return}
  state.transitioning=true;requestAnimationFrame(()=>requestAnimationFrame(()=>scene.classList.add('playing')));sceneTimer=setTimeout(revealDecision,config.delay);
}
function chooseAnswer(index){
  if(state.transitioning)return;state.transitioning=true;const question=QUESTIONS[state.questionIndex],config=sceneConfig(),scene=currentScene(),type=config.types[index],branch=$(`#${config.branch}`);
  state.answers[state.questionIndex]=index;state.answers.length=state.questionIndex+1;$('#scenarioOptions').classList.add('waiting');scene.classList.remove('decision');$(`#${config.moment}`).textContent=isEn?'Choice recorded':'选择已记录';$(`#${config.caption}`).textContent=config.captions[index];
  branch.alt=`${question.title}${isEn?': ':'：'}${question.options[index].label}`;branch.src=`assets/${config.dir}/${type}.png`;scene.classList.add(`outcome-${type}`);
  Share.saveDraft({schemaVersion:2,name:state.name,answers:[...state.answers],questionIndex:Math.min(state.questionIndex+1,5),updatedAt:new Date().toISOString()});
  sceneTimer=setTimeout(advanceQuestion,motionReduced?80:950);
}
function advanceQuestion(){clearSceneTimer();if(state.questionIndex<QUESTIONS.length-1){state.questionIndex++;renderQuestion()}else finishSelf(true)}
function finishSelf(persist=true){clearSceneTimer();state.scores=scoreAnswers(state.answers);state.persona=classifyPersona(state.scores);if(persist)Share.saveDraft({schemaVersion:2,name:state.name,answers:[...state.answers],questionIndex:5,completed:true,updatedAt:new Date().toISOString()});renderSelf();show('self-result')}
function renderSelf(){const p=state.persona;const lastQuestion=QUESTIONS[QUESTIONS.length-1],lastChoice=state.answers[QUESTIONS.length-1];$('#selfPersona').textContent=p.name;$('#selfDescription').textContent=p.definition;$('#selfRole').textContent=p.role;$('#selfTraits').innerHTML=p.traits.join('<br>');$('#selfMoment').textContent=lastChoice==null?(isEn?'You have not chosen your defining match moment yet':'你还没有选择关键比赛时刻'):(isEn?`89th-minute post-match interview: ${lastQuestion.options[lastChoice].label}`:`第 89 分钟赛后采访：${lastQuestion.options[lastChoice].label}`);$('#selfMisread').textContent=p.misread;$('#selfBars').innerHTML=bars(state.scores);$('#claimPreview').innerHTML=claimPreview(state.scores)}

function ensureCase(){if(!state.record){state.record=Share.newCase(state.name,state.answers,state.scores,state.persona);Share.saveCase(state.record);Share.clearDraft()}return state.record}
function createCase(){ensureCase();renderDashboard();show('case-dashboard')}
function stageCopy(stage){return (isEn?{waiting:'No teammate evidence yet',initial:'Initial contrast report',forming:'Friend impression forming',stable:'Stable · final personality report'}:{waiting:'还没有队友证词',initial:'初步对照报告',forming:'朋友印象形成中',stable:'较稳定 · 最终人格报告'})[stage]}
function renderDashboard(){
  const record=state.record,summary=Share.aggregate(record);state.name=record.name;
  $('#slotGrid').innerHTML=record.slots.map(slot=>{
    const copy=(isEn?{idle:['Not invited',slot.friendSlot===0?'Invite one friend to begin. Three make the report more stable.':`Optional evidence from friend ${slot.friendSlot+1}.`,'Copy invitation link'],waiting:['Waiting for return','Link created. After the check, your friend receives a result link.','Copy invitation again'],received:['Response received',`${slot.friendName}'s feedback is in the profile.`,'Complete']}:{idle:['尚未邀请',slot.friendSlot===0?'先邀请 1 位朋友就能开始。3 位朋友会让报告更稳定。':'可选的第 '+(slot.friendSlot+1)+' 位证词。','复制邀请链接'],waiting:['等待回传','链接已生成。朋友完成约 20–30 秒核验后，会得到一条回传链接。','再次复制邀请链接'],received:['已收到核验',`${slot.friendName} 的反馈已进入档案。`,'已完成']})[slot.status];
    return `<article class="slot-card"><div class="slot-index"><span>FRIEND SLOT 0${slot.friendSlot+1}</span><span class="slot-status ${slot.status}">${copy[0]}</span></div><h3>${isEn?`Friend ${slot.friendSlot+1}`:`第 ${slot.friendSlot+1} 位队友`}</h3><p>${copy[1]}</p><button class="secondary" data-invite-slot="${slot.friendSlot}" ${slot.status==='received'?'disabled':''}>${copy[2]}</button></article>`
  }).join('');
  $('#dashboardStage').textContent=stageCopy(summary.stage);$('#dashboardCoverage').textContent=`${summary.covered.length} / 5`;$('#dashboardFriends').textContent=`${record.responses.length} / 3`;$('#viewReport').disabled=!record.responses.length;
}
function copyInvite(slot){const payload=Share.invitePayload(state.record,slot),url=Share.makeUrl('invite',payload,location.href);Share.markWaiting(state.record,slot);Share.saveCase(state.record);renderDashboard();copyText(url,isEn?`Invitation link ${slot+1} copied`:`第 ${slot+1} 个邀请链接已复制`)}

function startLocalVerification(){
  const record=ensureCase(),slot=Share.firstAvailableSlot(record);
  if(slot===null){toast(isEn?'All three friend slots are complete':'三个朋友核验位都已完成');return false}
  state.localInvite=Share.invitePayload(record,slot);state.localVerifyIndex=0;state.localVerifyLevels=[];state.localSubmitting=false;state.transitioning=false;
  $('#localFriendName').value='';$('#startLocalVerify').disabled=true;show('local-friend-intro');return true
}
function renderLocalVerify(){
  const claim=state.localInvite.claims[state.localVerifyIndex];$('#localVerifyNumber').textContent=isEn?`Check ${state.localVerifyIndex+1} / 5`:`核验 ${state.localVerifyIndex+1} / 5`;$('#localVerifyProgress').style.width=`${(state.localVerifyIndex+1)/5*100}%`;$('#localFriendBadge').textContent=$('#localFriendName').value.trim();$('#localClaimText').textContent=`“${claim.text}”`;
  $('#localVerifyOptions').innerHTML=VERIFY_LEVELS.map((level,index)=>`<button class="option" data-local-level="${index}"><strong>${FootballI18n.t(level.label)}</strong><small>${FootballI18n.t(level.hint)}</small></button>`).join('')
}
function recordLocalVerify(index){
  if(state.localSubmitting)return;state.localSubmitting=true;state.localVerifyLevels[state.localVerifyIndex]=VERIFY_LEVELS[index].value;
  if(state.localVerifyIndex<4){state.localVerifyIndex++;renderLocalVerify();state.localSubmitting=false}else finishLocalVerification()
}
function finishLocalVerification(){
  if(!state.record||state.localVerifyLevels.length!==5){state.localSubmitting=false;toast(isEn?'Please complete all five checks':'请完成五条核验');return}
  const result=Share.localResponsePayload(state.record,$('#localFriendName').value.trim(),state.localVerifyLevels);
  if(result.status==='full'){state.localSubmitting=false;toast(isEn?'All three friend slots are complete':'三个朋友核验位都已完成');renderDashboard();show('case-dashboard');return}
  const imported=Share.importResponse(state.record,result.response);
  if(imported.status!=='imported'){state.localSubmitting=false;toast(imported.status==='duplicate'?(isEn?'This response has already been counted':'这条反馈已经计入'):(isEn?'This friend slot already has a response':'这个核验位已有反馈'));return}
  Share.saveCase(state.record);state.localInvite=null;state.localVerifyLevels=[];show('local-friend-done');sceneTimer=setTimeout(()=>{state.localSubmitting=false;renderReport()},motionReduced?80:1000)
}

function openInvite(invite){state.invite=invite;state.name=invite.ownerName;state.verifyIndex=0;state.verifyLevels=[];$('#inviteSlotNumber').textContent=invite.friendSlot+1;$('#invitePersona').textContent=PERSONAS[invite.personaId]?.name||(isEn?'a thoughtful player':'一名很有想法的球员');$('#friendName').value='';$('#startVerify').disabled=true;show('friend-intro')}
const VERIFY_LEVELS=[{label:'非常符合',hint:'这确实就是他。',value:1},{label:'比较符合',hint:'大部分时候是这样。',value:.5},{label:'不太符合',hint:'他可能高估自己了。',value:-.5},{label:'完全相反',hint:'真实情况恰好反过来。',value:-1}];
function renderVerify(){const claim=state.invite.claims[state.verifyIndex];$('#verifyNumber').textContent=isEn?`Check ${state.verifyIndex+1} / 5`:`核验 ${state.verifyIndex+1} / 5`;$('#verifyProgress').style.width=`${(state.verifyIndex+1)/5*100}%`;$('#friendBadge').textContent=$('#friendName').value.trim();$('#claimText').textContent=`“${claim.text}”`;$('#verifyOptions').innerHTML=VERIFY_LEVELS.map((level,index)=>`<button class="option" data-level="${index}"><strong>${FootballI18n.t(level.label)}</strong><small>${FootballI18n.t(level.hint)}</small></button>`).join('');$('#verifyOptions').querySelectorAll('[data-level]').forEach(button=>button.onclick=()=>recordVerify(Number(button.dataset.level)))}
function recordVerify(index){if(state.transitioning)return;state.verifyLevels[state.verifyIndex]=VERIFY_LEVELS[index].value;if(state.verifyIndex<4){state.verifyIndex++;renderVerify()}else finishFriend()}
function finishFriend(){const friendName=$('#friendName').value.trim(),response=Share.responsePayload(state.invite,friendName,state.verifyLevels),url=Share.makeUrl('response',response,location.href);$('#returnLink').value=url;const agrees=state.verifyLevels.filter(v=>v>0).length;$('#returnSummary').textContent=isEn?`You agreed with ${agrees} / 5 statements. Copy this result link and send it to the profile owner; it counts only after they open it.`:`你对 ${agrees} / 5 条说法表示认同。复制这条链接，发回给本人；本人打开后才会计入。`;show('friend-done')}

function contrastFor(record,summary){
  const gaps=summary.covered.map(dim=>({dim,gap:summary.stats[dim].average-record.scores[dim]})).sort((a,b)=>Math.abs(b.gap)-Math.abs(a.gap));
  if(isEn){
    if(!gaps.length)return {title:'Waiting for teammates',description:'No verification has arrived, so a contrast cannot form yet.'};
    const top=gaps[0];
    if(Math.abs(top.gap)<12)return {title:'Consistent Character',description:'So far, how teammates see you closely matches how you describe yourself.'};
    if(top.dim==='ball'&&top.gap>0)return {title:'Selective Team Player',description:'You think you distribute possession fairly; teammates remember the moments when you say “I’ll take it.”'};
    if(top.dim==='voice'&&top.gap>0)return {title:'The Quiet Player Who Is Actually Loud',description:'You think you only speak when needed. Your teammates hear a much louder presence.'};
    if(top.dim==='pressure'&&top.gap<0)return {title:'Sometimes Silent Under Pressure',description:'You believe you step up; teammates experience a more restrained version of that responsibility.'};
    if(top.dim==='team'&&top.gap<0)return {title:'Conditional Team Player',description:'You value the team, but teammates think that team orientation changes with the situation.'};
    if(top.dim==='risk'&&top.gap>0)return {title:'Cautious in Words, Adventurous in Action',description:'Your self-description is careful; teammates more often see unconventional choices.'};
    return {title:`${LABELS[top.dim]} perception gap`,description:`You and your teammates differ by ${Math.abs(top.gap)} points on ${LABELS[top.dim]}.`};
  }
  if(!gaps.length)return {title:'等待队友开口',description:'还没有收到核验，反差暂时无法形成。'};
  const top=gaps[0];
  if(Math.abs(top.gap)<12)return {title:'人设稳定选手',description:'目前队友看到的你，和你描述的自己相当接近。'};
  if(top.dim==='ball'&&top.gap>0)return {title:'选择性团队型球霸',description:'你觉得自己会合理分配球权，队友却更记得你关键时刻的“我来”。'};
  if(top.dim==='voice'&&top.gap>0)return {title:'自称低调的场上扩音器',description:'你以为自己只是适时提醒，队友听到的音量显然更大。'};
  if(top.dim==='pressure'&&top.gap<0)return {title:'逆风偶尔静音',description:'你相信自己会站出来，队友感受到的担当比本人版本更克制。'};
  if(top.dim==='team'&&top.gap<0)return {title:'有条件的团队型选手',description:'你重视团队，只是队友认为这种团队性会随局面改变。'};
  if(top.dim==='risk'&&top.gap>0)return {title:'嘴上求稳，脚下冒险',description:'你的自我描述偏谨慎，队友却更常看见你选择非常规路线。'};
  return {title:`${LABELS[top.dim]}认知错位`,description:`在${LABELS[top.dim]}上，你和队友的印象相差 ${Math.abs(top.gap)} 分。`};
}
function renderReport(){
  const record=state.record,summary=Share.aggregate(record),selfPersona=PERSONAS[record.personaId],contrast=contrastFor(record,summary);state.name=record.name;
  $('#reportStageKicker').textContent=stageCopy(summary.stage);$('#finalSelfPersona').textContent=selfPersona.name;$('#friendPersona').textContent=summary.friendPersona?summary.friendPersona.name:(isEn?'Friend impression still forming':'朋友印象仍在形成');$('#reportWitnesses').textContent=record.responses.length?(isEn?`Teammate evidence: ${record.responses.map(item=>item.friendName).join(', ')}`:`队友证词：${record.responses.map(item=>item.friendName).join('、')}`):(isEn?'No teammate evidence yet':'尚无队友证词');$('#finalPersona').textContent=contrast.title;$('#finalDescription').textContent=contrast.description;$('#confidence').textContent=`${summary.evidenceCompleteness}%`;$('#confidenceHint').textContent=isEn?`Verification completeness · ${stageCopy(summary.stage)} · ${record.responses.length} friends · ${summary.covered.length}/5 dimensions covered`:`核验完整度 · ${stageCopy(summary.stage)} · ${record.responses.length} 位朋友 · 覆盖 ${summary.covered.length}/5 维`;
  const lastChoice=record.answers?.[5];$('#reportSceneImage').src=lastChoice==null?'assets/scene6/decision.png':`assets/scene6/${SCENES.interview.types[lastChoice]}.png`;
  $('#compareRows').innerHTML=DIMENSIONS.map(dim=>{const stat=summary.stats[dim];if(!stat.count)return `<div class="compare-row"><strong>${LABELS[dim]}</strong><span>${record.scores[dim]}</span><span class="unverified">${isEn?'Not checked':'未核验'}</span><span class="unverified">${isEn?'No contrast yet':'未形成反差'}</span></div>`;const gap=stat.average-record.scores[dim],cls=Math.abs(gap)>=18?'gap-high':'gap-low',sample=stat.count===1?(isEn?'small sample':'样本较少'):(isEn?'spread':'分歧');return `<div class="compare-row"><strong>${LABELS[dim]}</strong><span>${record.scores[dim]}</span><span>${stat.average}<small class="verify-meta">${stat.count} ${isEn?'checks':'人核验'} · ${sample}${stat.count===1?'':' '+stat.spread}</small></span><span class="${cls}">${gap>0?'+':''}${gap}</span></div>`}).join('');
  const diffs=summary.covered.map(dim=>({dim,gap:summary.stats[dim].average-record.scores[dim]})).sort((a,b)=>Math.abs(b.gap)-Math.abs(a.gap)).slice(0,2);$('#differenceSummary').innerHTML=diffs.length?diffs.map(item=>`<div class="difference"><strong>${LABELS[item.dim]}</strong>${isEn?`: self ${record.scores[item.dim]}, teammate average ${summary.stats[item.dim].average}, a ${Math.abs(item.gap)}-point gap.`:`：本人 ${record.scores[item.dim]}，队友平均 ${summary.stats[item.dim].average}，相差 ${Math.abs(item.gap)} 分。`}</div>`).join(''):`<div class="difference">${isEn?'The first returned response will reveal the perception gap here.':'收到第一份回传后，这里会显示真实反差。'}</div>`;
  const topFriend=[...summary.covered].sort((a,b)=>Math.abs(summary.stats[b].average-50)-Math.abs(summary.stats[a].average-50)).slice(0,2);$('#friendBehavior').innerHTML=topFriend.length?topFriend.map(dim=>`<div class="behavior-item"><strong>${LABELS[dim]}</strong>${isEn?':':'：'}${FootballScoring.claimText(dim,summary.stats[dim].average)}</div>`).join(''):`<div class="behavior-item">${isEn?'Not enough teammate evidence yet.':'队友样本还不足。'}</div>`;
  $('#missingPanel').innerHTML=summary.missing.length?`<div><strong>${isEn?'Still needs verification: ':'还缺少核验：'}${summary.missing.map(d=>LABELS[d]).join(isEn?', ':'、')}</strong><p>${isEn?'Covering these dimensions prevents a friend profile from being inferred from only a few strong impressions.':'继续邀请的理由很明确：覆盖这些维度后，朋友人格才不会由少数印象强行推断。'}</p></div>`:`<div><strong>${isEn?'All five dimensions have been checked':'五个维度均已获得核验'}</strong><p>${isEn?'More independent responses make the consistency judgment more reliable.':'继续收到不同队友的证词，会让一致性判断更可靠。'}</p></div>`;
  show('final');
}

function downloadCard(kind){
  const record=state.record||{name:state.name,scores:state.scores,personaId:state.persona.id,responses:[],answers:state.answers},summary=state.record?Share.aggregate(state.record):null,selfPersona=PERSONAS[record.personaId],contrast=summary?contrastFor(record,summary):null,canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');canvas.width=1080;canvas.height=1350;
  const sceneType=record.answers?.[5]==null?'decision':SCENES.interview.types[record.answers[5]];
  ctx.fillStyle='#f4f5f7';ctx.fillRect(0,0,1080,1350);ctx.fillStyle='#111419';ctx.fillRect(0,0,1080,110);ctx.fillStyle='#fff';ctx.font='800 31px sans-serif';ctx.fillText(isEn?'Football Personality Generator':'足球人格生成器',64,53);ctx.font='700 17px monospace';ctx.fillStyle='#9ca6b4';ctx.fillText(kind==='self'?'SELF REPORT · V0.4':'TEAMMATE CONTRAST · V0.4',64,84);
  const image=new Image();image.onload=()=>{ctx.save();ctx.globalAlpha=.96;ctx.drawImage(image,0,110,1080,300);ctx.restore();drawCardText()};image.onerror=drawCardText;image.src=`assets/scene6/${sceneType}.png`;
  function drawCardText(){
    ctx.fillStyle='rgba(17,20,25,.68)';ctx.fillRect(0,330,1080,80);ctx.fillStyle='#fff';ctx.font='700 19px sans-serif';ctx.fillText(isEn?'DEFINING MOMENT · 89TH MINUTE · MIXED ZONE':'关键比赛时刻 · 第 89 分钟 · 赛后混合采访区',64,378);
    const title=kind==='self'?selfPersona.name:contrast.title;ctx.fillStyle='#245edb';ctx.font='800 22px sans-serif';ctx.fillText(record.name,64,470);ctx.fillStyle='#111419';ctx.font='900 55px sans-serif';ctx.fillText(title,64,540);
    ctx.font='500 24px sans-serif';ctx.fillStyle='#69707a';wrapText(ctx,kind==='self'?selfPersona.definition:contrast.description,64,590,940,34);
    if(kind==='final'){ctx.fillStyle='#69707a';ctx.font='700 20px sans-serif';ctx.fillText(`${selfPersona.name}  VS  ${summary.friendPersona?.name||(isEn?'Friend impression still forming':'朋友印象仍在形成')}`,64,685);ctx.fillStyle='#111419';ctx.font='800 25px sans-serif';ctx.fillText(isEn?'Largest perception gap':'最大的认知反差',64,745);const gaps=summary.covered.map(dim=>({dim,gap:summary.stats[dim].average-record.scores[dim]})).sort((a,b)=>Math.abs(b.gap)-Math.abs(a.gap));ctx.font='500 22px sans-serif';ctx.fillStyle='#69707a';ctx.fillText(gaps.length?(isEn?`${LABELS[gaps[0].dim]}: ${Math.abs(gaps[0].gap)}-point gap`:`${LABELS[gaps[0].dim]}：相差 ${Math.abs(gaps[0].gap)} 分`):(isEn?'Waiting for teammate evidence':'等待队友证词'),64,782)}
    const cardScores=kind==='self'?record.scores:Object.fromEntries(DIMENSIONS.map(dim=>[dim,summary.stats[dim].average]));let y=850;DIMENSIONS.forEach(dim=>{ctx.fillStyle='#111419';ctx.font='700 21px sans-serif';ctx.fillText(LABELS[dim],64,y);ctx.fillStyle='#e0e4ea';roundRect(ctx,250,y-17,650,16,8);const value=cardScores[dim];if(value!=null){ctx.fillStyle='#245edb';roundRect(ctx,250,y-17,650*value/100,16,8);ctx.fillStyle='#111419';ctx.font='800 21px monospace';ctx.fillText(String(value),925,y)}else{ctx.fillStyle='#8b9199';ctx.fillText(isEn?'Not checked':'未核验',900,y)}y+=61});
    ctx.fillStyle='#111419';ctx.fillRect(0,1195,1080,155);ctx.fillStyle='#fff';ctx.font='700 21px sans-serif';ctx.fillText(kind==='self'?(isEn?`On-pitch role · ${selfPersona.role}`:`球场角色 · ${selfPersona.role}`):(isEn?`${stageCopy(summary.stage)} · ${record.responses.length} teammates · ${summary.evidenceCompleteness}% complete`:`${stageCopy(summary.stage)} · ${record.responses.length} 位队友 · 核验完整度 ${summary.evidenceCompleteness}%`),64,1245);ctx.font='500 18px sans-serif';ctx.fillStyle='#b8c0ca';const moment=record.answers?.[5]==null?(isEn?'How would you answer in the defining moment?':'你在关键时刻会怎么回答？'):(isEn?`89th minute, your choice: ${QUESTIONS[5].options[record.answers[5]].label}`:`第 89 分钟，你选择：${QUESTIONS[5].options[record.answers[5]].label}`);ctx.fillText(moment,64,1282);const link=document.createElement('a');link.download=isEn?`football-personality_${record.name}_${kind==='self'?'self-profile':'contrast'}.png`:`足球人格_${record.name}_${kind==='self'?'本人卡':'对照卡'}.png`;link.href=canvas.toDataURL('image/png');link.click();toast(isEn?'Result card generated':'结果卡已生成')
  }
}
function roundRect(ctx,x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()}
function wrapText(ctx,text,x,y,maxWidth,lineHeight){let line='';for(const char of text){const test=line+char;if(ctx.measureText(test).width>maxWidth&&line){ctx.fillText(line,x,y);line=char;y+=lineHeight}else line=test}ctx.fillText(line,x,y)}

function importFromHash(payload){const record=Share.loadCase(payload.caseId);if(!record){showLinkError(isEn?'Original profile not found in this browser':'本浏览器里找不到原档案',isEn?'Open the result link in the same browser that created the profile. This serverless version cannot locate profiles across devices.':'请在创建该本人档案的同一浏览器中打开回传链接。无后端版本无法跨设备自动寻找档案。');return}const result=Share.importResponse(record,payload);if(result.status==='wrong-case'){showLinkError(isEn?'This result link belongs to another profile':'回传链接不属于当前档案',isEn?'Ask the profile owner to open it in the browser where the matching profile was created.':'请让本人在创建对应档案的浏览器中打开。');return}state.record=record;state.name=record.name;Share.saveCase(record);setHashless();renderDashboard();show('case-dashboard');toast((isEn?{imported:'Teammate response imported',duplicate:'This response was already imported','slot-filled':'This friend slot already has a response'}:{imported:'队友反馈已成功导入',duplicate:'这条反馈已经导入过，不会重复计数','slot-filled':'这个邀请位已有反馈，本次没有重复计入'})[result.status])}
function hydrateRecord(record){state.record=record;state.name=record.name;state.answers=record.answers;state.scores=record.scores;state.persona={id:record.personaId,...PERSONAS[record.personaId]}}
function boot(){
  try{const payload=Share.parseHash(location.hash);if(payload?.type==='invite'){openInvite(payload);return}if(payload?.type==='response'){importFromHash(payload);return}}catch(error){showLinkError(isEn?'Unable to read shared link':'分享链接无法读取',isEn?'The link is invalid, incomplete or from an unsupported version.':'链接无效、不完整，或来自不受支持的版本。');return}
  const active=Share.loadActiveCase();if(active){hydrateRecord(active);renderDashboard();show('case-dashboard');return}
  const draft=Share.loadDraft();$('#resumeButton').hidden=!draft;show('setup')
}

$('#nickname').oninput=event=>$('#startButton').disabled=!event.target.value.trim();$('#startButton').onclick=()=>startNewQuiz($('#nickname').value);$('#resumeButton').onclick=resumeDraft;$('#skipAnimation').onclick=revealDecision;
$('#backQuestion').onclick=()=>{if(state.transitioning)clearSceneTimer();if(state.questionIndex>0){state.questionIndex--;state.answers.length=state.questionIndex;Share.saveDraft({schemaVersion:2,name:state.name,answers:[...state.answers],questionIndex:state.questionIndex,updatedAt:new Date().toISOString()});renderQuestion(true)}};
$('#startLocalFromSelf').onclick=startLocalVerification;$('#openInviteCenter').onclick=createCase;$('#startLocalFromDashboard').onclick=startLocalVerification;$('#shareRemoteFriend').onclick=()=>{const slot=Share.firstAvailableSlot(state.record);if(slot===null)toast(isEn?'All three friend slots are complete':'三个朋友核验位都已完成');else copyInvite(slot)};$('#saveSelfCard').onclick=()=>downloadCard('self');$('#backToSelf').onclick=()=>{renderSelf();show('self-result')};$('#viewReport').onclick=renderReport;$('#reportInvites').onclick=()=>{renderDashboard();show('case-dashboard')};$('#saveFinalCard').onclick=()=>downloadCard('final');
$('#slotGrid').onclick=event=>{const button=event.target.closest('[data-invite-slot]');if(button&&!button.disabled)copyInvite(Number(button.dataset.inviteSlot))};
$('#friendName').oninput=event=>$('#startVerify').disabled=!event.target.value.trim();$('#startVerify').onclick=()=>{state.verifyIndex=0;state.verifyLevels=[];renderVerify();show('verify')};$('#copyReturnLink').onclick=()=>copyText($('#returnLink').value,isEn?'Result link copied — send it to the profile owner':'回传链接已复制，请发给本人');
$('#localFriendName').oninput=event=>$('#startLocalVerify').disabled=!event.target.value.trim();$('#startLocalVerify').onclick=()=>{if(!state.localInvite)return;state.localVerifyIndex=0;state.localVerifyLevels=[];state.localSubmitting=false;renderLocalVerify();show('local-verify')};$('#localVerifyOptions').onclick=event=>{const button=event.target.closest('[data-local-level]');if(button)recordLocalVerify(Number(button.dataset.localLevel))};$('#cancelLocalVerify').onclick=()=>{state.localInvite=null;state.localVerifyLevels=[];state.localSubmitting=false;renderDashboard();show('case-dashboard')};
$('#newProfile').onclick=()=>{if(confirm(isEn?'Start a new profile? The current profile remains in this browser, but you will leave its current progress.':'开始新档案？当前档案仍保留在浏览器中，但会退出当前进度。')){localStorage.removeItem(`${Share.STORAGE_PREFIX}active`);Share.clearDraft();state.record=null;state.name='';setHashless();$('#nickname').value='';$('#startButton').disabled=true;show('setup')}};
$$('[data-action="home"]').forEach(button=>button.onclick=()=>{clearSceneTimer();setHashless();const active=Share.loadActiveCase();if(active){hydrateRecord(active);renderDashboard();show('case-dashboard')}else show('setup')});
addEventListener('hashchange',()=>location.reload());boot();
