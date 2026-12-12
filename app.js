/* Security+ Practice Lab — original learning material, independent of CompTIA. */
const QUESTIONS = JSON.parse(document.getElementById('questionsData').textContent);
const PBQS = JSON.parse(document.getElementById('pbqsData').textContent);
const FLASHCARDS = JSON.parse(document.getElementById('flashcardsData').textContent);
const DOMAIN_META = [
  {name:'1.0 General Security Concepts',weight:16,short:'General Security Concepts'},
  {name:'2.0 Threats, Vulnerabilities, and Attacks',weight:24,short:'Threats, Vulnerabilities, and Attacks'},
  {name:'3.0 Security Architecture',weight:19,short:'Security Architecture'},
  {name:'4.0 Security Operations',weight:27,short:'Security Operations'},
  {name:'5.0 Security Program Management and Oversight',weight:14,short:'Program Management and Oversight'}
];
const EXAM_QUOTAS = [14,22,17,24,13];
const STORE_KEY = 'security_plus_lab_v2_progress';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shuffle = arr => { const a=[...arr]; for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; };
const getGroupKey = q => `${q.domain}|${q.objective}|${q.topic}`;
const groupedQuestions = () => { const m=new Map(); QUESTIONS.forEach(q=>{const k=getGroupKey(q);if(!m.has(k))m.set(k,[]);m.get(k).push(q);});return m; };
const GROUPS = groupedQuestions();
let progress = loadProgress();
let currentView = 'home';
let quiz = null;
let pbqRun = null;
let flashOrder = FLASHCARDS.map((_,i)=>i);
let flashIndex = 0;
let flashFlipped = false;
let deferredInstallPrompt = null;
let lastResult = null;

