const $=id=>document.getElementById(id);
const escapeHtml=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const colors=[['#6366f1','#eef2ff'],['#10b981','#ecfdf5'],['#f59e0b','#fffbeb'],['#0ea5e9','#f0f9ff'],['#ec4899','#fdf2f8'],['#8b5cf6','#f5f3ff']];
const storageKey='studyflow.workspace.v2',runsKey='studyflow.runs.v1',authKey='studyflow.auth.v1';
let state,dirty=false,page=0,display='days',validated=null,runs=[],toastTimer,printing=false,currentUser=null;
let templates={},chatHistory=[];

function localDate(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
function addDays(value,offset){return new Date(Date.parse(value+'T00:00:00Z')+offset*86400000).toISOString().slice(0,10);}
async function api(path,payload){
  let response;
  try{response=await fetch(path,payload===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});}
  catch{throw new Error('Cannot reach the Python server. Start it with python app.py and try again.');}
  const result=await response.json();
  if(!response.ok)throw new Error(result.error||'The Python server could not complete the request.');
  return result;
}

const teamMembers=[
  {
    slot:1,
    name:'Nivaan Singh',
    enrollmentId:'S26CSEU3459',
    role:'Group Leader & Creator',
    isLeader:true,
    linkedin:'www.linkedin.com/in/nivaansingh',
    github:'https://github.com/NivaanSingh29',
  },
  {
    slot:2,
    name:'Moh Sameer Pasha',
    enrollmentId:'S26CSEU3466',
    role:'1st Year · Creator',
    linkedin:'www.linkedin.com/in/sameer-pasha-3a6418270',
    github:'https://github.com/0x-sxmeer',
  },
  {
    slot:3,
    name:'Harpreet Kaur',
    enrollmentId:'S26CSEU3447',
    role:'1st Year · Creator',
    linkedin:'https://www.linkedin.com/in/harpreet-kaur-4ab20642b',
    github:'https://github.com/Harpreet151',
  },
  {
    slot:4,
    name:'Mouli Nandan',
    enrollmentId:'S26CSEU3463',
    role:'1st Year · Creator',
    linkedin:'https://www.linkedin.com/in/mouli-nandan-3a9047444',
    github:'https://github.com/Moulinandan',
  },
  {
    slot:5,
    name:'Shatakshi Raj',
    enrollmentId:'S26CSEU3468',
    role:'1st Year · Creator',
    linkedin:'https://www.linkedin.com/in/shatakshi-raj-373366453',
    github:'https://github.com/shatakshiii12',
  },
];

function example(preset='firstyear'){
  const start=localDate();
  const presets={
    firstyear:{
      availability:[2.5,3,2.5,3,2.5,4.5,4],
      subjects:[
        {id:'calculus',name:'Calculus',examDate:addDays(start,5),hours:7,priority:'high'},
        {id:'ctp',name:'Computational Thinking and Programming',examDate:addDays(start,8),hours:8.5,priority:'high'},
        {id:'webdev',name:'Web Development',examDate:addDays(start,11),hours:6.5,priority:'medium'},
        {id:'digital',name:'Digital Design',examDate:addDays(start,14),hours:6,priority:'medium'},
      ],
    },
    finals:{
      availability:[2.5,3,2,3,2.5,4.5,4],
      subjects:[
        {id:'dsa',name:'Data Structures & Algorithms',examDate:addDays(start,5),hours:7.5,priority:'high'},
        {id:'math',name:'Engineering Mathematics',examDate:addDays(start,8),hours:8.5,priority:'high'},
        {id:'dbms',name:'Database Management Systems',examDate:addDays(start,11),hours:6,priority:'medium'},
        {id:'os',name:'Operating Systems',examDate:addDays(start,14),hours:6,priority:'medium'},
        {id:'comm',name:'Technical Communication',examDate:addDays(start,16),hours:3.5,priority:'low'},
      ],
    },
    stem:{
      availability:[3,3.5,3,3.5,3,5,5],
      subjects:[
        {id:'ochem',name:'Organic Chemistry',examDate:addDays(start,4),hours:8,priority:'high'},
        {id:'calc',name:'Linear Algebra & Calculus',examDate:addDays(start,7),hours:9,priority:'high'},
        {id:'emag',name:'Electromagnetism',examDate:addDays(start,10),hours:7.5,priority:'medium'},
        {id:'bio',name:'Molecular Biology',examDate:addDays(start,12),hours:6.5,priority:'medium'},
      ],
    },
    shortfall:{
      availability:[1.5,1.5,1,1.5,1.5,2,2],
      subjects:[
        {id:'discrete',name:'Discrete Mathematics',examDate:addDays(start,3),hours:6,priority:'high'},
        {id:'networks',name:'Computer Networks',examDate:addDays(start,5),hours:7,priority:'high'},
        {id:'compiler',name:'Compiler Design',examDate:addDays(start,7),hours:6,priority:'medium'},
      ],
    },
  };
  const chosen=presets[preset]||presets.firstyear;
  return {isExample:true,preset:presets[preset]?preset:'firstyear',input:{startDate:start,...structuredClone(chosen)},result:null};
}

