(function(root){
  const data=typeof require==='function'&&typeof module!=='undefined'?require('./data.js'):root.FootballData;
  const {DIMENSIONS,QUESTIONS,PERSONAS}=data;
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));

  function scoreAnswers(answers){
    if(!Array.isArray(answers)||answers.length!==QUESTIONS.length)throw new Error('需要六个完整选择');
    const raw=Object.fromEntries(DIMENSIONS.map(d=>[d,0]));
    answers.forEach((choice,index)=>{
      const option=QUESTIONS[index].options[choice];
      if(!option)throw new Error(`第 ${index+1} 题选项无效`);
      Object.entries(option.weights).forEach(([dim,value])=>{raw[dim]+=value});
    });
    const scores={};
    DIMENSIONS.forEach(dim=>{scores[dim]=Math.round(clamp(50+raw[dim]*4.2,18,82))});
    return scores;
  }

  const ARCHETYPES={
    sunshine:{ball:43,team:75,pressure:71,voice:59,risk:43},
    box_adventurer:{ball:76,team:35,pressure:69,voice:54,risk:75},
    amplifier:{ball:48,team:58,pressure:68,voice:78,risk:52},
    system_guardian:{ball:36,team:76,pressure:55,voice:49,risk:27},
    silent_takeover:{ball:68,team:45,pressure:75,voice:27,risk:55},
    free_attacker:{ball:58,team:40,pressure:43,voice:56,risk:66},
    quiet_metronome:{ball:42,team:59,pressure:48,voice:25,risk:35},
    balanced_midfielder:{ball:50,team:50,pressure:50,voice:50,risk:50}
  };
  const PERSONA_BIAS={sunshine:0,box_adventurer:0,amplifier:0,system_guardian:0,silent_takeover:0,free_attacker:-35,quiet_metronome:0,balanced_midfielder:-10};

  function classifyPersona(scores,allowedDimensions=DIMENSIONS){
    const dims=allowedDimensions.filter(d=>DIMENSIONS.includes(d)&&Number.isFinite(scores[d]));
    if(dims.length<4)return null;
    let winner=null,best=Infinity;
    Object.entries(ARCHETYPES).forEach(([id,target])=>{
      const distance=dims.reduce((sum,dim)=>sum+Math.pow((scores[dim]-target[dim])/18,2),0)/dims.length+PERSONA_BIAS[id]/100;
      if(distance<best-1e-9){winner=id;best=distance}
    });
    return {id:winner,...PERSONAS[winner],distance:best};
  }

  function buildClaims(scores,dims){
    return dims.map(dim=>({dim,polarity:scores[dim]>=50?'high':'low',score:scores[dim],text:claimText(dim,scores[dim])}));
  }
  function claimText(dim,value){
    const high=value>=50;
    const text={
      ball:high?'关键时刻，我更愿意亲自解决。':'我不会执着于必须由自己解决。',
      team:high?'队友失误时，我仍然愿意相信他。':'比赛结果优先，我会减少不稳定因素。',
      pressure:high?'球队越困难，我越会主动承担。':'逆风时，我更倾向等待明确安排。',
      voice:high?'场面混乱时，我会主动发声。':'我不靠喊话证明自己的作用。',
      risk:high?'我愿意冒险去改变比赛。':'我更愿意先保证不犯错。'
    }[dim];
    return root.FootballI18n?.t(text)||text;
  }
  function rankedDimensions(scores){return [...DIMENSIONS].sort((a,b)=>Math.abs(scores[b]-50)-Math.abs(scores[a]-50)||DIMENSIONS.indexOf(a)-DIMENSIONS.indexOf(b))}
  function verificationDimensions(scores,slot){
    const r=rankedDimensions(scores);
    // 每位朋友都看到五个维度，但顺序轮换，避免三个人都从同一个维度开始形成锚定。
    const offset=(Number(slot)||0)%r.length;
    return r.map((_,index)=>r[(index+offset)%r.length]);
  }
  const api={scoreAnswers,classifyPersona,buildClaims,claimText,rankedDimensions,verificationDimensions,ARCHETYPES};
  root.FootballScoring=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
