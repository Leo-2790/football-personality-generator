(function(root){
  const DIMENSIONS=['ball','team','pressure','voice','risk'];
  const LABELS={ball:'球权欲',team:'团队性',pressure:'逆风担当',voice:'表达欲',risk:'风险偏好'};
  const PERSONAS={
    sunshine:{name:'更衣室真太阳',definition:'把担当变成所有人都能接住的能量。',role:'更衣室连接者',traits:['逆风时主动托住队友','愿意把功劳和球权分出去'],misread:'你的照顾有时会被误读成“只会做和事佬”。'},
    box_adventurer:{name:'禁区冒险家',definition:'机会只出现一瞬，你习惯先出脚再解释。',role:'关键球终结点',traits:['越接近球门越相信自己','压力越大越敢做高风险决定'],misread:'果断和独断，常常只差一次传球。'},
    amplifier:{name:'场上扩音器',definition:'你用声音重新组织一支快要散掉的球队。',role:'场上指挥官',traits:['混乱时主动发出明确指令','情绪低谷时先拉起比赛气势'],misread:'你的提醒偶尔会被队友听成指责。'},
    system_guardian:{name:'体系守护者',definition:'你相信正确的位置，会比一时冲动更可靠。',role:'战术秩序维护者',traits:['优先执行约定和分工','倾向控制无谓的比赛风险'],misread:'稳定有时会被误解为不敢改变比赛。'},
    silent_takeover:{name:'沉默接管者',definition:'你不喊口号，但会在困难时把责任拿到脚下。',role:'逆风推进器',traits:['用跑动和拿球代替表达','局势越差越愿意承担'],misread:'你以为行动已经说明一切，队友可能仍然不知道你在想什么。'},
    free_attacker:{name:'自由主义攻击手',definition:'你愿意打破既定路线，为比赛制造新的可能。',role:'非常规进攻发起点',traits:['不排斥高风险的创造性选择','更相信现场判断而非固定答案'],misread:'灵感足球容易被看成不守纪律。'},
    quiet_metronome:{name:'低调节拍器',definition:'你很少抢镜，却一直在调整比赛的呼吸。',role:'节奏控制者',traits:['更习惯用下一次处理回应问题','冷静观察后再决定节奏'],misread:'沉默和冷静，有时会被误会成没有态度。'},
    balanced_midfielder:{name:'平衡型中场',definition:'你会读局面，而不是被一种固定性格绑住。',role:'情境适配者',traits:['会随比分和队友状态调整选择','五个维度之间没有明显短板'],misread:'灵活有时会让别人觉得你缺少鲜明立场。'}
  };

  const QUESTIONS=[
    {meta:'场景 01 · 三打一反击',title:'防守球员正在向你靠近。',prompt:'关键时刻，画面已经暂停。你会怎么处理？',scene:'counter',options:[
      {label:'自己完成射门',hint:'我已经看见球门了。',weights:{ball:3,team:-2,pressure:1,risk:3}},
      {label:'传给左侧队友',hint:'他的位置比我更好。',weights:{ball:-2,team:3,risk:-1}},
      {label:'再等半秒观察',hint:'让防守球员先做决定。',weights:{ball:1,pressure:1,voice:-1,risk:1}}
    ]},
    {meta:'场景 02 · 队友连续失误',title:'他刚刚又被断球，现在重新向你要球。',prompt:'散落球来到脚下。你会怎么处理下一次进攻？',scene:'trust',options:[
      {label:'继续把球传给他',hint:'用行动告诉他我还信任。',weights:{team:3,risk:2}},
      {label:'过去提醒他踢简单点',hint:'问题要现在解决。',weights:{team:1,voice:3,risk:-1}},
      {label:'主动接管这一侧',hint:'先把局面稳住再说。',weights:{ball:3,team:-1,pressure:2,risk:1}},
      {label:'暂时不再给他球',hint:'比赛结果比情绪重要。',weights:{ball:1,team:-3,pressure:1,risk:-2}}
    ]},
    {meta:'场景 03 · 球队落后',title:'比分落后，身边的队友都安静了。',prompt:'你环顾四周。接下来最可能做什么？',scene:'comeback',options:[
      {label:'大声把所有人叫醒',hint:'先把气势拉回来。',weights:{team:2,pressure:3,voice:3,risk:1}},
      {label:'自己增加跑动和拿球',hint:'少说话，用行动带动。',weights:{ball:2,pressure:3,voice:-2,risk:1}},
      {label:'提醒大家按战术踢',hint:'越乱越需要秩序。',weights:{team:1,pressure:1,voice:2,risk:-3}},
      {label:'等队长或教练处理',hint:'不要制造更多混乱。',weights:{ball:-1,team:1,pressure:-3,voice:-2,risk:-1}}
    ]},
    {meta:'场景 04 · 关键点球',title:'皮球在点球点，队友也正向这里走来。',prompt:'最后一分钟，你会怎样决定主罚者？',scene:'penalty',options:[
      {label:'直接拿起皮球',hint:'这种时候，我来。',weights:{ball:3,team:-1,pressure:3,voice:1,risk:2}},
      {label:'交给第一主罚手',hint:'按照赛前安排。',weights:{ball:-2,team:3,pressure:1,risk:-3}},
      {label:'先问谁最有把握',hint:'让状态决定人选。',weights:{team:2,pressure:1,voice:2,risk:0}},
      {label:'主动退到禁区外',hint:'我可以承担其他责任。',weights:{ball:-3,team:1,pressure:-3,voice:-1,risk:-1}}
    ]},
    {meta:'场景 05 · 提前换下',title:'场边举起了你的号码。',prompt:'你走向教练，第一反应是什么？',scene:'sub',options:[
      {label:'和教练握手，坐下看球',hint:'球队还在比赛。',weights:{ball:-1,team:3,pressure:1,voice:-2,risk:-1}},
      {label:'直接问为什么换我',hint:'我需要当场知道原因。',weights:{ball:1,team:-1,pressure:1,voice:3,risk:1}},
      {label:'脸色不好但保持沉默',hint:'情绪先自己消化。',weights:{team:-1,pressure:-2,voice:-3,risk:-1}},
      {label:'继续在场边提醒队友',hint:'人下了，作用不能停。',weights:{team:2,pressure:2,voice:3}}
    ]},
    {meta:'场景 06 · 赛后采访',title:'麦克风都递了过来。',prompt:'记者问：“今天的问题出在哪里？”',scene:'interview',options:[
      {label:'“责任在我们所有人。”',hint:'不单独点名任何人。',weights:{team:3,pressure:1,voice:1,risk:-1}},
      {label:'“我本可以做得更多。”',hint:'先谈自己的责任。',weights:{ball:1,team:1,pressure:3,voice:0}},
      {label:'“有些战术没有执行好。”',hint:'问题应该被说出来。',weights:{team:-2,pressure:1,voice:3,risk:1}},
      {label:'“今天运气确实不太好。”',hint:'没必要公开制造矛盾。',weights:{team:0,pressure:-3,voice:-2,risk:-1}}
    ]}
  ];

  const SCENES={
    counter:{id:'matchScene',className:'match-scene',moment:'momentLabel',caption:'outcomeCaption',start:'反击推进中…',decision:'关键时刻 · 由你决定',delay:1500,types:['shoot','pass','wait'],captions:['你选择亲自结束进攻。','你把机会交给位置更好的队友。','你让防守者先暴露选择。'],dir:'scene1',branch:'counterBranchFrame'},
    trust:{id:'trustScene',className:'match-scene trust-scene',moment:'trustMomentLabel',caption:'trustOutcomeCaption',start:'队友正在带球…',decision:'散落球到脚下 · 他又在要球',delay:1600,types:['trust','warn','take','switch'],captions:['你再次把球交给刚刚失误的队友。','你先示意他冷静，再把球送回去。','你决定暂时接管这一侧。','你把球转移到了安全的一侧。'],dir:'scene2',branch:'trustBranchFrame'},
    comeback:{id:'comebackScene',className:'match-scene comeback-scene',moment:'comebackMomentLabel',caption:'comebackOutcomeCaption',start:'球队落后，没有人说话',decision:'你要打破沉默吗？',delay:1650,types:['shout','run','tactic','wait'],captions:['你拍手大喊，把所有人拉回比赛。','你用跑动和接球带动节奏。','你提醒大家重新回到战术位置。','你把处理权留给队长。'],dir:'scene3',branch:'comebackBranchFrame'},
    penalty:{id:'penaltyScene',className:'match-scene penalty-scene',moment:'penaltyMomentLabel',caption:'penaltyOutcomeCaption',start:'裁判指向点球点',decision:'队友走来 · 谁来主罚？',delay:1550,types:['takepen','givepen','askpen','stepaway'],captions:['你主动接过最后一分钟的压力。','你继续执行赛前安排。','你先问谁现在最有把握。','你把主罚权交了出去。'],dir:'scene4',branch:'penaltyBranchFrame'},
    sub:{id:'subScene',className:'match-scene sub-scene',moment:'subMomentLabel',caption:'subOutcomeCaption',start:'场边亮起你的号码',decision:'教练正在等你',delay:1500,types:['handshake','question','silent','coachline'],captions:['你坐下继续关注比赛。','你直接询问为什么换下自己。','你独自走向替补席消化情绪。','你留在边线继续提醒队友。'],dir:'scene5',branch:'subBranchFrame'},
    interview:{id:'interviewScene',className:'match-scene interview-scene',moment:'interviewMomentLabel',caption:'interviewOutcomeCaption',start:'比赛结束 · 混合采访区',decision:'所有镜头都在等你的回答',delay:1550,types:['teamanswer','selfblame','tactics','luck'],captions:['你把失利归于整个团队。','你先谈自己的责任。','你指出战术执行的问题。','你用运气避免公开制造矛盾。'],dir:'scene6',branch:'interviewBranchFrame'}
  };
  const api={DIMENSIONS,LABELS,PERSONAS,QUESTIONS,SCENES};
  root.FootballI18n?.localizeObject(api);
  root.FootballData=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