function fresh(){const start=localDate();return {isExample:false,preset:null,input:{startDate:start,availability:[2,2,2,2,2,2,2],subjects:[{id:'s-'+crypto.randomUUID().slice(0,8),name:'',examDate:addDays(start,14),hours:5,priority:'medium'}]},result:null};}
function canRestore(input){return input&&typeof input.startDate==='string'&&Array.isArray(input.availability)&&input.availability.length===7&&input.availability.every(h=>Number.isFinite(h))&&Array.isArray(input.subjects)&&input.subjects.length>0&&input.subjects.length<=12&&input.subjects.every(s=>s&&typeof s.id==='string'&&typeof s.name==='string'&&typeof s.examDate==='string'&&Number.isFinite(s.hours)&&['low','medium','high'].includes(s.priority));}
function setTheme(theme,persist=false){
  document.documentElement.dataset.theme=theme;
  document.documentElement.style.colorScheme=theme;
  for(const name of ['light','dark'])$('theme-'+name).setAttribute('aria-pressed',String(theme===name));
  document.querySelector('meta[name="theme-color"]').content=theme==='dark'?'#090d16':'#6366f1';
  if(persist)try{localStorage.setItem('studyflow.theme',theme);}catch{toast('Theme changed. Browser storage is unavailable, so it cannot be remembered.');}
}
function readSaved(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}}
function save(){try{localStorage.setItem(storageKey,JSON.stringify(state));}catch{toast('Browser storage is unavailable. Export your plan to keep it.');}}
function saveRuns(){try{localStorage.setItem(runsKey,JSON.stringify(runs));}catch{toast('Run history could not be saved. Export it before leaving.');}}
function toast(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4000);}
function dateLabel(date,options={day:'numeric',month:'short'}){return new Date(date+'T00:00:00Z').toLocaleDateString('en-GB',{...options,timeZone:'UTC'});}
function download(name,content,type='text/plain'){const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);}
async function copy(text){try{await navigator.clipboard.writeText(text);toast('Copied to clipboard.');}catch{toast('Clipboard unavailable. Select the text and copy it manually.');}}

// Format plain text / lightweight markdown safely into escaped HTML
function formatMarkdown(text){
  const escaped=escapeHtml(text||'');
  const lines=escaped.split(/\r?\n/);
  const blocks=[];
  let inList=null;
  const closeList=()=>{if(inList){blocks.push(inList==='ul'?'</ul>':'</ol>');inList=null;}};
  const inline=str=>str
    .replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>')
    .replace(/`([^`]+?)`/g,'<code>$1</code>');

  for(const rawLine of lines){
    const line=rawLine.trim();
    if(!line){closeList();continue;}
    const ulMatch=line.match(/^[-*•]\s+(.+)$/);
    const olMatch=line.match(/^\d+\.\s+(.+)$/);
    const hMatch=line.match(/^#{1,4}\s+(.+)$/);
    if(ulMatch){
      if(inList!=='ul'){closeList();blocks.push('<ul>');inList='ul';}
      blocks.push(`<li>${inline(ulMatch[1])}</li>`);
    }else if(olMatch){
      if(inList!=='ol'){closeList();blocks.push('<ol>');inList='ol';}
      blocks.push(`<li>${inline(olMatch[1])}</li>`);
    }else if(hMatch){
      closeList();
      blocks.push(`<p><strong>${inline(hMatch[1])}</strong></p>`);
    }else{
      closeList();
      blocks.push(`<p>${inline(line)}</p>`);
    }
  }
  closeList();
  return blocks.join('');
}

function renderAuth(){
  const profile=$('user-profile'), loginBtn=$('open-login-btn');
  if(!profile||!loginBtn)return;
  if(currentUser){
    profile.hidden=false;loginBtn.hidden=true;
    $('user-name').textContent=currentUser.name||currentUser.username||'User';
    $('user-email').textContent=currentUser.username||'';
    $('user-avatar').textContent=(currentUser.name||currentUser.username||'U')[0].toUpperCase();
  }else{
    profile.hidden=true;loginBtn.hidden=false;
  }
}
function openAuthModal(){
  $('login-error').hidden=true;
  $('register-error').hidden=true;
  $('auth-panel-login').hidden=false;
  $('auth-panel-register').hidden=true;
  $('tab-login').classList.add('active');
  $('tab-register').classList.remove('active');
  $('auth-modal').hidden=false;
  setTimeout(()=>$('login-username').focus(),100);
}
function closeAuthModal(){$('auth-modal').hidden=true;}
function switchAuthTab(tab){
  $('auth-panel-login').hidden=tab!=='login';
  $('auth-panel-register').hidden=tab==='login';
  $('tab-login').classList.toggle('active',tab==='login');
  $('tab-register').classList.toggle('active',tab!=='login');
}

function updateWeeklyBadge(){
  const badge=$('weekly-total-badge');
  if(!badge)return;
  const total=state.input.availability.reduce((sum,h)=>sum+(Number.isFinite(h)?h:0),0);
  const formatted=Number.isInteger(total)?total:Number(total.toFixed(2));
  badge.textContent=`${formatted} hrs / week`;
}

function updatePresetChips(){
  document.querySelectorAll('.preset-chip').forEach(btn=>{
    btn.classList.toggle('active',Boolean(state.isExample&&btn.dataset.preset===(state.preset||'firstyear')));
  });
}

function normalizeExternalUrl(raw){
  if(typeof raw!=='string')return '';
  const trimmed=raw.trim();
  if(!trimmed)return '';
  const candidate=/^https?:\/\//i.test(trimmed)?trimmed:(/^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(trimmed)?`https://${trimmed}`:'');
  if(!candidate)return '';
  try{
    const parsed=new URL(candidate);
    return ((parsed.protocol==='https:'||parsed.protocol==='http:')&&!parsed.username&&!parsed.password)?parsed.href:'';
  }catch{return '';}
}

