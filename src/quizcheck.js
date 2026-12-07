global.window={};const fs=require('fs'),vm=require('vm');
['content-1.js','content-2.js','content-3.js','quiz.js','timeline.js','figs.js','facts.js','quizgen.js'].forEach(f=>vm.runInThisContext(fs.readFileSync(f,'utf8')));
const gen=window.buildGenQuiz(window.LESSONS,window.FACTS,window.TIMELINE,window.FIGS);
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
function deal(q){const want=q.n||4;const fill=(r,b)=>{const p=[];for(const c of [...shuffle(q.same||[]),...shuffle(q.all||[])]){if(c!==r&&!p.includes(c)&&!b.includes(c))p.push(c);if(p.length===want-1)break}return p};
 let right,list; if(q.mode==='not'){right=fill(null,q.trueSet)[0];list=[right,...shuffle(q.trueSet).slice(0,want-1)]} else if(q.c){right=q.c[q.a];list=q.c} else {right=q.ansPool?q.ansPool[Math.random()*q.ansPool.length|0]:q.ans;list=[right,...fill(right,q.ansPool||[])]}
 return {list,right,want}}
const cnt={},bad={}; const ids=new Set(); let dup=0;
for(const q of gen){cnt[q.cat]=(cnt[q.cat]||0)+1; if(ids.has(q.id))dup++; ids.add(q.id);
 for(let t=0;t<30;t++){const d=deal(q); const prob = !d.right ? 'no-right' : d.list.length<Math.min(d.want,q.c?q.c.length:d.want) ? 'few-choices('+d.list.length+')' : new Set(d.list).size!==d.list.length ? 'dup' : null;
  if(prob){(bad[prob]=bad[prob]||[]).push(q.id);break}}}
console.log('generated',gen.length,'dupIds',dup); console.log(cnt);
for(const k in bad) console.log(k, bad[k].length, bad[k].slice(0,15).join(' | '));