function loadProgress(){
  try {
    const raw=JSON.parse(localStorage.getItem(STORE_KEY)||'{}');
    return {attempts:Array.isArray(raw.attempts)?raw.attempts:[],bookmarks:Array.isArray(raw.bookmarks)?raw.bookmarks:[],pbqHistory:Array.isArray(raw.pbqHistory)?raw.pbqHistory:[],flashKnown:raw.flashKnown&&typeof raw.flashKnown==='object'?raw.flashKnown:{},flashReview:raw.flashReview&&typeof raw.flashReview==='object'?raw.flashReview:{}};
  } catch { return {attempts:[],bookmarks:[],pbqHistory:[],flashKnown:{},flashReview:{}}; }
}
function saveProgress(){
  try{progress.attempts=progress.attempts.slice(-5000);localStorage.setItem(STORE_KEY,JSON.stringify(progress));}
  catch(e){console.warn('Unable to save local progress',e);}
}
function setView(view){
  currentView=view;
  document.querySelectorAll('.view').forEach(el=>el.hidden=el.id!==`view-${view}`);
  document.querySelectorAll('.nav-item').forEach(el=>el.classList.toggle('active',el.dataset.view===view || (view==='quiz'&&el.dataset.view==='practice') || (view==='pbqrun'&&el.dataset.view==='pbqs') || (view==='results'&&lastResult?.type==='pbq'&&el.dataset.view==='pbqs')));
  window.scrollTo({top:0,behavior:'smooth'});
  if(view==='home')renderHome();
  if(view==='practice')updatePracticeAvailability();
  if(view==='pbqs')renderPbqList();
  if(view==='flashcards')renderFlashcard();
  if(view==='reports')renderReports();
  if(view==='bookmarks')renderBookmarks();
}
function addAttempt(q,correct,mode){
  progress.attempts.push({id:q.id,domain:q.domain,objective:q.objective,difficulty:q.difficulty,correct:!!correct,mode,date:new Date().toISOString()});
  saveProgress();
}
function getStats(){
  const total=progress.attempts.length,correct=progress.attempts.filter(a=>a.correct).length;
  const p=progress.pbqHistory;
  return {total,correct,accuracy:total?Math.round(correct/total*100):0,pbq:p.length?Math.round(p.reduce((s,x)=>s+x.score,0)/p.reduce((s,x)=>s+x.total,0)*100):null};
}
function renderHome(){
  const s=getStats();
  $('statAnswered').textContent=s.total.toLocaleString();$('statAccuracy').textContent=s.accuracy+'%';$('statPbq').textContent=s.pbq===null?'—':s.pbq+'%';$('statBookmarks').textContent=progress.bookmarks.length;
  $('bookmarkNavCount').textContent=progress.bookmarks.length;$('bankCount').textContent=`${QUESTIONS.length} original questions`;
  $('homeDomains').innerHTML=DOMAIN_META.map((d,i)=>{
    const a=progress.attempts.filter(x=>x.domain===d.name),c=a.filter(x=>x.correct).length,p=a.length?Math.round(c/a.length*100):0;
    const count=QUESTIONS.filter(q=>q.domain===d.name).length;
    return `<button class="domain-card" data-domain-card="${i}"><div class="domain-card-head"><span><b>${esc(d.short)}</b><small>${count} questions · ${Math.round(d.weight)}% exam weight</small></span><span class="weight-pill">${d.weight}%</span></div><div class="mini-track"><i style="width:${p}%"></i></div><div class="domain-card-foot"><span>${a.length} attempts</span><span>${a.length?p+'% accuracy':'Not started'}</span></div></button>`;
  }).join('');
  document.querySelectorAll('[data-domain-card]').forEach(b=>b.onclick=()=>{ $('practiceDomain').value=DOMAIN_META[Number(b.dataset.domainCard)].name; setView('practice'); updatePracticeAvailability(); });
}
function initPracticeFilters(){
  $('practiceDomain').innerHTML='<option value="all">All domains</option>'+DOMAIN_META.map(d=>`<option value="${esc(d.name)}">${esc(d.name)}</option>`).join('');
  ['practiceDomain','practiceDifficulty','practiceCount'].forEach(id=>$(id).addEventListener('change',updatePracticeAvailability));
  updatePracticeAvailability();
}
function makeDiversePool(domain='all',difficulty='all'){
  const groups=[...GROUPS.values()].filter(g=>(domain==='all'||g[0].domain===domain));
  const chosen=[];
  for(const g of groups){
    const matches=g.filter(q=>difficulty==='all'||q.difficulty===difficulty);
    if(matches.length)chosen.push(shuffle(matches)[0]);
  }
  return chosen;
}
function updatePracticeAvailability(){
  if(!$('practiceDomain'))return;
  const domain=$('practiceDomain').value,difficulty=$('practiceDifficulty').value;
  const pool=makeDiversePool(domain,difficulty);
  const variants=QUESTIONS.filter(q=>(domain==='all'||q.domain===domain)&&(difficulty==='all'||q.difficulty===difficulty)).length;
  $('practiceAvailable').textContent=difficulty==='all'?`${pool.length} distinct topics · ${variants} question variants`:`${pool.length} questions at this difficulty`;
}
function makeDisplayOptions(q){
  const opts=shuffle(q.options.map((text,index)=>({text,index})));
  return {options:opts,answer:opts.findIndex(o=>o.index===q.answer)};
}
function startPractice(){
  const domain=$('practiceDomain').value,difficulty=$('practiceDifficulty').value,count=$('practiceCount').value;
  let pool=count==='all'&&difficulty==='all' ? QUESTIONS.filter(q=>domain==='all'||q.domain===domain) : makeDiversePool(domain,difficulty);
  pool=shuffle(pool);
  if(count!=='all')pool=pool.slice(0,Math.min(Number(count),pool.length));
  if(!pool.length){alert('No questions match those filters. Try another difficulty or domain.');return;}
  beginQuiz(pool,'practice');
}
function makeExam(){
  const result=[];
  DOMAIN_META.forEach((d,i)=>{
    const groups=[...GROUPS.values()].filter(g=>g[0].domain===d.name);
    let chosen=shuffle(groups).slice(0,EXAM_QUOTAS[i]).map(g=>shuffle(g)[0]);
    if(chosen.length<EXAM_QUOTAS[i]){
      const remaining=shuffle(QUESTIONS.filter(q=>q.domain===d.name&&!chosen.some(x=>x.id===q.id)));
      chosen=chosen.concat(remaining.slice(0,EXAM_QUOTAS[i]-chosen.length));
    }
    result.push(...chosen);
  });
  return shuffle(result).slice(0,90);
}
function beginQuiz(list,mode){
  quiz={items:list.map(q=>({q,display:makeDisplayOptions(q)})),index:0,answers:{},mode,start:Date.now(),endAt:mode==='exam'?Date.now()+90*60*1000:null,finished:false};
  $('examNavigator').hidden=mode!=='exam';$('quizTimer').hidden=mode!=='exam';$('quizMode').textContent=mode==='exam'?'90-question mock exam':'Practice mode';
  $('quizPrev').hidden=mode==='practice';
  if(mode==='exam'){
    renderExamDots();quiz.timer=setInterval(updateExamTimer,1000);updateExamTimer();
  } else {if(quiz.timer)clearInterval(quiz.timer);}
  setView('quiz');renderQuizQuestion();
}
function updateExamTimer(){
  if(!quiz||quiz.mode!=='exam'||quiz.finished)return;
  const left=Math.max(0,Math.ceil((quiz.endAt-Date.now())/1000));
  $('quizTimer').textContent=`${String(Math.floor(left/60)).padStart(2,'0')}:${String(left%60).padStart(2,'0')}`;
  if(left<=0){clearInterval(quiz.timer);finishQuiz(true);}
}
function renderQuizQuestion(){
  if(!quiz)return;
  const item=quiz.items[quiz.index],q=item.q,answer=quiz.answers[quiz.index];
  $('quizCounter').textContent=`Question ${quiz.index+1} of ${quiz.items.length}`;
  $('quizProgress').style.width=((quiz.index+(answer?1:0))/quiz.items.length*100)+'%';
  $('quizDomain').textContent=q.domain;$('quizObjective').textContent=`Objective ${q.objective}`;$('quizDifficulty').textContent=q.difficulty;
  $('quizQuestion').textContent=q.question;
  $('quizBookmark').textContent=progress.bookmarks.includes(q.id)?'★ Bookmarked':'☆ Bookmark';
  $('quizOptions').innerHTML=item.display.options.map((o,i)=>{
    let cls='';if(answer&&answer.selected===i)cls=' selected';if(answer&&quiz.mode==='practice'){if(i===item.display.answer)cls=' correct';else if(i===answer.selected)cls=' incorrect';}
    return `<button class="answer-option${cls}" data-option="${i}" ${answer&&quiz.mode==='practice'?'disabled':''}><span class="letter">${'ABCD'[i]}</span><span>${esc(o.text)}</span></button>`;
  }).join('');
  document.querySelectorAll('[data-option]').forEach(b=>b.onclick=()=>selectQuizAnswer(Number(b.dataset.option)));
  const explanation=$('quizExplanation');
  if(answer&&quiz.mode==='practice'){
    const good=answer.correct;explanation.hidden=false;explanation.className='explanation '+(good?'':'bad');
    explanation.innerHTML=`<strong>${good?'Correct.':'Not quite.'}</strong>${esc(q.explanation)}`;
    $('quizStatus').textContent=good?'Answer recorded.':'Review the explanation before moving on.';
  }else{explanation.hidden=true;$('quizStatus').textContent=quiz.mode==='exam'?'You can mark questions and return before submitting.':'Select one answer.';}
  $('quizPrev').disabled=quiz.index===0;
  $('quizNext').disabled=quiz.mode==='practice'&&!answer;
  $('quizNext').textContent=quiz.index===quiz.items.length-1?(quiz.mode==='exam'?'Review & submit':'Finish session'):'Next question →';
  if(quiz.mode==='exam')renderExamDots();
}
function selectQuizAnswer(displayIndex){
  if(!quiz||(quiz.mode==='practice'&&quiz.answers[quiz.index]))return;
  const item=quiz.items[quiz.index],correct=displayIndex===item.display.answer;
  quiz.answers[quiz.index]={selected:displayIndex,correct};
  if(quiz.mode==='practice')addAttempt(item.q,correct,'practice');
  renderQuizQuestion();
}
function renderExamDots(){
  if(!quiz)return;
  $('examDots').innerHTML=quiz.items.map((it,i)=>`<button class="exam-dot ${quiz.answers[i]?'answered ':''}${i===quiz.index?'current':''}" data-dot="${i}" title="Question ${i+1}">${i+1}</button>`).join('');
  document.querySelectorAll('[data-dot]').forEach(b=>b.onclick=()=>{quiz.index=Number(b.dataset.dot);renderQuizQuestion();});
}
function nextQuiz(){
  if(!quiz)return;
  if(quiz.index<quiz.items.length-1){quiz.index++;renderQuizQuestion();return;}
  if(quiz.mode==='exam'){
    const unanswered=quiz.items.filter((_,i)=>!quiz.answers[i]).length;
    if(unanswered&& !confirm(`You have ${unanswered} unanswered question(s). Submit the mock exam anyway?`))return;
    finishQuiz(false);
  }else finishQuiz(false);
}
function finishQuiz(timeExpired){
  if(!quiz||quiz.finished)return;
  quiz.finished=true;if(quiz.timer)clearInterval(quiz.timer);
  const results=quiz.items.map((it,i)=>({q:it.q,correct:!!quiz.answers[i]?.correct,selected:quiz.answers[i]?.selected,display:it.display,answered:!!quiz.answers[i]}));
  if(quiz.mode==='exam')results.forEach(r=>addAttempt(r.q,r.correct,'mock exam'));
  const correct=results.filter(r=>r.correct).length,total=results.length;
  const byDomain=DOMAIN_META.map(d=>{const a=results.filter(r=>r.q.domain===d.name);return {name:d.short,total:a.length,correct:a.filter(x=>x.correct).length,percent:a.length?Math.round(a.filter(x=>x.correct).length/a.length*100):0};});
  lastResult={type:'quiz',mode:quiz.mode,results,correct,total,byDomain,elapsed:Date.now()-quiz.start,timeExpired};
  renderResults(lastResult);quiz=null;
}
function renderResults(result){
  $('resultTitle').textContent=result.mode==='mock exam'?'Mock exam complete':'Practice session complete';
  $('resultSubtitle').textContent=result.timeExpired?'Time expired. Your answered questions have been scored.':result.mode==='mock exam'?'Your 90-question mock exam has been scored. This percentage is a study metric, not an official scaled score.':'Review the answers and use your domain breakdown to guide your next session.';
  const pct=Math.round(result.correct/result.total*100);$('resultScore').textContent=pct+'%';$('resultLabel').textContent=result.mode==='mock exam'?'Raw practice score · not an official CompTIA scaled score':'Practice accuracy';$('resultCorrect').textContent=`${result.correct}/${result.total}`;$('resultRing').style.borderRightColor=pct>=80?'#49c89b':pct>=60?'#edc06f':'#ef7d8b';
  $('resultDomains').innerHTML=result.byDomain.map(d=>`<div class="result-domain"><small>${esc(d.name)}</small><strong>${d.total?d.percent+'%':'—'}</strong><small>${d.correct}/${d.total} correct</small></div>`).join('');
  $('reviewTotal').textContent=`${result.total} items`;
  $('resultReview').innerHTML=result.results.map((r,i)=>{
    const q=r.q,chosen=r.selected===undefined?null:r.display.options[r.selected]?.text,correct=q.options[q.answer];
    return `<div class="review-item"><b class="${r.correct?'right':'wrong'}">${r.correct?'✓':'✕'} ${i+1}. ${esc(q.question)}</b><p>Your answer: ${chosen===null?'Not answered':esc(chosen)} · Correct answer: ${esc(correct)}</p><p>${esc(q.explanation)}</p></div>`;
  }).join('');
  $('resultRetry').onclick=()=>{if(result.mode==='mock exam')beginQuiz(makeExam(),'exam');else{const retry=shuffle([...new Map(result.results.map(r=>[getGroupKey(r.q),r.q])).values()]);beginQuiz(retry,'practice');}};
  $('resultHome').onclick=()=>setView('home');setView('results');
  if(result.mode==='mock exam'||result.type==='pbq')renderHome();
}
function exitQuiz(){
  if(!quiz)return;
  const msg=quiz.mode==='exam'?'Exit and discard this mock exam? Unsubmitted answers will be lost.':'Exit this practice session? Answers already submitted are saved.';
  if(!confirm(msg))return;
  if(quiz.timer)clearInterval(quiz.timer);quiz=null;setView('home');
}
function toggleBookmark(){
  const q=quiz?.items[quiz.index]?.q;if(!q)return;
  if(progress.bookmarks.includes(q.id))progress.bookmarks=progress.bookmarks.filter(id=>id!==q.id);else progress.bookmarks.push(q.id);
  saveProgress();$('quizBookmark').textContent=progress.bookmarks.includes(q.id)?'★ Bookmarked':'☆ Bookmark';$('bookmarkNavCount').textContent=progress.bookmarks.length;
}
function renderBookmarks(){
  $('bookmarkNavCount').textContent=progress.bookmarks.length;
  const selected=progress.bookmarks.map(id=>QUESTIONS.find(q=>q.id===id)).filter(Boolean);
  if(!selected.length){$('bookmarkList').innerHTML='<div class="empty-state"><strong>No bookmarks yet</strong>Bookmark questions while practicing to build your personal review list.</div>';return;}
  $('bookmarkList').innerHTML=selected.map(q=>`<article class="bookmark-item"><div class="bookmark-item-top"><span class="tag">${esc(q.domain)} · ${esc(q.difficulty)}</span><div class="bookmark-actions"><button class="btn btn-outline btn-sm" data-practice-bookmark="${esc(q.id)}">Practice</button><button class="btn btn-danger-outline btn-sm" data-remove-bookmark="${esc(q.id)}">Remove</button></div></div><p>${esc(q.question)}</p><small>Objective ${esc(q.objective)} · ${esc(q.topic)}</small></article>`).join('');
  document.querySelectorAll('[data-practice-bookmark]').forEach(b=>b.onclick=()=>{const q=QUESTIONS.find(x=>x.id===b.dataset.practiceBookmark);if(q)beginQuiz([q],'practice');});
  document.querySelectorAll('[data-remove-bookmark]').forEach(b=>b.onclick=()=>{progress.bookmarks=progress.bookmarks.filter(x=>x!==b.dataset.removeBookmark);saveProgress();renderBookmarks();renderHome();});
}
function renderPbqList(){
  $('pbqGrid').innerHTML=PBQS.map((p,i)=>`<article class="pbq-card"><div class="pbq-card-top"><span class="tag">${esc(p.domain)}</span><span class="tag">${esc(p.difficulty)}</span></div><h3>${esc(p.title)}</h3><p>${esc(p.scenario)}</p><button class="btn btn-primary" data-open-pbq="${i}">Start simulation →</button></article>`).join('');
  document.querySelectorAll('[data-open-pbq]').forEach(b=>b.onclick=()=>startPbq(Number(b.dataset.openPbq)));
}
function startPbq(i){
  const p=PBQS[i];
  pbqRun={pbq:p,index:0,answers:{},display:p.tasks.map(t=>{const opts=shuffle(t.options.map((text,index)=>({text,index})));return {options:opts,answer:opts.findIndex(o=>o.index===t.answer)};})};
  setView('pbqrun');renderPbqTask();
}
function renderPbqTask(){
  if(!pbqRun)return;
  const p=pbqRun.pbq,i=pbqRun.index,t=p.tasks[i],answer=pbqRun.answers[i],d=pbqRun.display[i];
  $('pbqTitle').textContent=p.title;$('pbqScenario').textContent=p.scenario;$('pbqInstructions').textContent=p.instructions;$('pbqDifficulty').textContent=p.difficulty;
  $('pbqTaskCounter').textContent=`Task ${i+1} of ${p.tasks.length}`;$('pbqProgress').style.width=((i+1)/p.tasks.length*100)+'%';$('pbqTaskLabel').textContent=t.label;
  $('pbqOptions').innerHTML=d.options.map((o,n)=>`<button class="answer-option ${answer&&answer.selected===n?'selected':''}" data-pbq-option="${n}"><span class="letter">${'ABCD'[n]}</span><span>${esc(o.text)}</span></button>`).join('');
  document.querySelectorAll('[data-pbq-option]').forEach(b=>b.onclick=()=>{pbqRun.answers[i]={selected:Number(b.dataset.pbqOption)};renderPbqTask();});
  $('pbqPrev').hidden=i===0;$('pbqPrev').disabled=i===0;$('pbqNext').disabled=!answer;$('pbqNext').textContent=i===p.tasks.length-1?'Grade PBQ':'Next task →';$('pbqStatus').textContent=answer?'Selection saved. You can revisit tasks before grading.':'Choose the best response.';
}
function movePbq(delta){if(!pbqRun)return;if(pbqRun.index===pbqRun.pbq.tasks.length-1&&delta>0){gradePbq();return;}pbqRun.index=Math.max(0,Math.min(pbqRun.pbq.tasks.length-1,pbqRun.index+delta));renderPbqTask();}
function gradePbq(){
  const p=pbqRun.pbq,results=p.tasks.map((t,i)=>{const a=pbqRun.answers[i],d=pbqRun.display[i];return {task:t,correct:!!a&&a.selected===d.answer,selected:a?d.options[a.selected]?.text:null,correctText:t.options[t.answer]};});
  const correct=results.filter(r=>r.correct).length,total=results.length;progress.pbqHistory.push({id:p.id,title:p.title,score:correct,total,date:new Date().toISOString()});saveProgress();
  lastResult={type:'pbq',mode:'PBQ simulation',results:[],pbqResults:results,correct,total,byDomain:[{name:p.domain.replace(/^\d+\.0 /,''),total,correct,percent:Math.round(correct/total*100)}],timeExpired:false};
  $('resultTitle').textContent='PBQ simulation complete';$('resultSubtitle').textContent='Partial credit is awarded per task in this learning simulation. This is not CompTIA scoring.';
  const pct=Math.round(correct/total*100);$('resultScore').textContent=pct+'%';$('resultLabel').textContent=p.title;$('resultCorrect').textContent=`${correct}/${total}`;$('resultRing').style.borderRightColor=pct>=80?'#49c89b':pct>=60?'#edc06f':'#ef7d8b';
  $('resultDomains').innerHTML=`<div class="result-domain"><small>${esc(p.domain)}</small><strong>${pct}%</strong><small>${correct}/${total} tasks correct</small></div>`;$('reviewTotal').textContent=`${total} tasks`;
  $('resultReview').innerHTML=results.map((r,i)=>`<div class="review-item"><b class="${r.correct?'right':'wrong'}">${r.correct?'✓':'✕'} ${i+1}. ${esc(r.task.label)}</b><p>Your answer: ${r.selected===null?'Not answered':esc(r.selected)} · Correct answer: ${esc(r.correctText)}</p><p>${esc(r.task.why)}</p></div>`).join('');
  $('resultRetry').onclick=()=>startPbq(PBQS.findIndex(x=>x.id===p.id));$('resultHome').onclick=()=>setView('pbqs');pbqRun=null;setView('results');renderHome();
}
function exitPbq(){if(!pbqRun)return;if(confirm('Exit this PBQ? Your answers will not be graded.')){pbqRun=null;setView('pbqs');}}
function renderFlashcard(){
  const card=FLASHCARDS[flashOrder[flashIndex]];if(!card)return;
  $('flashPosition').textContent=`Card ${flashIndex+1} of ${flashOrder.length}`;$('flashProgress').style.width=((flashIndex+1)/flashOrder.length*100)+'%';
  $('flashKicker').textContent=card.domain.split(' ')[0]+' · '+card.objective;$('flashFront').textContent=card.front;$('flashBack').textContent=card.back;
  $('flashAnswer').hidden=!flashFlipped;$('knownCount').textContent=Object.keys(progress.flashKnown).filter(k=>progress.flashKnown[k]).length;$('reviewCount').textContent=Object.keys(progress.flashReview).filter(k=>progress.flashReview[k]).length;$('unseenCount').textContent=Math.max(0,FLASHCARDS.length-Object.keys(progress.flashKnown).filter(k=>progress.flashKnown[k]).length-Object.keys(progress.flashReview).filter(k=>progress.flashReview[k]).length);
}
function flipFlashcard(){flashFlipped=!flashFlipped;renderFlashcard();}
function markFlashcard(known){const idx=flashOrder[flashIndex];if(known){progress.flashKnown[idx]=true;delete progress.flashReview[idx];}else{delete progress.flashKnown[idx];progress.flashReview[idx]=true;}saveProgress();flashIndex=(flashIndex+1)%flashOrder.length;flashFlipped=false;renderFlashcard();}
function exportProgress(){
  const blob=new Blob([JSON.stringify({exportedAt:new Date().toISOString(),exam:'Security+ SY0-801 practice companion',progress},null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='security-plus-study-progress.json';a.click();URL.revokeObjectURL(url);
}
function renderReports(){
  const s=getStats(),pbqTotal=progress.pbqHistory.length;
  $('reportSummary').innerHTML=`<div><small>Total MCQ attempts</small><strong>${s.total}</strong></div><div><small>Overall accuracy</small><strong>${s.accuracy}%</strong></div><div><small>PBQs completed</small><strong>${pbqTotal}</strong></div>`;
  $('domainReport').innerHTML=DOMAIN_META.map(d=>{const a=progress.attempts.filter(x=>x.domain===d.name),c=a.filter(x=>x.correct).length,p=a.length?Math.round(c/a.length*100):0;return `<div class="report-row"><span class="name">${esc(d.short)}</span><div class="bar-track"><i style="width:${p}%"></i></div><span class="amount">${a.length?p+'%':'—'}</span></div>`;}).join('');
  $('difficultyReport').innerHTML=['Beginner','Intermediate','Advanced'].map(level=>{const a=progress.attempts.filter(x=>x.difficulty===level),c=a.filter(x=>x.correct).length,p=a.length?Math.round(c/a.length*100):0;return `<div class="difficulty-row"><span>${level}</span><div class="bar-track"><i style="width:${p}%"></i></div><span>${a.length?p+'%':'—'}</span></div>`;}).join('');
  const recent=[...progress.attempts].reverse().slice(0,6);
  $('recentSessions').innerHTML=recent.length?recent.map(a=>`<div class="recent-entry"><b>${a.correct?'✓ Correct':'✕ Incorrect'} · ${esc(a.mode)}</b><small>${esc(a.domain)} · ${esc(a.difficulty)} · ${new Date(a.date).toLocaleString()}</small></div>`).join(''):'<div class="muted small">No attempts yet. Start a practice session to build your report.</div>';
}
function resetProgress(){
  if(!confirm('Reset all locally saved attempts, bookmarks, PBQ scores, and flashcard progress? This cannot be undone.'))return;
  progress={attempts:[],bookmarks:[],pbqHistory:[],flashKnown:{},flashReview:{}};saveProgress();renderReports();renderHome();
}
function installApp(){
  if(deferredInstallPrompt){deferredInstallPrompt.prompt();deferredInstallPrompt.userChoice.finally(()=>{deferredInstallPrompt=null;});return;}
  alert('To install this app:\n\nAndroid: open this site in Chrome, tap the browser menu, then choose Install app or Add to Home screen.\n\niPhone: open this site in Safari, tap Share, then Add to Home Screen.\n\nFor offline use, open the app once while online after publishing it over HTTPS.');
}
// Navigation and setup

document.querySelectorAll('.nav-item').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.view)));
document.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.go)));
$('heroPractice').onclick=()=>setView('practice');$('heroExam').onclick=()=>{if(confirm('Start a randomized 90-question mock exam? The timer will begin immediately.'))beginQuiz(makeExam(),'exam');};
$('startPractice').onclick=startPractice;$('quizNext').onclick=nextQuiz;$('quizPrev').onclick=()=>{if(quiz&&quiz.index>0){quiz.index--;renderQuizQuestion();}};$('quizExit').onclick=exitQuiz;$('quizBookmark').onclick=toggleBookmark;$('submitExam').onclick=()=>{if(quiz&&confirm('Submit the 90-question mock exam now?'))finishQuiz(false);};
$('pbqNext').onclick=()=>movePbq(1);$('pbqPrev').onclick=()=>movePbq(-1);$('pbqExit').onclick=exitPbq;
$('flashCard').onclick=flipFlashcard;$('flashPrev').onclick=()=>{flashIndex=(flashIndex-1+flashOrder.length)%flashOrder.length;flashFlipped=false;renderFlashcard();};$('flashNext').onclick=()=>{flashIndex=(flashIndex+1)%flashOrder.length;flashFlipped=false;renderFlashcard();};$('flashKnown').onclick=()=>markFlashcard(true);$('flashUnknown').onclick=()=>markFlashcard(false);$('shuffleCards').onclick=()=>{flashOrder=shuffle(flashOrder);flashIndex=0;flashFlipped=false;renderFlashcard();};
$('exportProgress').onclick=exportProgress;$('resetProgress').onclick=resetProgress;$('installBtn').onclick=installApp;
initPracticeFilters();renderHome();renderPbqList();renderFlashcard();
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstallPrompt=e;});
window.addEventListener('online',()=>{$('offlineState').textContent='● Online';$('offlineState').classList.remove('offline');});
window.addEventListener('offline',()=>{$('offlineState').textContent='● Offline';$('offlineState').classList.add('offline');});
if(!navigator.onLine){$('offlineState').textContent='● Offline';$('offlineState').classList.add('offline');}
if('serviceWorker'in navigator){window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));}