function formatSocialHandle(normalizedUrl,kind){
  if(!normalizedUrl)return '';
  try{
    const parsed=new URL(normalizedUrl);
    const cleanPath=parsed.pathname.replace(/\/+$/,'');
    if(kind==='github'&&cleanPath)return '@'+cleanPath.replace(/^\//,'');
    if(kind==='linkedin'&&cleanPath)return cleanPath.replace(/^\//,'');
    return parsed.hostname+cleanPath;
  }catch{return normalizedUrl;}
}

function getInitials(name){
  const parts=String(name||'').trim().split(/\s+/).filter(Boolean);
  if(!parts.length)return '?';
  if(parts.length===1)return parts[0].slice(0,2).toUpperCase();
  return (parts[0][0]+parts[parts.length-1][0]).toUpperCase();
}

const linkedinSvg='<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77Z"/></svg>';
const githubSvg='<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2A10 10 0 0 0 2 12c0 4.42 2.87 8.17 6.84 9.5.5.08.66-.23.66-.5v-1.69c-2.77.6-3.36-1.34-3.36-1.34-.46-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.87 1.52 2.34 1.07 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.92 0-1.11.38-2 1.03-2.71-.1-.25-.45-1.29.1-2.64 0 0 .84-.27 2.75 1.02.79-.22 1.65-.33 2.5-.33.85 0 1.71.11 2.5.33 1.91-1.29 2.75-1.02 2.75-1.02.55 1.35.2 2.39.1 2.64.65.71 1.03 1.6 1.03 2.71 0 3.82-2.34 4.66-4.57 4.91.36.31.69.92.69 1.85V21c0 .27.16.59.67.5C19.14 20.16 22 16.42 22 12A10 10 0 0 0 12 2Z"/></svg>';

function renderTeam(){
  const grid=$('team-grid'),banner=$('team-roster-banner'),countPill=$('team-count-pill'),statusPill=$('team-status-pill');
  if(!grid)return;
  const total=teamMembers.length;
  const added=teamMembers.filter(m=>Boolean(m.name&&m.name.trim())).length;
  if(countPill)countPill.textContent=`${total} Members`;
  if(statusPill){
    statusPill.textContent=`${added} / ${total} Added`;
    statusPill.className=`pill ${added===total?'mint':'amber'}`;
  }
  if(banner){
    const remaining=total-added;
    banner.innerHTML=remaining>0
      ?`<span class="pill lavender">Preview Layout</span><span>Showing <strong>${added} of ${total}</strong> member profiles. The remaining <strong>${remaining}</strong> ${remaining===1?'card slot shows':'card slots show'} how the full ${total}-member grid will look once ${remaining===1?'that member’s details are':'their details are'} added.</span>`
      :`<span class="pill mint">Complete Roster</span><span>All <strong>${total} project creators</strong> are listed below with their enrollment IDs, LinkedIn, and GitHub links.</span>`;
  }
  grid.innerHTML=teamMembers.map((member,idx)=>{
    const slotNum=String(member.slot||idx+1).padStart(2,'0');
    const isFilled=Boolean(member.name&&member.name.trim());
    const displayName=isFilled?member.name.trim():`Team Member ${member.slot||idx+1}`;
    const enrollment=member.enrollmentId&&member.enrollmentId.trim()?member.enrollmentId.trim():'Enrollment ID pending';
    const role=member.role&&member.role.trim()?member.role.trim():(isFilled?'Project Creator':'Awaiting member details');
    const linkedinUrl=normalizeExternalUrl(member.linkedin);
    const githubUrl=normalizeExternalUrl(member.github);
    const avatarText=isFilled?getInitials(displayName):slotNum;

    const linkedinMarkup=linkedinUrl
      ?`<a class="team-social-link linkedin" href="${escapeHtml(linkedinUrl)}" target="_blank" rel="noopener noreferrer"><span class="team-social-icon">${linkedinSvg}</span><span class="team-social-text"><strong>LinkedIn</strong><span>${escapeHtml(formatSocialHandle(linkedinUrl,'linkedin'))}</span></span><span class="team-social-arrow" aria-hidden="true">↗</span></a>`
      :`<span class="team-social-link pending" aria-disabled="true"><span class="team-social-icon">${linkedinSvg}</span><span class="team-social-text"><strong>LinkedIn</strong><span>Link pending</span></span></span>`;

    const githubMarkup=githubUrl
      ?`<a class="team-social-link github" href="${escapeHtml(githubUrl)}" target="_blank" rel="noopener noreferrer"><span class="team-social-icon">${githubSvg}</span><span class="team-social-text"><strong>GitHub</strong><span>${escapeHtml(formatSocialHandle(githubUrl,'github'))}</span></span><span class="team-social-arrow" aria-hidden="true">↗</span></a>`
      :`<span class="team-social-link pending" aria-disabled="true"><span class="team-social-icon">${githubSvg}</span><span class="team-social-text"><strong>GitHub</strong><span>Link pending</span></span></span>`;

    return `
      <article class="team-card ${isFilled?'filled':'pending'}${member.isLeader?' leader':''}">
        <div class="team-card-header">
          <div class="team-avatar" aria-hidden="true">${escapeHtml(avatarText)}</div>
          <div class="team-identity">
            <h3>${escapeHtml(displayName)}</h3>
            <span class="team-enrollment">${escapeHtml(enrollment)}</span>
          </div>
          <span class="team-slot-badge">#${escapeHtml(slotNum)}</span>
        </div>
        <div class="team-role">${member.isLeader?'<span aria-hidden="true">★ </span>':''}${escapeHtml(role)}</div>
        <div class="team-links">
          ${linkedinMarkup}
          ${githubMarkup}
        </div>
      </article>
    `;
  }).join('');
}

function renderForm(){
  $('start-date').value=state.input.startDate;
  $('subjects').innerHTML=state.input.subjects.map((s,i)=>`<div class="subject-row" data-id="${escapeHtml(s.id)}" style="--subject-color:${colors[i%colors.length][0]}"><div class="subject-top"><div><label for="subject-${i}">Subject name</label><input id="subject-${i}" data-field="name" aria-label="Subject ${i+1} name" value="${escapeHtml(s.name)}" maxlength="60" placeholder="e.g. Data Structures"></div><button type="button" class="remove-subject" data-remove="${escapeHtml(s.id)}" aria-label="Remove ${escapeHtml(s.name||'subject')}" ${state.input.subjects.length===1?'disabled':''}>×</button></div><div class="subject-fields"><div><label for="exam-${i}">Exam date</label><input id="exam-${i}" type="date" data-field="examDate" value="${escapeHtml(s.examDate)}"></div><div><label for="hours-${i}">Hours needed</label><input id="hours-${i}" aria-label="Total study hours needed for subject ${i+1}" type="number" data-field="hours" min="0.25" max="200" step="0.25" value="${s.hours}"></div><div><label for="priority-${i}">Priority</label><select id="priority-${i}" data-field="priority">${['low','medium','high'].map(p=>`<option value="${p}" ${s.priority===p?'selected':''}>${p[0].toUpperCase()+p.slice(1)}</option>`).join('')}</select></div></div></div>`).join('');
  $('subject-count').textContent=`${state.input.subjects.length} subject${state.input.subjects.length===1?'':'s'}`;
  $('add-subject').disabled=state.input.subjects.length>=12;
  $('availability').innerHTML=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map((day,i)=>`<label>${day}<input type="number" min="0" max="12" step="0.25" value="${state.input.availability[i]}" data-day="${i}" aria-label="${day} available study hours"></label>`).join('');
  updateWeeklyBadge();
}

function renderCoachCard(result){
  const card=$('ai-coach-card');
  if(!card)return;
  if(!result?.insights){card.hidden=true;return;}
  card.hidden=false;
  $('ai-coach-model').textContent=result.model?`Tailored by ${result.model}`:'Enhanced with AI';
  $('ai-coach-summary').textContent=result.insights.summary||'';
  const tips=Array.isArray(result.insights.tips)?result.insights.tips:[];
  $('ai-coach-tips').innerHTML=tips.map(t=>`<li>${escapeHtml(t)}</li>`).join('');
}

function renderPlan(){
  const result=state.result;
  const input=result?.input??state.input;
  const validation=result?.validation;
  $('example-hint').hidden=!state.isExample;
  updatePresetChips();
  const dayCount=result?.plan?.days.length??0;
  $('stat-subjects').textContent=input.subjects.length;
  $('stat-hours').innerHTML=`${validation?.scheduledHours??0}<span> hrs</span>`;
  $('stat-days').innerHTML=`${dayCount}<span> days</span>`;
  $('source-badge').textContent=result?.source==='ai'?'AI · tailored':'Local planner';
  $('schedule-range').textContent=result ? `${dateLabel(input.startDate)} – ${dateLabel(addDays(input.startDate,dayCount-1))} · ${dayCount} days, at your pace` : 'Your personalised plan will appear here.';
  $('plan-message').innerHTML=dirty?'<div class="draft-note">Your details have changed. Generate a new plan to apply them. The timetable below shows your previous inputs.</div>':validation&&!validation.complete?`<div class="notice"><strong>Some work needs more time.</strong> ${validation.coverage.filter(s=>s.remaining>0).map(s=>`${escapeHtml(s.name)}: ${s.remaining}h left`).join(' · ')}. Add availability, reduce your targets, or review your dates.</div>`:'';
  $('export-menu').disabled=!result;$('print-plan').disabled=!result;
  renderCoachCard(result);
  if(!result){$('schedule-content').innerHTML='<div class="empty-state"><strong>Your plan starts here.</strong><p>Add your subjects and free hours, then select <strong>Create my study plan</strong>.</p></div>';$('pagination').innerHTML='';$('checks-count').textContent='Not checked yet';$('validation-description').textContent='We’ll check your dates and hours when you create your plan.';$('constraint-checks').innerHTML='';return;}
  if(display==='subjects'){
    $('schedule-content').innerHTML=validation.coverage.map((s,i)=>`<div class="coverage-row" style="--subject-color:${colors[i%colors.length][0]}"><div class="coverage-title"><strong>${escapeHtml(s.name)}</strong><span>${s.scheduled} / ${s.required} hrs</span></div><div class="progress-track"><div class="progress-fill" style="width:${Math.min(100,s.scheduled/s.required*100)}%"></div></div><div class="coverage-caption">Exam ${dateLabel(input.subjects.find(x=>x.id===s.subjectId).examDate)}${s.remaining?` · ${s.remaining}h still to allocate`:' · Target covered'}</div></div>`).join('');
    $('pagination').innerHTML='';
  }else{
    const days=printing?result.plan.days:result.plan.days.slice(page*7,page*7+7);
    const subjects=Object.fromEntries(input.subjects.map((s,i)=>[s.id,{...s,color:colors[i%colors.length]}]));
    $('schedule-content').innerHTML=`<table class="schedule-table"><thead><tr><th>Day / date</th><th>Your focus</th><th>Study approach</th></tr></thead><tbody>${days.map(day=>`<tr><td class="date-cell"><strong>${dateLabel(day.date,{weekday:'short'})}</strong><span>${dateLabel(day.date)}</span></td><td>${day.sessions.length?`<div class="session-list">${day.sessions.map(s=>`<div class="session" style="--subject-color:${subjects[s.subjectId].color[0]};--subject-bg:${subjects[s.subjectId].color[1]}"><span class="session-dot"></span><span class="subject-label" title="${escapeHtml(subjects[s.subjectId].name)}">${escapeHtml(subjects[s.subjectId].name)}</span><span class="session-hours">${s.hours} hr${s.hours===1?'':'s'}</span></div>`).join('')}</div>`:'<span class="rest-text">Rest / free time</span>'}</td><td>${day.sessions.length?day.sessions.map(s=>`<div class="task-text">${escapeHtml(s.task)}</div>`).join(''):'<span class="task-text">Keep some space for yourself.</span>'}</td></tr>`).join('')}</tbody></table>`;
    const pages=Math.ceil(dayCount/7);
    $('pagination').innerHTML=pages>1?`<button id="prev-week" ${page===0?'disabled':''}>Previous</button><span>Days ${page*7+1}–${Math.min(page*7+7,dayCount)} of ${dayCount}</span><button id="next-week" ${page===pages-1?'disabled':''}>Next</button>`:'';
    $('prev-week')?.addEventListener('click',()=>{page--;renderPlan();});$('next-week')?.addEventListener('click',()=>{page++;renderPlan();});
  }
  $('checks-count').textContent=`${validation.checks.filter(c=>c.pass).length} / 6 passed`;
  $('validation-description').textContent=validation.complete?'Your study targets fit within your available time.':'The schedule respects your limits. Some study targets need more time.';
  $('constraint-checks').innerHTML=validation.checks.map(c=>`<span class="constraint-check ${c.pass?'':'failed'}"><b>${c.pass?'✓':'×'}</b> ${escapeHtml(c.name)}</span>`).join('');
}

function markDirty(){dirty=!!state.result;state.isExample=false;state.preset=null;validated=null;$('use-ai-plan').disabled=true;$('ai-validation').textContent='';$('repair-prompt').value='';$('form-errors').hidden=true;save();renderPlan();renderPrompt();}

async function generate(){
  const input=structuredClone(state.input),button=$('generate-plan');
  button.disabled=true;button.textContent='Creating your plan…';
  try{
    const result=await api('/api/plan',{input});
    if(JSON.stringify(state.input)!==JSON.stringify(input))return false;
    $('form-errors').hidden=result.ok;
    if(!result.ok){$('form-errors').textContent=result.errors.join(' ');$('form-errors').scrollIntoView({block:'center',behavior:'smooth'});return false;}
    state.result={...result,input};dirty=false;page=0;save();renderPlan();return true;
  }catch(error){$('form-errors').hidden=false;$('form-errors').textContent=error.message;return false;}
  finally{button.disabled=false;button.innerHTML='<span aria-hidden="true">✦</span> Create my study plan';}
}

async function enhancePlanWithAI(provider,triggerBtn,redirectToPlanner=false){
  const input=structuredClone(state.input);
  const original=triggerBtn.innerHTML;
  triggerBtn.disabled=true;
  triggerBtn.textContent='Tailoring with AI…';
  try{
    const res=await api('/api/ai/enhance-plan',{
      input,
      plan:dirty?null:state.result?.plan,
      provider,
    });
    if(JSON.stringify(state.input)!==JSON.stringify(input))return;
    state.result={...res,input};
    dirty=false;page=0;
    save();renderPlan();
    toast(`Plan tailored by ${res.model}!`);
    if(redirectToPlanner)location.hash='planner';
  }catch(err){
    toast('AI Enhance failed: '+err.message);
  }finally{
    triggerBtn.disabled=false;
    triggerBtn.innerHTML=original;
  }
}

function renderChat(){
  const thread=$('ai-chat-thread');
  if(!thread)return;
  if(!chatHistory.length){
    thread.innerHTML='<div class="chat-empty"><strong>Ready to help with your studies.</strong><p>Type any doubt below — for example: <em>"Explain Dynamic Programming simply"</em>, <em>"Give me formulas to remember for Physics"</em>, or click a quick chip above.</p></div>';
    return;
  }
  thread.innerHTML=chatHistory.map(m=>`
    <div class="chat-msg ${m.role}">
      <div class="chat-avatar" aria-hidden="true">${m.role==='user'?'You':'✦'}</div>
      <div class="chat-bubble">
        ${m.role==='assistant'&&m.model?`<div class="chat-meta">${escapeHtml(m.model)}</div>`:''}
        ${m.role==='user'?`<p>${escapeHtml(m.text)}</p>`:formatMarkdown(m.text)}
      </div>
    </div>
  `).join('');
  thread.scrollTop=thread.scrollHeight;
}

async function submitDoubt(questionText){
  const question=(questionText??$('ai-question').value).trim();
  if(!question){$('ai-question').focus();return;}
  const provider=$('ask-provider')?.value||'gemini';
  const includeCtx=$('ask-include-context')?.checked;
  const btn=$('ask-ai-btn');
  const original=btn.textContent;

  const historySnapshot=chatHistory.map(({role,text})=>({role,text}));
  chatHistory.push({role:'user',text:question});
  $('ai-question').value='';
  renderChat();

  btn.disabled=true;btn.textContent='Thinking…';
  try{
    const shortfalls=state.result?.validation?.coverage?.filter(s=>s.remaining>0).map(s=>`${s.name}: ${s.remaining}h remaining`)||[];
    const res=await api('/api/ai/ask',{
      question,
      provider,
      history:historySnapshot,
      context:includeCtx?{...state.input,shortfalls}:null,
    });
    chatHistory.push({role:'assistant',text:res.answer,model:res.model});
    renderChat();
  }catch(err){
    chatHistory.push({role:'assistant',text:`Sorry, I hit an error: ${err.message}`,model:'Error'});
    renderChat();
  }finally{
    btn.disabled=false;btn.textContent=original;
  }
}

async function loadAiStatus(){
  const gPill=$('gemini-status-pill'), nPill=$('nvidia-status-pill');
  if(!gPill||!nPill)return;
  try{
    const s=await api('/api/ai/status');
    gPill.textContent=s.geminiReady?'Gemini Ready ✓':'Gemini Key Missing';
    gPill.className=`pill ${s.geminiReady?'mint':'amber'}`;
    nPill.textContent=s.nvidiaReady?'NVIDIA Ready ✓':'NVIDIA Key Missing';
    nPill.className=`pill ${s.nvidiaReady?'mint':'amber'}`;
  }catch{
    gPill.textContent='AI Status Offline';
    nPill.textContent='AI Status Offline';
  }
}

const versionNotes={v1:'Baseline: a simple planning instruction. No enforced schema or explicit feasibility policy. Its response may need format repair; record this as a limitation.',v2:'Adds subject IDs, JSON output, date coverage, and hard limits. Targets are explicit, but the treatment of impossible requests is less detailed.',v3:'Adds a worked example, strict 15-minute increments, infeasibility handling, and self-check instructions. Improvements must be measured with actual model runs.'};
function renderPrompt(){const version=$('prompt-version').value;$('version-note').textContent=versionNotes[version];$('prompt-text').value=(templates[version]||'Connecting to the Python server…').replace('{student_input}',JSON.stringify(state.input,null,2));}
function renderRuns(){
  $('run-count').textContent=`${runs.length} actual run${runs.length===1?'':'s'}`;
  $('experiment-log').innerHTML=runs.length?[...runs].reverse().map(r=>`<div class="experiment-entry"><strong>${escapeHtml(r.version)} · ${escapeHtml(r.model)}</strong><br>${new Date(r.timestamp).toLocaleString()} · ${r.validation?`${r.validation.checks.filter(c=>c.pass).length}/6 checks passed · ${r.validation.complete?'targets covered':'targets not fully covered'}`:'JSON could not be parsed'}${r.error?`<br>${escapeHtml(r.error)}`:''}</div>`).join(''):'<div class="empty-state">No AI runs recorded yet. Start with the Prompt lab.</div>';
}
let activeView=null;
function route(){const view=['planner','lab','evaluation','guide','team'].includes(location.hash.slice(1))?location.hash.slice(1):'planner';const changed=activeView!==null&&activeView!==view;activeView=view;for(const id of ['planner','lab','evaluation','guide','team'])$(`${id}-view`).hidden=id!==view;document.querySelectorAll('[data-view]').forEach(a=>a.classList.toggle('active',a.dataset.view===view));$('breadcrumb').textContent={planner:'Study planner',lab:'AI lab & doubts',evaluation:'Evaluation',guide:'Project guide',team:'Team & creators'}[view];if(view==='lab'){renderPrompt();renderChat();loadAiStatus();}if(view==='evaluation')renderRuns();if(view==='team')renderTeam();if(changed)window.scrollTo({top:0,behavior:'instant'});}

state=readSaved(storageKey,null);
if(!state || !canRestore(state.input))state=example('firstyear');
runs=readSaved(runsKey,[]);if(!Array.isArray(runs))runs=[];
currentUser=readSaved(authKey,null);
$('today').textContent=new Date().toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'});
setTheme(document.documentElement.dataset.theme==='dark'?'dark':'light');

// Render saved data immediately; bind controls before async API checks.
const savedResult=state.result;state.result=null;
renderForm();renderPlan();renderRuns();renderAuth();renderTeam();route();

window.addEventListener('hashchange',route);
$('theme-light').addEventListener('click',()=>setTheme('light',true));
$('theme-dark').addEventListener('click',()=>setTheme('dark',true));
$('planner-form').addEventListener('submit',async event=>{event.preventDefault();if(await generate()){toast('Your study plan is ready.');$('schedule-heading').scrollIntoView({block:'start',behavior:'smooth'});}});
$('start-date').addEventListener('change',event=>{state.input.startDate=event.target.value;markDirty();});
$('subjects').addEventListener('input',event=>{const field=event.target.dataset.field;if(!field)return;const s=state.input.subjects.find(s=>s.id===event.target.closest('[data-id]').dataset.id);s[field]=field==='hours'?Number(event.target.value):event.target.value;markDirty();});
$('subjects').addEventListener('click',event=>{const button=event.target.closest('[data-remove]');if(!button||state.input.subjects.length<=1)return;state.input.subjects=state.input.subjects.filter(s=>s.id!==button.dataset.remove);renderForm();markDirty();});
$('add-subject').addEventListener('click',()=>{if(state.input.subjects.length>=12)return;state.input.subjects.push({id:'s-'+crypto.randomUUID().slice(0,8),name:'',examDate:Number.isFinite(Date.parse(state.input.startDate))?addDays(state.input.startDate,14):'',hours:5,priority:'medium'});renderForm();markDirty();$('subjects').lastElementChild.querySelector('input').focus();});
$('availability').addEventListener('input',event=>{if(event.target.dataset.day===undefined)return;state.input.availability[Number(event.target.dataset.day)]=Number(event.target.value);updateWeeklyBadge();markDirty();});

async function loadExamplePreset(preset='firstyear'){
  state=example(preset);dirty=false;page=0;validated=null;$('form-errors').hidden=true;$('use-ai-plan').disabled=true;$('ai-validation').textContent='';$('repair-prompt').value='';
  save();renderForm();renderPlan();renderPrompt();await generate();renderPrompt();
  const labels={firstyear:'1st Year subjects example loaded.',finals:'College Finals example loaded.',stem:'STEM Intensive example loaded.',shortfall:'Tight Deadline demo loaded (shows shortfall handling).'};
  toast(labels[preset]||'Example loaded. Make it your own.');
}

$('load-example').addEventListener('click',()=>loadExamplePreset('firstyear'));
document.querySelectorAll('.preset-chip').forEach(btn=>{
  btn.addEventListener('click',()=>loadExamplePreset(btn.dataset.preset));
});

$('start-fresh').addEventListener('click',()=>{state=fresh();dirty=false;page=0;validated=null;$('form-errors').hidden=true;$('use-ai-plan').disabled=true;$('ai-validation').textContent='';$('repair-prompt').value='';renderForm();save();renderPlan();renderPrompt();$('subjects').querySelector('input').focus();toast('Ready for your subjects.');});
$('apply-daily-hours').addEventListener('click',()=>{const raw=$('daily-hours').value,hours=Number(raw);if(!raw||!Number.isFinite(hours)||hours<0||hours>12||!Number.isInteger(hours*4)){toast('Choose 0–12 hours in 15-minute increments, such as 1.5.');$('daily-hours').focus();return;}state.input.availability=Array(7).fill(hours);renderForm();markDirty();toast(`${hours} study hours applied to every day.`);});
$('table-toggle').addEventListener('click',()=>{display='days';$('table-toggle').classList.add('selected');$('subjects-toggle').classList.remove('selected');$('table-toggle').setAttribute('aria-pressed','true');$('subjects-toggle').setAttribute('aria-pressed','false');renderPlan();});
$('subjects-toggle').addEventListener('click',()=>{display='subjects';$('subjects-toggle').classList.add('selected');$('table-toggle').classList.remove('selected');$('subjects-toggle').setAttribute('aria-pressed','true');$('table-toggle').setAttribute('aria-pressed','false');renderPlan();});
$('export-menu').addEventListener('click',async()=>{
  if(!state.result)return;
  try{const result=state.result;const response=await fetch('/api/export',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({input:result.input,plan:result.plan})});if(!response.ok)throw new Error((await response.json()).error);download('studyflow-plan.csv',await response.text(),'text/csv;charset=utf-8');}catch(error){toast(error.message||'Could not download the plan.');}
});
$('print-plan').addEventListener('click',()=>{if(!state.result)return;const oldDisplay=display;display='days';printing=true;renderPlan();window.print();printing=false;display=oldDisplay;renderPlan();});

// AI Enhance Plan triggers
$('enhance-plan-btn')?.addEventListener('click',e=>enhancePlanWithAI($('ai-enhance-provider')?.value||'gemini',e.currentTarget,false));
$('lab-enhance-gemini')?.addEventListener('click',e=>enhancePlanWithAI('gemini',e.currentTarget,true));
$('lab-enhance-nvidia')?.addEventListener('click',e=>enhancePlanWithAI('nvidia',e.currentTarget,true));

// AI Doubt Solver triggers
$('ask-ai-form')?.addEventListener('submit',e=>{e.preventDefault();submitDoubt();});
$('ai-question')?.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();submitDoubt();}
});
document.querySelectorAll('.quick-chip').forEach(chip=>{
  chip.addEventListener('click',()=>submitDoubt(chip.dataset.prompt));
});
$('clear-chat-btn')?.addEventListener('click',()=>{chatHistory=[];renderChat();toast('Chat cleared.');});

