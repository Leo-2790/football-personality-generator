const assert=require('node:assert/strict');
const {QUESTIONS}=require('../data.js');
const {scoreAnswers,classifyPersona,verificationDimensions}=require('../scoring.js');

assert.deepEqual(scoreAnswers([0,0,0,0,0,0]),scoreAnswers([0,0,0,0,0,0]));
assert.throws(()=>scoreAnswers([0,0]),/六个完整选择/);
assert.equal(new Set([0,1,2].flatMap(slot=>verificationDimensions(scoreAnswers([0,1,2,1,0,3]),slot))).size,5);

const counts={};
let total=0;
function walk(index,answers){
  if(index===QUESTIONS.length){
    const result=classifyPersona(scoreAnswers(answers));
    counts[result.id]=(counts[result.id]||0)+1;
    total++;
    return;
  }
  for(let choice=0;choice<QUESTIONS[index].options.length;choice++)walk(index+1,[...answers,choice]);
}
walk(0,[]);
assert.equal(total,3072);
assert.equal(Object.keys(counts).length,8);
for(const [id,count] of Object.entries(counts)){
  const share=count/total;
  assert.ok(share>=.05,`${id} ${(share*100).toFixed(1)}% 低于 5%`);
  assert.ok(share<=.30,`${id} ${(share*100).toFixed(1)}% 高于 30%`);
}
console.log(JSON.stringify({total,counts,distribution:Object.fromEntries(Object.entries(counts).map(([id,count])=>[id,`${(count/total*100).toFixed(2)}%`]))},null,2));
