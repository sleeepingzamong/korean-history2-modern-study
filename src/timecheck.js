// 시간 순 페이지가 모든 단원의 모든 블록을 정확히 한 번씩 담는지 검사
global.window={};const fs=require('fs'),vm=require('vm');
['content-1.js','content-2.js','content-3.js','timepages.js'].forEach(f=>vm.runInThisContext(fs.readFileSync(f,'utf8')));
const used={};let err=[];
for(const pg of window.TIME_PAGES)for(const s of pg.segs){
  if(!window.LESSONS.find(l=>l.id===s.l)){err.push('없는 단원 '+s.l);continue}
  for(const [a,b] of s.b)for(let i=a;i<=b;i++){const k=s.l+':'+i;used[k]=(used[k]||0)+1}
}
let total=0;
for(const l of window.LESSONS){l.blocks.forEach((_,i)=>{total++;const k=l.id+':'+i;if(!used[k])err.push('빠짐 '+k);else if(used[k]>1)err.push('중복 '+k+' x'+used[k]);});
  Object.keys(used).filter(k=>k.startsWith(l.id+':')&&+k.split(':')[1]>=l.blocks.length).forEach(k=>err.push('범위 밖 '+k));}
console.log(`시간 순 페이지 ${window.TIME_PAGES.length}개 · 구간 ${window.TIME_PAGES.reduce((n,p)=>n+p.segs.length,0)}개 · 블록 ${total}개 중 문제 ${err.length}개`);
err.forEach(e=>console.log('  ✗',e));