// Prompt Lab JSON Runner & Validator
$('prompt-version').addEventListener('change',()=>{validated=null;$('use-ai-plan').disabled=true;renderPrompt();});
$('copy-prompt').addEventListener('click',()=>copy($('prompt-text').value));
$('download-prompt').addEventListener('click',()=>download(`P1-${$('prompt-version').value}.txt`,$('prompt-text').value));
async function runWithAI(provider='gemini'){
  const prompt=$('prompt-text').value;
  if(!prompt)return;
  const btn=provider==='gemini'?$('run-gemini-btn'):$('run-nvidia-btn');
  const original=btn.innerHTML;
  btn.disabled=true;btn.textContent='Generating with AI…';
  try{
    const res=await api('/api/ai/generate',{prompt,provider});
    $('model-name').value=res.model;
    $('ai-response').value=res.rawOutput;
    toast(`Received plan from ${res.model}! Validating…`);
    $('validate-ai').click();
  }catch(err){
    toast('AI Error: '+err.message);
  }finally{
    btn.disabled=false;btn.innerHTML=original;
  }
}
$('run-gemini-btn')?.addEventListener('click',()=>runWithAI('gemini'));
$('run-nvidia-btn')?.addEventListener('click',()=>runWithAI('nvidia'));
$('copy-repair').addEventListener('click',()=>{if($('repair-prompt').value)copy($('repair-prompt').value);else toast('Validate a failed response first.');});
$('ai-response').addEventListener('input',()=>{validated=null;$('use-ai-plan').disabled=true;});
$('validate-ai').addEventListener('click',async()=>{
  const model=$('model-name').value.trim();if(!model){toast('Enter the tool and model used for this run.');$('model-name').focus();return;}
  const input=structuredClone(state.input),raw=$('ai-response').value,version=$('prompt-version').value,prompt=$('prompt-text').value;
  const button=$('validate-ai');button.disabled=true;$('use-ai-plan').disabled=true;validated=null;
  try{
    const result=await api('/api/validate-response',{input,rawOutput:raw});
    if(JSON.stringify(input)!==JSON.stringify(state.input)||raw!==$('ai-response').value||version!==$('prompt-version').value)return;
    if(result.inputErrors){$('ai-validation').textContent='Fix the planner inputs first: '+result.inputErrors.join(' ');return;}
    const {plan,validation,error,repairPrompt}=result;
    $('ai-validation').innerHTML=error?`<div class="error-box">${escapeHtml(error)}</div>`:`<div class="notice ${validation.valid?'success':''}"><strong>${validation.checks.filter(c=>c.pass).length}/6 checks passed.</strong> ${validation.complete?'All study targets are covered.':'Some study targets remain uncovered.'}</div>${validation.violations.length?`<ul>${validation.violations.map(v=>`<li>${escapeHtml(v)}</li>`).join('')}</ul>`:''}`;
    $('repair-prompt').value=repairPrompt;
    validated=validation?.valid?{plan,validation,input,source:'ai',engine:'python',generatedAt:new Date().toISOString()}:null;
    $('use-ai-plan').disabled=!validated;
    runs.push({timestamp:new Date().toISOString(),version,model,input,prompt,rawOutput:raw,validation:validation??null,error:error??null,engine:'python'});
    if(runs.length>100)runs=runs.slice(-100);saveRuns();renderRuns();
  }catch(error){$('ai-validation').textContent=error.message;}
  finally{button.disabled=false;}
});
$('use-ai-plan').addEventListener('click',()=>{if(!validated)return;state.result=structuredClone(validated);dirty=false;page=0;save();renderPlan();location.hash='planner';toast('Checked AI schedule applied.');});
$('export-evidence').addEventListener('click',()=>download('studyflow-ai-runs.json',JSON.stringify({exportedAt:new Date().toISOString(),runs},null,2),'application/json'));
$('copy-pitch-btn')?.addEventListener('click',()=>copy($('pitch-text')?.innerText||''));
$('clear-runs').addEventListener('click',()=>{if(!runs.length)return;if(!window.confirm('Clear the saved AI experiment log on this device? Export it first if you need the evidence.'))return;runs=[];saveRuns();renderRuns();});

// Authentication Event Listeners
$('tab-login')?.addEventListener('click',()=>switchAuthTab('login'));
$('tab-register')?.addEventListener('click',()=>switchAuthTab('register'));
$('open-login-btn')?.addEventListener('click',openAuthModal);
$('close-auth-modal')?.addEventListener('click',closeAuthModal);
$('auth-modal')?.addEventListener('click',e=>{if(e.target===$('auth-modal'))closeAuthModal();});
$('logout-btn')?.addEventListener('click',()=>{
  currentUser=null;
  try{localStorage.removeItem(authKey);}catch{}
  renderAuth();
  toast('Signed out successfully.');
});
$('login-form')?.addEventListener('submit',async e=>{
  e.preventDefault();
  const username=$('login-username').value.trim();
  const password=$('login-password').value;
  const err=$('login-error'), btn=$('login-btn');
  err.hidden=true;
  if(!username||!password){err.textContent='Please enter your username and password.';err.hidden=false;return;}
  btn.disabled=true;btn.textContent='Signing in…';
  try{
    const res=await api('/api/auth/login',{username,password});
    currentUser=res.user;
    try{localStorage.setItem(authKey,JSON.stringify(currentUser));}catch{}
    renderAuth();closeAuthModal();
    toast(`Welcome back, ${currentUser.name||currentUser.username}!`);
  }catch(error){err.textContent=error.message;err.hidden=false;}
  finally{btn.disabled=false;btn.textContent='Sign in';}
});
$('register-form')?.addEventListener('submit',async e=>{
  e.preventDefault();
  const username=$('reg-username').value.trim();
  const password=$('reg-password').value;
  const name=$('reg-name').value.trim();
  const err=$('register-error'), btn=$('register-btn');
  err.hidden=true;
  btn.disabled=true;btn.textContent='Creating account…';
  try{
    const res=await api('/api/auth/register',{username,password,name});
    currentUser=res.user;
    try{localStorage.setItem(authKey,JSON.stringify(currentUser));}catch{}
    renderAuth();closeAuthModal();
    toast(`Account created! Welcome, ${currentUser.name||currentUser.username}!`);
  }catch(error){err.textContent=error.message;err.hidden=false;}
  finally{btn.disabled=false;btn.textContent='Create account';}
});
try{
  ({templates}=await api('/api/prompts'));
  if(savedResult){const validation=await api('/api/check',{input:savedResult.input,plan:savedResult.plan});if(validation.valid){state.result={...savedResult,validation};dirty=JSON.stringify(state.input)!==JSON.stringify(savedResult.input);}}
  if(!state.result){const {errors}=await api('/api/validate-input',{input:state.input});if(!errors.length)await generate();}
  renderPlan();renderPrompt();loadAiStatus();
}catch(error){$('form-errors').hidden=false;$('form-errors').textContent=error.message;}
try{const data=await api('/api/evaluation');$('test-summary').textContent=`${data.results.filter(r=>r.pass).length} / ${data.results.length} passed`;$('evaluation-table').innerHTML=data.results.map(r=>`<tr><td>${escapeHtml(r.id)}</td><td>${escapeHtml(r.name)}</td><td>${escapeHtml(r.type)}</td><td>${escapeHtml(r.expected)}</td><td>${escapeHtml(r.actual)}</td><td class="${r.pass?'result-pass':'result-fail'}">${r.pass?'Pass':'Fail'}</td></tr>`).join('');}catch{$('test-summary').textContent='Results unavailable';$('evaluation-table').innerHTML='<tr><td colspan="6">Start the Python server and run python -m backend.evaluate to save the latest local results.</td></tr>';}
