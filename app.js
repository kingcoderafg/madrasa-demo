{
const $ = (s, r=document) => r.querySelector(s), $$ = (s, r=document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
firebase.initializeApp(SITE.firebase);
const auth = firebase.auth(), db = firebase.firestore(), inc = n => firebase.firestore.FieldValue.increment(n);
if (!DEMO && location.hostname==='localhost' && window.EMU) window.EMU(auth, db);

/* ---------- state: U is what is on screen, C is what was loaded, me is who is signed in ---------- */
let U = {ft:'tonight', login:'in', mlang:'en', area:'read', month:-1, tab:'register', otab:'overview', learn:'letters', letter:1, surah:0, score:[0,0], notice:'evening'}, draft = {}, C = {classes:[], site:{}}, me = null, page = 'home', downloads = null, stopScreen = null;
const iso = (d=new Date()) => new Intl.DateTimeFormat('en-CA', {timeZone:'Europe/London'}).format(d);
// Browsers have no Pashto dates, so those are written here.
const PS = {m:['جنوري','فبروري','مارچ','اپرېل','مۍ','جون','جولای','اګست','سپټمبر','اکتوبر','نومبر','ډیسمبر'], w:['یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه','شنبه']};
function nice(d, o={weekday:'long', day:'numeric', month:'long'}){
  const t = new Date(d+'T12:00Z');
  if (I18N.lang==='ps') return (o.weekday ? PS.w[t.getUTCDay()]+'، ' : '') + [o.day && t.getUTCDate(), PS.m[t.getUTCMonth()], o.year && t.getUTCFullYear()].filter(Boolean).join(' ');
  return new Intl.DateTimeFormat({en:'en-GB',ur:'ur-u-nu-latn',fa:'fa-AF-u-ca-gregory-nu-latn',ar:'ar-u-ca-gregory-nu-latn'}[I18N.lang], {timeZone:'UTC', ...o}).format(t);
}
const WHY = ['Sick','Away','Running late','Leaving early'];
const TOMORROW = () => iso(new Date(Date.now()+864e5));
const TODAY = () => iso(), MONTH = () => iso().slice(0,7);
const val = (id, d='') => draft[id] ?? d;
const clearDraft = pre => Object.keys(draft).forEach(k => k.startsWith(pre) && delete draft[k]);
const toast = t => { $('#toast').textContent = t; clearTimeout(toast.t); toast.t = setTimeout(() => $('#toast').textContent = '', 4500); };
const list = async q => (await q.get()).docs.map(d => ({id:d.id, ...d.data()}));
const cls = id => C.classes.find(c => c.id===id) || {id, name:'No class yet', teacher:'the teacher', room:'', code:'?'};
const first = p => p.name.split(' ')[0];
const mail = s => s.trim().toLowerCase();
const age = p => { const [y,m,d] = p.dob.split('-').map(Number), [Y,M,D] = TODAY().split('-').map(Number); return Y-y-(M<m || (M===m && D<d) ? 1 : 0); };
const why = e => ({'permission-denied':'Your account does not have access to that.','unavailable':'No connection. Please try again.','auth/invalid-credential':'That email and password do not match.','auth/invalid-login-credentials':'That email and password do not match.','auth/wrong-password':'That email and password do not match.','auth/user-not-found':'That email and password do not match.','auth/email-already-in-use':'There is already an account with that email. Sign in, or reset the password.','auth/weak-password':'Please choose a longer password.','auth/invalid-email':'Please check the email address.','auth/too-many-requests':'Too many tries. Please wait a few minutes.','auth/network-request-failed':'No connection. Please try again.','resource-exhausted':'The site has reached its free limit for today. It resets overnight.'}[e.code] || 'Something went wrong. Please try again.');

/* ---------- small pieces ---------- */
const field = (id, label, o={}) => `<label for="${id}">${label}${o.hint?` <small>${o.hint}</small>`:''}<input id="${id}" data-d type="${o.type||'text'}" value="${o.type==='password'?'':esc(val(id,o.def))}" ${o.attr||''}></label>`;
const area = (id, label, o={}) => `<label for="${id}">${label}${o.hint?` <small>${o.hint}</small>`:''}<textarea id="${id}" data-d rows="${o.rows||3}" maxlength="${o.max||900}">${esc(val(id,o.def))}</textarea></label>`;
const select = (id, label, opts, o={}) => `<label for="${id}">${label}<select id="${id}" ${o.act?`data-act="${o.act}"`:'data-d'}>${opts.map(([v,t]) => `<option value="${esc(v)}" ${String(val(id,o.def))===String(v)?'selected':''}>${esc(t)}</option>`).join('')}</select></label>`;
const tick = (id, label, def=false) => `<label class="tick" for="${id}"><input type="checkbox" id="${id}" data-d ${val(id,def)?'checked':''}><span>${label}</span></label>`;
const tabs = (act, items, on) => `<div class="chips">${items.map(([v,t]) => `<button type="button" class="pick" data-act="${act}" data-v="${esc(v)}" aria-pressed="${String(v)===String(on)}">${t}</button>`).join('')}</div>`;
// The everyday tabs stay in view. The rest sit behind More, which opens by itself when one of them is in use.
const tabs2 = (act, main, more, on, n=0) => { const open = U.tabsmore || more.some(([v]) => v===on), t = ([v,x]) => `<button type="button" class="pick" data-act="${act}" data-v="${v}" aria-pressed="${v===on}">${x}</button>`; return `<div class="ft"><div class="chips">${main.map(t).join('')}<button type="button" class="pick" data-act="tabsmore" aria-expanded="${open}">${open?'Less':n?`More (${n})`:'More'}</button></div>${open?`<div class="chips">${more.map(t).join('')}</div>`:''}</div>`; };
const bar = (v, max) => `<div class="bar"><i style="width:${Math.min(100, v/max*100)}%"></i></div>`;
const level = v => v>=10 ? 'Excelling' : v>=7 ? 'Secure' : v>=4 ? 'Developing' : 'Beginning';
const sk = (p, k) => p.skills?.[k] || 0;
const dates = p => Object.keys(p.att||{}).sort().slice(-20);
const marks = p => dates(p).map(d => p.att[d]);
const rate = p => { const a = marks(p); return a.length ? Math.round(a.filter(x => x!=='A').length/a.length*100) : null; };
const pct = p => rate(p)===null ? 'No classes yet' : rate(p)+'%';
const dots = p => { const a = marks(p); return a.length ? `<div class="dots" role="img" aria-label="Last ${a.length} classes: ${a.filter(x=>x==='P').length} on time, ${a.filter(x=>x==='L').length} late, ${a.filter(x=>x==='A').length} absent">${a.map((x,i) => `<i class="${x==='P'||x==='L'?x:'A'}" title="${nice(dates(p)[i])}">${x==='P'?'✓':x==='L'?'L':'A'}</i>`).join('')}</div>` : ''; };
const confirmBtn = (act, v, label) => `<button type="button" class="ghost warn" data-act="sure" data-v="${act}|${esc(v)}">${U.sure===act+'|'+v ? 'Tap again to confirm' : label}</button>`;
const wa = p => { const d = String(p.phone||'').replace(/\D/g,'').replace(/^0(?=\d{10}$)/,'44'); return d.length>=11 ? d : ''; };
const waLink = (p, msg) => wa(p) ? `<a class="btn ghost" target="_blank" rel="noopener" href="https://wa.me/${wa(p)}?text=${encodeURIComponent(msg)}">Send on WhatsApp</a>` : '';

/* ---------- the growth tree ---------- */
const LIMBS = [[62,300,'start'],[40,196,'start'],[136,92,'middle'],[284,92,'middle'],[380,196,'end'],[358,300,'end']];
function tree(p, vals=p.skills||{}, on='', live=true){
  let leaves = '', limbs = '', labels = '';
  AREAS.forEach((a,i) => {
    const [x,y,anc] = LIMBS[i], sx = 210, sy = i===0||i===5 ? 318 : i===1||i===4 ? 262 : 214, v = vals[a.k]||0;
    const cx = (sx+x)/2, cy = Math.max(sy, y) - (i===2||i===3 ? 20 : 2);
    limbs += `<path d="M${sx} ${sy+22}Q${cx} ${cy} ${x} ${y}" stroke-width="${on===a.k?11:7}"/>`;
    for (let n=0;n<12;n++){
      const t = .26 + n*.067, q = 1-t, px = q*q*sx+2*q*t*cx+t*t*x, py = q*q*(sy+22)+2*q*t*cy+t*t*y;
      const dx = 2*q*(cx-sx)+2*t*(x-cx), dy = 2*q*(cy-sy-22)+2*t*(y-cy), r = Math.atan2(dy,dx)*180/Math.PI + (n%2?52:-52), lit = n < v;
      leaves += `<path class="lf" transform="translate(${px.toFixed(1)} ${py.toFixed(1)}) rotate(${r.toFixed()})" d="M0 0C6-12 20-13 29 0 20 13 6 12 0 0Z" fill="${lit?'var(--leaf)':'none'}" stroke="${lit?'var(--card)':'var(--spot)'}" stroke-width="1.5"/>`;
    }
    const ly = i===2||i===3 ? y-34 : i===1||i===4 ? y-44 : y+58, tx = i<2 ? 8 : i>3 ? 412 : i===2 ? x-14 : x+14;
    if (live) labels += `<g data-act="area" data-v="${a.k}"><rect x="${tx-(anc==='start'?6:anc==='end'?92:49)}" y="${ly-24}" width="98" height="36" rx="8" fill="${on===a.k?'var(--soft)':'transparent'}"/><text x="${tx}" y="${ly}" text-anchor="${anc}">${a.short} ${v}</text></g>`;
  });
  return `<svg class="tree" viewBox="0 0 420 460" role="img" aria-label="${esc(first(p))}'s tree: ${AREAS.map(a => `${a.name} ${vals[a.k]||0} of 12`).join(', ')}">
  <g fill="none" stroke="var(--bark)" stroke-linecap="round">${limbs}</g><path d="M190 402C202 350 196 290 206 190h9c8 100 4 160 17 212z" fill="var(--bark)"/>
  ${leaves}<path d="M150 392h120l-15 58H165z" fill="var(--brand)"/><path d="M142 382h136v20H142z" fill="var(--teal-f)"/>
  <g fill="#fff">${[182,210,238].map(x => star8(x,426,9)).join('')}</g>${labels}</svg>`;
}
function star8(x,y,r){ const k = r*.707; return `<path d="M${x} ${y-r}L${x+r} ${y}L${x} ${y+r}L${x-r} ${y}zM${x-k} ${y-k}h${2*k}v${2*k}h${-2*k}z"/>`; }


/* ---------- hero picture ---------- */
function scene(){
  const arch = (l,t,b=600) => { const r = 520-l; return `M${l} ${b}V${t+210}C${l} ${t+92} ${l+110} ${t+62} 260 ${t}C${r-110} ${t+62} ${r} ${t+92} ${r} ${t+210}V${b}Z`; };
  const rnd = (n => () => (n = n*16807%2147483647)/2147483647)(11);
  let stars = '', lit = '', tiles = '';
  for (let i=0;i<34;i++) stars += `<circle cx="${90+rnd()*340}" cy="${110+rnd()*170}" r="${(.7+rnd()*1.3).toFixed(1)}"/>`;
  const block = (x,y,w,h,c) => { let s = `<path d="M${x} ${y}h${w}v${h}h${-w}z" fill="${c}"/>`;
    for (let cx=x+10; cx<x+w-12; cx+=18) for (let cy=y+14; cy<y+h-18; cy+=24) lit += `<rect x="${cx}" y="${cy}" width="8" height="13" fill="${rnd()>.42?'#ffd27d':'#24407e'}"/>`;
    return s + [x+8,x+w-22].map(k => `<path d="M${k} ${y-14}h14v14h-14z" fill="${c}"/>`).join(''); };
  const houses = block(72,372,92,86,'#142a63')+block(164,388,64,70,'#1a3372')+block(388,380,80,78,'#142a63');
  const svg = $('#scene');
  svg.innerHTML = `<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#122a70"/><stop offset=".45" stop-color="#2b7f9e"/><stop offset=".72" stop-color="#f3b48a"/><stop offset=".78" stop-color="#f8cfa0"/></linearGradient><linearGradient id="wat" x2="0" y2="1"><stop stop-color="#e2a184"/><stop offset=".35" stop-color="#2c7793"/><stop offset="1" stop-color="#10276b"/></linearGradient><clipPath id="in"><path d="${arch(72,72)}"/></clipPath></defs>
  <path d="${arch(6,4)}" fill="#fff"/><path d="${arch(16,16)}" fill="var(--teal-f)"/><path id="mid" d="${arch(41,42)}" fill="none"/><g id="tiles"></g><path d="${arch(66,65)}" fill="#fff"/>
  <g clip-path="url(#in)"><path d="M60 60h400v400H60z" fill="url(#sky)"/><g fill="#fff" opacity=".85">${stars}</g>
  <path d="M352 150a34 34 0 1 0 26 56 29 29 0 1 1-26-56z" fill="#fff4d6"/>
  <path d="M60 420C120 372 170 396 220 380s110-34 160-8 60 20 90 14v80H60z" fill="#5f86a0"/>
  <g fill="#1d3a78"><path d="M398 268h7l12 190h-9l-3-46h-13l-4 46h-9zM340 262h132v12H340zM352 274h14v18h-14zM386 244h30v18h-30z"/><path d="M401 226l71 38h-9l-62-31-58 31h-9z"/></g><path d="M345 274v52" stroke="#1d3a78" stroke-width="2"/>
  ${houses}
  <g><path d="M222 384h132v78H222z" fill="#eef4f4"/><path d="M308 384h46v78h-46z" fill="#bfd5da"/><path d="M236 384c-8-46 30-58 52-88 22 30 60 42 52 88z" fill="#15a0a6"/><path d="M288 296c22 30 60 42 52 88h-30c10-38-8-62-22-88z" fill="#0c767e"/><path d="M286 270h4v28h-4z" fill="#fff4d6"/><path d="M288 252a10 10 0 1 0 8 16 8 8 0 1 1-8-16z" fill="#fff4d6"/>
  <path d="M206 300h20v162h-20z" fill="#eef4f4"/><path d="M217 300h9v162h-9z" fill="#bfd5da"/><path d="M200 330h32v8h-32zM200 296h32v7h-32z" fill="#cf3a24"/><path d="M204 296c0-16 8-20 12-34 4 14 12 18 12 34z" fill="#15a0a6"/>
  ${[240,276,312].map((x,i) => `<path d="M${x} 462v-32c0-12 9-15 13-22 4 7 13 10 13 22v32z" fill="${i===1?'#cf3a24':'#ffd27d'}"/>`).join('')}</g>${lit}
  <path d="M60 462h400v140H60z" fill="url(#wat)"/><g stroke="#ffe0ad" stroke-width="3" stroke-linecap="round" opacity=".75"><path d="M246 478h84M258 492h52M270 508h70M250 524h44M96 484h40M116 500h54M396 482h46M380 500h34"/></g>
  <path d="M60 556c90-14 300-14 400 0v50H60z" fill="#0b1b4e"/>
  ${[[196,1,'#cf3a24'],[232,.72,'#15a0a6'],[262,.6,'#f2c14b']].map(([x,k,c]) => `<g transform="translate(${x} 560) scale(${k})"><circle cy="-70" r="10" fill="#e9b48f"/><path d="M-11-72a11 11 0 0 1 22 0z" fill="#fff"/><path d="M-10-58h20l9 62h-38z" fill="${c}"/><path d="M4-58h6l9 62h-9z" fill="#0b1b4e" opacity=".25"/></g>`).join('')}
  <g class="lamp"><path d="M260 60v68" stroke="#fff4d6" stroke-width="2"/><circle class="glow" cx="260" cy="152" r="34" fill="#ffd27d" opacity=".22"/><path d="M248 128h24l8 14-6 34h-28l-6-34z" fill="#cf3a24"/><path d="M252 142h16l4 6-4 22h-16l-4-22z" fill="#ffd27d"/></g></g>`;
  const mid = $('#mid'), len = mid.getTotalLength() - 440, n = 38;
  for (let i=0;i<=n;i++){ const q = mid.getPointAtLength(len*i/n); if (q.y<598) tiles += `<g fill="#fff">${star8(q.x,q.y,15)}</g><circle cx="${q.x}" cy="${q.y}" r="6" fill="${i%2?'var(--acc-f)':'var(--brand)'}"/>`; }
  $('#tiles').innerHTML = tiles;
}


/* ---------- messages to families, in any of the languages ---------- */
const {tr, free, lines} = I18N;
const low = x => /^(Islamic|Qur'an)/.test(x) ? x : x[0].toLowerCase()+x.slice(1);
const isolate = v => `\u2068${v}\u2069`; // keeps names and English words in order inside right-to-left lines
function update(p, d, l=I18N.lang){
  const row = (k,v) => v ? `\n${tr(k,l)}: ${isolate(free(String(v),l))}` : '', top = `${tr('Assalamu alaikum.',l)}\n${isolate(first(p))}${row('Attendance', {P:'On time',L:'Late',A:'Absent'}[d.m])}`;
  return d.m==='A' ? top + row('Practise tonight', d.hw) + row('From the teacher', d.note) : top + row('Lesson', d.lesson) + row('How it went', d.rate) + row('Practise tonight', d.hw) + row('Merits', d.merit) + row('From the teacher', d.note);
}
const bubble = (txt, l=I18N.lang) => `<div class="msg" data-raw lang="${l==='fa'?'fa-AF':l}" dir="${l==='en'?'ltr':'rtl'}">${esc(txt)}</div>`;
const langs = () => `<div data-raw>${tabs('mlang', Object.entries(LANGS), U.mlang)}</div>`;

/* ---------- help for teachers: plain rules anyone can check ---------- */
const weakest = p => AREAS.reduce((m,a) => sk(p,a.k) < sk(p,m.k) ? a : m), strongest = p => AREAS.reduce((m,a) => sk(p,a.k) > sk(p,m.k) ? a : m);
const before = p => { const k = Object.keys(p.hist||{}).filter(m => m < MONTH()).sort().pop(); return k ? p.hist[k] : null; };
function flags(p){
  const a = marks(p), out = [], late = a.slice(-10).filter(x => x==='L').length, abs = a.filter(x => x==='A').length, n = first(p), was = before(p);
  if (abs>=4) out.push({w:9+abs, why:`Absent ${abs} times in the last ${a.length} classes.`, act:'Phone home and ask if everything is all right before mentioning attendance.', msg:`Assalamu alaikum. We have missed ${n} in class lately and wanted to check that all is well. Is there anything we can help with?`});
  if (late>=3) out.push({w:6+late, why:`Late ${late} times in the last 10 classes.`, act:'Speak to the parent, not the child. Agree one small change for two weeks.', msg:`Assalamu alaikum. ${n} has arrived late a few times. Is the journey after school difficult? We are happy to agree a time that works.`});
  if (was) {
    const stuck = AREAS.filter(x => sk(p,x.k)===(was[x.k]||0) && sk(p,x.k)<12), up = AREAS.find(x => sk(p,x.k)-(was[x.k]||0)>=3);
    if (stuck[0]) out.push({w:3+stuck.length, why:`No new leaf in ${stuck.map(x => low(x.name)).join(', ')} since last month.`, act:p.work?`You noted: ${p.work}. Go back one step for two lessons and halve the new portion.`:'Go back one step for two lessons and halve the new portion.', msg:`Assalamu alaikum. ${n} would benefit from a little help with ${low(stuck[0].name)}. ${stuck[0].next}`});
    if (up) out.push({w:1, good:true, why:`Three steps forward in ${low(up.name)} this month.`, act:'Tell the family. Good news builds trust for harder talks later.', msg:`Assalamu alaikum. Good news: ${n} has made excellent progress in ${low(up.name)} this month, masha'Allah.`});
  }
  const st = stale(p); if (st.length) out.push({w:4, why:`${st.length} surah${st.length>1?'s need':' needs'} water. Revision is late.`, act:`Hear one at the start of each lesson, beginning with ${su(st[0].s)[0]}.`, quran:true});
  if (!p.good && !p.work) out.push({w:2, why:'No strengths or next steps written yet.', act:'Hear one page, then write one thing done well and one thing to work on.', edit:true});
  return out;
}
const advice = p => p.advice || weakest(p).next;
const gw = p => `${p.good?`<p><b>Good at.</b> <span data-free>${esc(p.good)}</span></p>`:''}${p.work?`<p><b>Working on.</b> <span data-free>${esc(p.work)}</span></p>`:''}`;
function report(p, brief){
  return `<div class="rep"><h3>Report for ${esc(p.name)}</h3><p>${esc(cls(p.cls).name)} with ${esc(cls(p.cls).teacher)}. Attendance: ${pct(p)}. Merits: ${p.merits||0}.</p>
  ${totals(p).ayahs?`<p><b>By heart.</b> ${totals(p).n} whole surahs, ${totals(p).ayahs} ayahs</p>`:''}<dl>${AREAS.map(a => `<dt>${a.name}</dt><dd>${bar(sk(p,a.k),12)}</dd><dd>${level(sk(p,a.k))}</dd>`).join('')}</dl>${brief?'':`${gw(p)}<p><b>Advice.</b> <span data-free>${esc(advice(p))}</span></p>`}
  <p class="row noprint"><button type="button" data-act="openreport" data-v="${p.id}">See full report</button><button type="button" class="ghost" data-act="copyreport" data-v="${p.id}">Copy report</button>${canSave()?`<button type="button" class="ghost" data-act="savereport" data-v="${p.id}">Save report</button>`:''}</p></div>`;
}
const reportText = p => `${p.name}, ${nice(TODAY(),{day:'numeric',month:'long',year:'numeric'})}\n${cls(p.cls).name}, ${cls(p.cls).teacher}\nAttendance: ${pct(p)}. Merits: ${p.merits||0}\n\n${AREAS.map(a => `${a.name}: ${level(sk(p,a.k))} (${sk(p,a.k)} of 12)`).join('\n')}\n${p.good?`\nGood at: ${p.good}`:''}${p.work?`\nWorking on: ${p.work}`:''}\nAdvice: ${advice(p)}`;
const person = id => [...(me?.kids||[]), ...(C.ps||[]), ...(C.all||[])].find(p => p.id===id);

/* ---------- Qur'an tracker ----------
   pupil.quran = { now:{fresh, recent, old, date}, known:{ surah: {to, st, on, got} } }
   A portion is {s: surah number, a: first ayah, b: last ayah}. known[..].to is how many ayahs of that surah are memorised. */
const su = n => SURAH_INDEX[n-1] || ['',0];
const Q = p => ({now:{...p.quran?.now}, known:{...p.quran?.known}});
const portion = x => x ? x.a===1 && x.b===su(x.s)[1] ? `${su(x.s)[0]}, all of it` : x.a===x.b ? `${su(x.s)[0]}, ayah ${x.a}` : `${su(x.s)[0]}, ayahs ${x.a} to ${x.b}` : '';
const since = d => Math.round((new Date(TODAY())-new Date(d))/864e5);
const ago = d => { const n = since(d); return n<=0 ? 'today' : n===1 ? 'yesterday' : `${n} days ago`; };
const known = q => Object.entries(q.known).map(([n,k]) => ({s:+n, ...k})).sort((a,b) => b.s-a.s);
// Living surahs. Each surah heard well waits longer before it is due again: 1, 3, 7, 14, then 30 days. A slip sends it back to the start.
const GAP = [1,3,7,14,30], stage = k => k.lv ?? (k.st==='weak' ? 0 : 4), left = k => GAP[stage(k)]-since(k.on);
const mood = k => left(k) < -Math.max(7, GAP[stage(k)]/2) ? 'dry' : k.st==='weak' || left(k)<=0 ? 'due' : 'fresh';
const MOOD = {fresh:'Fresh', due:'Ready to revise', dry:'Needs water'};
const waiting = q => known(q).filter(k => mood(k)!=='fresh').sort((a,b) => (a.st==='weak'?0:1)-(b.st==='weak'?0:1) || left(a)-left(b));
const stale = p => waiting(Q(p)).filter(k => mood(k)==='dry');
const whole = k => ({s:k.s, a:1, b:k.to});
// Recent revision is what was learned last. Older revision is whatever has waited longest or needs work.
function plan(q){ const ks = known(q).filter(k => k.s!==q.now.fresh?.s), rec = [...ks].sort((a,b) => a.got<b.got?1:-1)[0], old = ks.filter(k => k!==rec).sort((a,b) => (a.st==='weak'?0:1)-(b.st==='weak'?0:1) || left(a)-left(b))[0]; return {recent:rec?whole(rec):null, old:old?whole(old):null}; }
// After a portion is passed, move on by the same length. From Juz Amma, children work backwards from An-Nas.
function following(x){ const len = Math.max(1, x.b-x.a+1), n = su(x.s)[1]; if (x.b<n) return {s:x.s, a:x.b+1, b:Math.min(n, x.b+len)}; const s = x.s>=78 ? x.s-1 : x.s+1; return s<1||s>114 ? null : {s, a:1, b:Math.min(su(s)[1], Math.max(len,3))}; }
const NOW = [['fresh','New lesson'],['recent','Recent revision'],['old','Older revision']];
const tonight = p => { const n = Q(p).now; return NOW.filter(([k]) => n[k]).map(([k,t]) => ({k, t, x:n[k]})); };
const totals = p => { const ks = known(Q(p)); return {n:ks.filter(k => k.to===su(k.s)[1]).length, ayahs:ks.reduce((a,k) => a+k.to,0)}; };
function plant(m, lv){
  const pot = '<path d="M14 42h20l-3 13H17z" fill="var(--brand)"/><path d="M12 39h24v5H12z" fill="var(--teal-f)"/>', lf = (x,y,a) => `<path d="M0 0C3-6 10-7 14 0 10 6 3 6 0 0Z" transform="translate(${x} ${y}) rotate(${a})"/>`, n = 2+lv;
  const all = m==='fresh' ? [[24,32,-28],[24,29,208],[24,23,-34],[24,20,214],[24,14,-44],[24,12,224]] : m==='due' ? [[24,30,18],[24,28,162],[24,22,24],[24,20,156],[24,15,32],[24,14,148]] : [[27,24,74],[31,16,80],[22,34,124]];
  return `<svg viewBox="0 0 48 56" aria-hidden="true" class="${m}"><path d="${m==='dry'?'M24 40C23 26 26 16 35 17':'M24 40V10'}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/><g fill="currentColor">${all.slice(0,n).map(x => lf(...x)).join('')}</g>${m==='fresh'&&lv===4?'<circle cx="24" cy="8" r="5" fill="var(--acc-f)"/><circle cx="24" cy="8" r="2" fill="#fff"/>':''}${pot}</svg>`;
}
function garden(p, edit){
  const ks = known(Q(p)), n = m => ks.filter(k => mood(k)===m).length, k = ks.find(x => x.s===+U.plant); if (!ks.length) return '';
  return `<p class="small">Each surah is a plant. Reciting it from memory keeps it green.</p><ul class="key">${Object.entries(MOOD).map(([m,t]) => `<li>${plant(m,3)}<span><b>${n(m)}</b> <span>${t}</span></span></li>`).join('')}</ul>
  ${k?`<div class="picked" role="status"><p><b data-su>${su(k.s)[0]}</b><br><span>${k.to===su(k.s)[1]?'all of it':`${k.to} of ${su(k.s)[1]} ayahs`}</span><br><span class="small">Heard ${ago(k.on)}</span><br><span class="small">${left(k)>0?`Hear it again on ${nice(iso(new Date(Date.now()+left(k)*864e5)),{day:'numeric',month:'long'})}`:'Hear it again now'}</span></p><div class="row">${edit?heardBtns(k):listen(whole(k))}</div></div>`:''}
  <div class="garden">${(U.allplants||ks.length<13?ks:waiting(Q(p)).slice(0,12)).map(x => `<button type="button" data-act="plant" data-v="${x.s}" aria-pressed="${k===x}">${plant(mood(x),stage(x))}<span data-su>${su(x.s)[0]}</span><span class="vh">${MOOD[mood(x)]}</span></button>`).join('')||'<p class="ok">✓ Everything is fresh, masha\'Allah.</p>'}</div>${ks.length>12?`<p><button type="button" class="ghost" data-act="allplants">${U.allplants?'Show only what needs revision':'Show every surah'}</button></p>`:''}`;
}
const heardBtns = k => `<button class="pick" data-act="heard" data-v="known" data-m="${k.s}">Heard well</button><button class="pick" data-act="weak" data-v="${k.s}">Slipped</button>`;
const surahOpts = [['','None'], ...SURAH_INDEX.map((x,i) => [i+1, `${i+1}. ${x[0]}`])];
const quranTab = p => { const q = Q(p), n = q.now, t = totals(p);
  return `<div class="cols"><div><div class="panel"><h2>Tonight for ${esc(first(p))}</h2>${tonight(p).map(({k,t,x}) => `<div class="do"><b>${t}</b><p>${portion(x)}</p><p class="row"><button data-act="heard" data-v="${k}">Heard well</button><button class="ghost" data-act="again" data-v="${k}">Needs another day</button></p></div>`).join('')||'<p>Nothing set yet. Choose a new lesson below.</p>'}</div>
  <div class="sheet"><details ${tonight(p).length && !Object.keys(draft).some(k => k.startsWith('k-'))?'':'open'}><summary>Set the portions</summary><form novalidate data-form="quran">${NOW.map(([k,t]) => `<fieldset><legend>${t}</legend>${select(`k-${k}-s`,'Surah',surahOpts,{def:n[k]?.s||''})}<div class="two">${field(`k-${k}-a`,'From ayah',{type:'number',def:n[k]?.a||1,attr:'min="1" inputmode="numeric"'})}${field(`k-${k}-b`,'To ayah',{type:'number',def:n[k]?.b||'',attr:'min="1" inputmode="numeric"'})}</div></fieldset>`).join('')}<p class="err" id="k-err2" role="alert"></p><p class="row"><button>Save for the family</button><button type="button" class="ghost" data-act="planq">Suggest revision</button></p></form></details></div></div>
  <div>${waiting(q).length?`<div class="panel"><h2>Five minutes of revision</h2><ul class="roll surahs">${waiting(q).slice(0,5).map(k => `<li><div><b data-su>${su(k.s)[0]}</b><br><span class="small">Heard ${ago(k.on)}</span></div><div class="row">${heardBtns(k)}</div></li>`).join('')}</ul></div>`:''}
  <div class="sheet"><h2>${esc(first(p))}'s surah garden</h2><p>${t.n} whole surahs, ${t.ayahs} ayahs by heart</p>${garden(p,true)||'<p>Nothing recorded yet.</p>'}</div>
  <div class="sheet"><details ${known(q).length?'':'open'}><summary>Add what they already know</summary><form novalidate data-form="knows">${select('kn-s','Surah',surahOpts)}${field('kn-b','Up to ayah',{type:'number',hint:'leave empty for the whole surah',attr:'min="1" inputmode="numeric"'})}${tick('kn-all','Add every surah from this one to An-Nas')}<button>Add</button></form></details></div></div></div>`; };

/* ---------- parents' evening ---------- */
const E = () => C.eve;
const slotTime = n => { const [h,m] = E().start.split(':').map(Number), t = h*60+m+n*E().mins; return `${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}`; };
const code = s => cls(s.cls).code + (s.n+1);
const loadEve = async () => { const d = await db.doc('settings/evening').get(); C.eve = d.exists ? d.data() : null; C.slots = C.eve ? await list(db.collection('slots').where('ev','==',C.eve.date)) : []; };
const ordered = c => C.slots.filter(s => s.cls===c).sort((a,b) => a.n-b.n);
function writeBooking(p, n, note){
  const b = db.batch(), ev = E().date;
  b.set(db.doc(`bookings/${ev}_${p.id}`), {ev, cls:p.cls, n, pid:p.id, child:p.name, note:note.slice(0,500)});
  b.set(db.doc(`slots/${ev}_${p.cls}_${n}`), {ev, cls:p.cls, n, pid:p.id, st:'booked'});
  return b.commit();
}
function dropBooking(s){ const b = db.batch(); b.delete(db.doc(`bookings/${s.ev}_${s.pid}`)); b.delete(db.doc(`slots/${s.ev}_${s.cls}_${s.n}`)); return b.commit(); }
const slotPick = (p, act) => `<div class="slots">${Array.from({length:E().count}, (_,n) => `<button type="button" class="pick" data-act="${act}" data-v="${n}" data-m="${p.id}" ${C.slots.some(s => s.cls===p.cls && s.n===n)?'disabled':''}>${slotTime(n)}</button>`).join('')}</div>`;
function desk(ids){
  if (!E()) return '<p>No parents\' evening is set. The head teacher can set one under Settings.</p>';
  const who = s => C.bookings.find(b => b.pid===s.pid);
  return `<p class="row"><b>${nice(E().date)}, from ${E().start}</b><a class="btn ghost" href="#screen">Open the waiting room screen</a></p>` + ids.map(id => { const c = cls(id), ss = ordered(id), now = ss.find(s => s.st==='seeing'), nx = ss.find(s => s.st==='here'), rest = ss.filter(s => s.st==='here'||s.st==='booked');
    return `<div class="sheet"><div class="top"><div><h3>${esc(c.room)}, ${esc(c.teacher)}</h3><p>${now?`Now seeing ${code(now)}, ${esc(who(now)?.child)}`:'Room is free'}</p></div><button data-act="callnext" data-v="${id}" ${nx||now?'':'disabled'}>${nx?`Call ${code(nx)}`:now?'Finish this meeting':'Nobody waiting'}</button></div><ul class="roll">${rest.map(s => `<li><span><b>${code(s)}</b> ${slotTime(s.n)}, ${esc(who(s)?.child)}${who(s)?.note?`<br><span class="small">Wants to discuss: <span data-free>${esc(who(s).note)}</span></span>`:''}</span>${s.st==='here'?'<span class="ok">Here, waiting</span>':`<button class="ghost" data-act="arrived" data-v="${s.id}">Check in</button>`}</li>`).join('')||`<li>${ss.length?'Nobody left to see.':'No bookings yet.'}</li>`}</ul></div>`; }).join('');
}

/* ---------- public pages ---------- */
const V = {}, L = {};
const base = async () => { if (!C.based) { const [c,s] = await Promise.all([list(db.collection('classes')), db.doc('settings/site').get()]); C.classes = c.sort((a,b) => (a.order||0)-(b.order||0)); C.site = s.exists ? s.data() : {}; C.based = true; } };
const demoTree = {name:'A child', skills:{read:9,taj:7,hifz:6,stud:8,salah:11,adab:7}};
V.home = () => {
  const pr = C.site.prayers, show = pr && SITE.name===NAME0 && Object.values(pr).some(Boolean);
  $('#prayersec').hidden = !show;
  if (show) { $('#prayers').innerHTML = Object.entries(pr).map(([n,h]) => `<li><span>${esc(n)}</span><b>${esc(h)}</b></li>`).join(''); $('#prayernote').innerHTML = `Jamaat times, last updated ${nice(C.site.updated)}. Full timetable at <a href="https://umarmasjid.co.uk/">umarmasjid.co.uk</a>.`; }
  $('#doors').innerHTML = `
  <article><div class="pic">${tree(demoTree,demoTree.skills,'',false)}</div><div class="txt"><h3>Parents see their child grow</h3><p>After each class: attendance, the lesson, what to practise, what your child is good at and what needs work. Every skill learned adds a leaf.</p><a class="btn" ${DEMO?'href="#family" data-act="visit" data-v="parent@demo"':`href="${me?'#family':'#login'}"`}>${DEMO?'See the parent page':'Parent sign in'}</a></div></article>
  <article><div class="pic"><div class="mini"><div><b>Register</b><span>On time, late or absent</span></div><div><b>Lesson</b><span>What was read, how it went</span></div><div><b>Next step</b><span>Who needs help, and how</span></div></div></div><div class="txt"><h3>Teachers finish in two minutes</h3><p>Tap the register, note the lesson and share it with every family at once. The site points out who needs help and suggests what to try.</p><a class="btn" ${DEMO?'href="#class" data-act="visit" data-v="juz@demo"':`href="${me?'#class':'#login'}"`}>${DEMO?'See the teacher page':'Teacher sign in'}</a></div></article>
  <article><div class="pic"><div class="mini"><div><b>Room 1</b><span>Now seeing Q2</span></div><div><b>Room 2</b><span>Now seeing R2</span></div><div><b>Room 3</b><span>Free</span></div></div></div><div class="txt"><h3>Parents' evening without the wait</h3><p>Pick a time from your phone and come at that time. A screen shows whose turn it is.</p><a class="btn" href="#family">Book a time</a></div></article>`;
  $('#steps').innerHTML = [['ا','First letters','Sounds and shapes with the Qaida'],['بَ','Joining sounds','Reading words with harakat'],['قُلْ',"Reading the Qur'an",'From the mushaf, with a teacher'],['عَمَّ','Juz Amma','Short surahs by heart'],['حِفْظ','Hifz and tajweed','Daily new, recent and long revision'],['نُور','Graduation','Seniors who teach and serve others']].map(([a,b,c]) => `<li><span lang="ar">${a}</span><b>${b}</b><span>${c}</span></li>`).join('');
  $('#classes').hidden = !C.classes.length;
  $('#classrows').innerHTML = C.classes.map(c => `<tr>${[['Class',`<b>${esc(c.name)}</b>`],['Ages',esc(c.ages)],['Learn',esc(c.learn)],['Teacher',esc([c.teacher,c.room].filter(Boolean).join(', '))],['Time',esc(c.time)]].map(([l,x]) => `<td data-l="${l}"><span>${x}</span></td>`).join('')}</tr>`).join('');
  $('#herologin').textContent = me ? 'Open my page' : 'Sign in'; $('#herologin').href = me ? '#'+homeOf() : '#login';
};
V.learn = () => {
  const u = U; let h = '';
  if (u.learn==='letters') { const [l,n] = LETTERS[u.letter]; h = `<div class="cols"><div class="lcard field"><div class="big" lang="ar">${l}</div><h2 data-raw>${n}</h2></div><div><div class="letters" aria-label="Arabic letters">${LETTERS.map(([l,n],i) => `<button class="pick" lang="ar" data-act="letter" data-v="${i}" aria-pressed="${i===u.letter}" aria-label="${n}">${l}</button>`).join('')}</div><p class="row" style="margin-top:18px"><button data-act="learn" data-v="quiz">Test me on the letters</button></p></div></div>`; }
  if (u.learn==='quiz') { const q = u.quiz || (u.quiz = newQuiz()), l = LETTERS[q.a]; h = `<div class="cols"><div class="lcard field"><div class="big" lang="ar">${l[0]}</div><p>Score ${u.score[0]} of ${u.score[1]}</p></div><div><h2>Which letter is this?</h2><div class="opts">${q.o.map(i => `<button class="pick ${q.p!=null?(i===q.a?'right':i===q.p?'wrong':''):''}" data-act="answer" data-v="${i}" ${q.p!=null?'disabled':''}>${LETTERS[i][1]}</button>`).join('')}</div>${q.p!=null?`<p role="status"><b>${q.p===q.a?"Masha'Allah, that's right.":`Not yet. This one is ${l[1]}.`}</b></p><button data-act="nextq">Next letter</button>`:''}</div></div>`; }
  if (u.learn==='surahs') { const s = SURAHS[u.surah]; h = `<div data-su>${tabs('surah', SURAHS.map((s,i) => [String(i),s.name]), String(u.surah))}</div><div class="sheet"><div class="top"><h2 data-su>${s.name} <span lang="ar">${s.ar}</span></h2><button class="ghost" data-act="hide" aria-pressed="${!!u.hide}">${u.hide?'Show the ayahs':'Hide and recite'}</button></div>${s.v.map((v,i) => `<div class="ayah">${u.hide&&!u.hide.includes(i)?`<button class="pick" data-act="reveal" data-v="${i}">Show ayah ${i+1}</button>`:`<p lang="ar">${v[0]}</p>`}<p class="mean">${esc(v[1])}</p></div>`).join('')}<p class="small" style="margin-top:14px">Meanings from Saheeh International.</p></div>`; }
  if (u.learn==='duas') h = `<div class="cols">${[0,1].map(c => `<div>${DUAS.filter((_,i) => i%2===c).map(d => `<div class="ayah"><h3>${d[0]}</h3><p lang="ar">${d[1]}</p><p><i data-raw dir="ltr">${d[2]}</i><br><span class="mean">${d[3]}</span> <span class="small">${d[4]}</span></p></div>`).join('')}</div>`).join('')}</div>`;
  $('#v-learn').innerHTML = tabs('learn', [['letters','Letters'],['quiz','Letter quiz'],['surahs','Short surahs'],['duas','Daily duas']], u.learn) + h;
};
function newQuiz(){ const a = Math.floor(Math.random()*28), o = new Set([a]); while (o.size<4) o.add(Math.floor(Math.random()*28)); return {a, o:[...o].sort(() => Math.random()-.5), p:null}; }


V.privacy = () => { $('#v-privacy').innerHTML = `<p>This page is a starting point for the masjid committee to review and approve.</p><h3>What we keep</h3><p>Your child's name, date of birth, class, attendance and progress, your contact details, an emergency contact, and any health or support needs you tell us about.</p><h3>Why</h3><p>To teach your child, keep them safe and keep you informed. We do not sell or share it, and there are no adverts or trackers on this site.</p><h3>Who can see it</h3><p>You, your child's teacher and the head teacher. Other parents and other teachers cannot open it.</p><p>If your child joins a project, the teacher who runs it also sees your child's name, health needs and emergency contact.</p><h3>Where it is kept</h3><p>Records are kept with Google Firebase in its London region. Google handles email and password sign-in from the United States.</p><h3>Your choices</h3><p>You can see your child's record at any time by signing in. Ask the madrasa to correct it, give you a copy or delete it, and they must reply within one month. If you are unhappy with the answer you can contact the Information Commissioner's Office at ico.org.uk.</p>`; };

/* ---------- signing in ---------- */
const homeOf = () => !me ? 'login' : me.head ? 'office' : me.staff ? 'class' : 'family';
V.login = () => {
  const el = $('#v-login'), u = auth.currentUser;
  if (DEMO) { el.innerHTML = `<h1>Sign in</h1><p class="lead">This is the demo, so choose who you want to be. On the real site everyone has their own email and password.</p><div class="opts long">${[['parent@demo','Parent','Sees Yusuf and Maryam only'],['juz@demo','Teacher','Sees the Juz Amma class only'],['head@demo','Head teacher','Sees every class and the office']].map(([e,n,w]) => `<button class="pick" data-act="as" data-v="${e}" data-m="${n}"><span><b>${n}</b><br>${w}</span></button>`).join('')}</div>`; return; }
  if (u && !u.emailVerified) { el.innerHTML = `<h1>Check your email</h1><p class="lead">We sent a link to this address: <b data-raw>${esc(u.email)}</b><br>Open it, then come back here. Look in junk mail if you can't see it.</p><p class="row"><button data-act="verified">I've opened the link</button><button class="ghost" data-act="resend">Send it again</button><button class="ghost" data-act="out">Use another email</button></p>`; return; }
  const m = U.login;
  el.innerHTML = {in:`<h1>Sign in</h1><form novalidate data-form="signin">${field('g-email','Email',{type:'email',attr:'autocomplete="username"'})}${field('g-pass','Password',{type:'password',attr:'autocomplete="current-password"'})}${tick('g-keep','Keep me signed in on this phone. Leave this off on a shared computer.')}<p class="err" id="g-err" role="alert"></p><p class="row"><button>Sign in</button><button type="button" class="ghost" data-act="login" data-v="new">Create an account</button></p></form><p><button class="name" data-act="login" data-v="forgot">I forgot my password</button></p>`,
  new:`<h1>Create your account</h1><p class="lead">Use the email address the madrasa has for you, so your child appears straight away.</p><form novalidate data-form="signup">${field('g-name','Your name',{attr:'autocomplete="name" maxlength="80"'})}${field('g-email','Email',{type:'email',attr:'autocomplete="username"'})}${field('g-pass','Password',{type:'password',hint:'at least 10 characters. Three words together work well',attr:'autocomplete="new-password"'})}<p class="err" id="g-err" role="alert"></p><p class="row"><button>Create account</button><button type="button" class="ghost" data-act="login" data-v="in">I already have one</button></p></form>`,
  forgot:`<h1>Reset your password</h1><form novalidate data-form="forgot">${field('g-email','Email',{type:'email',attr:'autocomplete="username"'})}<p class="err" id="g-err" role="alert"></p><p class="row"><button>Send me a link</button><button type="button" class="ghost" data-act="login" data-v="in">Back</button></p></form>`}[m];
};
async function whoami(u){
  if (!u || !u.emailVerified) { me = null; return; }
  const email = mail(u.email), staff = await db.doc('staff/'+email).get().then(d => d.exists ? d.data() : null);
  // Only the head teacher may read fees. The server decides, the page just asks.
  const head = DEMO ? staff?.role==='head' : await db.doc('fees/none').get().then(() => true, e => { if (e.code==='permission-denied') return false; throw e; });
  me = {uid:u.uid, email, name:u.displayName||email, head, staff: staff||(head?{classes:[]}:null), kids:[]};
  me.kids = await list(db.collection('pupils').where('guardians','array-contains',email));
}

/* ---------- family ---------- */
L.family = async () => {
  me.kids = await list(db.collection('pupils').where('guardians','array-contains',me.email));
  C.myapps = await list(db.collection('applications').where('uid','==',me.uid));
  C.notices = (await list(db.collection('notices'))).sort((a,b) => b.at-a.at).slice(0,3);
  await loadEve(); await loadKid();
};
async function loadKid(){
  const p = kid(); if (!p) return;
  const day = d => db.doc(`pupils/${p.id}/days/${d}`).get().then(x => x.exists ? {date:d, ...x.data()} : null, () => null); // not shared yet reads as refused
  const [days, home, abs, bk] = await Promise.all([Promise.all(dates(p).slice(-5).map(day)), list(db.collection(`pupils/${p.id}/home`).where('date','>=',iso(new Date(Date.now()-6*864e5)))), Promise.all([TODAY(),TOMORROW()].map(d => db.doc(`absences/${d}_${p.id}`).get())), E() ? db.doc(`bookings/${E().date}_${p.id}`).get() : null]);
  C.kid = {days:days.filter(d => d?.sent).reverse(), home, abs:Object.fromEntries(abs.filter(a => a.exists).map(a => [a.data().date, a.data()])), bk:bk?.exists ? bk.data() : null, idea:null, help:{}};
  await loadProjects(p);
}
const kid = () => me.kids.find(k => k.id===U.kid) || me.kids[0];
const appForm = () => `<form novalidate data-form="apply">${field('r-child',"Child's full name",{attr:'maxlength="100" autocomplete="off"'})}<div class="two">${field('r-dob','Date of birth',{type:'date'})}${select('r-group','Class group',[['girls','Girls'],['boys','Boys']])}</div>${select('r-level','Where are they with reading?',LEVELS.map(x => [x,x]))}<div class="two">${field('r-parent','Your name',{def:me.name.includes('@')?'':me.name,attr:'maxlength="100"'})}${field('r-phone','Mobile',{type:'tel',attr:'maxlength="30"'})}</div>${field('r-em','Emergency contact, name and number',{hint:'someone else we can call',attr:'maxlength="180"'})}${area('r-need','Allergies, medicines or support needs',{hint:'leave empty if none'})}${tick('r-walk','My child may walk home alone')}${tick('r-photo','Photos of my child may be used in madrasa news')}${tick('r-ok','I agree that the madrasa may keep these details to look after my child. <a href="#privacy">Read the privacy page</a>')}<p class="err" id="r-err" role="alert"></p><button>Send registration</button></form>`;
V.family = () => {
  const p = kid(), el = $('#v-family'), apps = C.myapps.length ? `<div class="panel"><h2>Registrations</h2>${C.myapps.map(a => `<p><b>${esc(a.name)}</b><br>${a.st==='waiting'?'On the waiting list. We will be in touch.':'Received. The head teacher will reply soon, insha\'Allah.'} ${confirmBtn('withdraw',a.id,'Withdraw')}</p>`).join('')}</div>` : '';
  if (!p || U.adding) { el.innerHTML = `<div class="narrowin"><h1>Register a child</h1>${p?'<p><button class="ghost" data-act="adding">Back to my children</button></p>':`<p class="lead">If your child already attends, give the madrasa this email address and they will appear here: <b data-raw>${esc(me.email)}</b><br>If they are new, fill this in.</p>`}${apps}${appForm()}</div>`; return; }
  const k = C.kid, c = cls(p.cls), a = AREAS.find(x => x.k===U.area), hs = Object.keys(p.hist||{}).sort().slice(-4), mi = U.month<0||U.month>=hs.length ? hs.length-1 : U.month, vals = hs[mi] ? p.hist[hs[mi]] : p.skills||{}, v = vals[a.k]||0;
  const doneToday = k.home.find(h => h.date===TODAY())?.done || [], ton = tonight(p), week = Array.from({length:7}, (_,i) => iso(new Date(Date.now()-(6-i)*864e5))), jobs = ton.length ? [...ton.map(({t,x}) => `${t}: ${portion(x)}`), 'Say the dua before sleeping together.'] : [k.days[0]?.hw || 'Read today\'s page aloud once.', a.next, 'Say the dua before sleeping together.'];
  const mine = k.bk && C.slots.find(s => s.pid===p.id), n = mine ? ordered(p.cls).filter(s => s.n<mine.n && s.st!=='done').length : 0;
  const meet = !!(E()?.open || mine), ft = U.ft==='evening' && !meet ? 'tonight' : U.ft, did = d => k.home.some(h => h.date===d && h.done.length);
  el.innerHTML = `<div class="top"><div><h1>${esc(first(p))}</h1><p>${esc(c.name)} with ${esc(c.teacher)}</p></div><div class="row">${tabs('kid', me.kids.map(x => [x.id, esc(first(x))]), p.id)}<button class="ghost" data-act="adding">Add a child</button></div></div>${apps}
  <div class="ft">${tabs('ft', [['tonight','Tonight'],['progress','Progress'],['projects','Projects'],['details','Details']], ft==='evening'?'tonight':ft)}</div>` + {
  tonight: () => `<div class="cols"><div>
    <div class="panel"><h2>Practise tonight</h2>${jobs.map((j,i) => `<div class="job"><label class="tick" for="pr${i}"><input type="checkbox" id="pr${i}" data-act="prac" data-v="${i}" ${doneToday.includes(i)?'checked':''}><span>${esc(j)}</span></label>${ton[i]?listen(ton[i].x):''}</div>`).join('')}${jobs.every((_,i) => doneToday.includes(i))?'<p class="ok" role="status">Masha\'Allah, all done for tonight.</p>':''}<div class="week"><div class="dots" aria-hidden="true">${week.map(d => `<i class="${did(d)?'P':'no'}">${did(d)?'✓':''}</i>`).join('')}</div><b>${k.home.filter(h => h.done.length).length} of the last 7 days practised</b></div></div>
    ${meet?`<div class="sheet now"><h2>Parents' evening</h2>${mine?`<p><b>${nice(E().date)}, ${slotTime(mine.n)}</b><br><span>Your number: ${code(mine)}</span></p><button class="ghost" data-act="ft" data-v="evening">See my booking</button>`:`<p>${nice(E().date)}</p><button data-act="ft" data-v="evening">Book a time</button>`}</div>`:''}
    <div class="sheet now"><h2>Not coming to class?</h2><p>One tap tells the teacher.</p>${tabs('absday', [[TODAY(),'Today'],[TOMORROW(),'Tomorrow']], U.absday||TODAY())}${k.abs[U.absday||TODAY()]?`<p class="ok">✓ Sent: ${esc(k.abs[U.absday||TODAY()].why)}</p>${k.abs[U.absday||TODAY()].note?`<p data-free>${esc(k.abs[U.absday||TODAY()].note)}</p>`:''}<form novalidate data-form="absnote">${field('ab-note','Add a note',{hint:'optional',attr:'maxlength="250"'})}<p class="row"><button>Save note</button><button type="button" class="ghost" data-act="unabsent">Undo</button></p></form>`:`<div class="opts">${WHY.map(w => `<button class="pick" data-act="absent" data-v="${w}">${w}</button>`).join('')}</div>`}</div>
  </div><div>
    <div class="panel now"><h2>Messages</h2>${C.notices.map(x => x[I18N.lang] ? bubble(x[I18N.lang]) : bubble(x.en,'en')).join('')}${k.days.slice(0,U.more?5:1).map(d => `<p class="small" style="margin-bottom:4px">${nice(d.date)}</p>${bubble(update(p,d))}`).join('')||'<p>The teacher\'s first message will appear here after class.</p>'}${k.days.length>1?`<button class="ghost" data-act="more">${U.more?'Show the latest only':'Show earlier messages'}</button>`:''}</div>
    <p><a class="btn ghost" href="#learn">Letters, surahs and duas</a></p>
  </div></div>`,
  progress: () => `<div class="cols"><div>
    <div class="sheet"><div class="top"><h2>${esc(first(p))}'s tree</h2>${hs.length>1?tabs('month', hs.map((m,i) => [i,nice(m+'-01',{month:'short'})]), mi):''}</div>${tree(p,vals,a.k)}<p><b>${a.name}: ${v} of 12 leaves, ${level(v).toLowerCase()}.</b> ${a.next}</p><p class="small">Each leaf is a skill the teacher has heard and signed off. Tap a branch to read about it.</p></div>
    <div class="sheet"><h2>Attendance: ${pct(p)}</h2>${dots(p)}<p class="small">Up to the last 20 classes. L is late, A is absent.</p></div>
  </div><div>
    ${p.good||p.work?`<div class="panel"><h2>What ${esc(c.teacher)} sees</h2>${gw(p)}<p><b>Advice.</b> <span data-free>${esc(advice(p))}</span></p></div>`:''}
    ${totals(p).ayahs?`<div class="sheet"><h2>${esc(first(p))}'s surah garden</h2><p>${totals(p).n} whole surahs, ${totals(p).ayahs} ayahs by heart</p>${garden(p,false)}${certs(p)}</div>`:''}
    <div class="sheet"><h2>Report</h2><p>Everything on one page, to keep or to print.</p><button class="ghost" data-act="openreport" data-v="${p.id}">See full report</button></div>
  </div></div>`,
  evening: () => `<p><button class="ghost" data-act="ft" data-v="tonight">Back</button></p><div class="sheet narrowin"><h2>Parents' evening</h2>${mine?`<div class="ticket field"><div class="no">${code(mine)}</div><div><h3>${nice(E().date)}, ${slotTime(mine.n)}</h3><p>${esc(c.teacher)}, ${esc(c.room)}</p><p>${{done:'This meeting has finished.',seeing:'It is your turn. Please go in.',here:n?`You are checked in. ${n} ahead of you.`:'You are next.'}[mine.st]||'Check in at the desk when you arrive.'}</p></div></div><p class="row"><button data-act="copyticket">Copy details</button>${canSave()?'<button class="ghost" data-act="ics">Add to calendar</button>':''}${mine.st==='booked'?confirmBtn('cancel',mine.id,'Cancel this time'):''}</p>`:`<p>${nice(E().date)} with ${esc(c.teacher)}. Each meeting is ${E().mins} minutes. Tap a time to book it.</p>${field('b-note','Anything you want to talk about?',{hint:'optional, write it first',attr:'maxlength="400"'})}${slotPick(p,'book')}`}</div>`,
  projects: () => kidProjects(p),
  details: () => `<div class="cols"><form class="sheet" novalidate data-form="contact"><h2>Contact and health details</h2>${contactFields(p)}<button>Save details</button></form><div>${installCard()}</div></div>`}[ft]();
};
// Quran.com reads the ayahs aloud. It is free and needs no account.
const listen = x => `<a class="btn ghost" href="https://quran.com/${x.s}/${x.a===x.b?x.a:`${x.a}-${x.b}`}" target="_blank" rel="noopener">Listen</a>`;
const learned = p => known(Q(p)).filter(k => k.to===su(k.s)[1] && k.got>'2000-01-01').sort((a,b) => a.got<b.got?1:-1);
const certs = p => learned(p).length ? `<h3>Certificates</h3><ul class="roll">${learned(p).slice(0,3).map(k => `<li><span><b data-su>${su(k.s)[0]}</b><br><span class="small">${nice(k.got,{day:'numeric',month:'long',year:'numeric'})}</span></span><button class="ghost" data-act="cert" data-v="${p.id}" data-m="${k.s}">See certificate</button></li>`).join('')}</ul>` : '';
// Certificates and reports open as one page that prints on its own. Printing is blocked when the site is shown inside another page.
function sheet(html, label){ const d = $('#dlg'); d.setAttribute('aria-label', label); d.innerHTML = `<div class="paper">${html}</div><p class="row noprint">${self===top?'<button data-act="print">Print</button>':''}<button class="ghost" data-act="close">Close</button></p>`; if (!d.open) d.showModal(); d.scrollTop = 0; }
function certificate(p, n){ const k = Q(p).known[n], c = cls(p.cls); sheet(`<div class="cert"><p class="ar" lang="ar" dir="rtl">رَبِّ زِدْنِي عِلْمًا</p><h2>Certificate</h2><p>Masha'Allah. This is to celebrate that</p><p class="who">${esc(p.name)}</p><p>has learned this surah by heart</p><p class="sura"><b data-su>${su(n)[0]}</b> <span lang="ar">${SURAH_INDEX[n-1][2]}</span></p><p>${esc(c.teacher)}<br>${nice(k.got,{day:'numeric',month:'long',year:'numeric'})}<br><b>${esc(SITE.name)}</b></p></div>`, 'Certificate'); }
const contactFields = p => `${field('c-phone','Mobile',{type:'tel',def:p.phone,attr:'maxlength="30"'})}${field('c-em','Emergency contact',{def:p.emergency,attr:'maxlength="180"'})}${area('c-need','Allergies, medicines or support needs',{def:p.need})}${tick('c-walk','May walk home alone',p.walk)}${tick('c-photo','Photos may be used in madrasa news',p.photo)}`;
const contactData = p => ({phone:val('c-phone',p.phone).trim(), emergency:val('c-em',p.emergency).trim(), need:val('c-need',p.need).trim(), walk:!!val('c-walk',p.walk), photo:!!val('c-photo',p.photo)});

/* ---------- projects that pupils lead ----------
   ideas/{pupil}: what a child would like to do. Only the family and their staff see it.
   projects/{id}: what an adult approved. Families of the madrasa see it, and it never holds a child's name.
   helpers/{project_pupil}: who is coming, with what the adult in charge must know. Other families never see it. */
const STARTERS = [
  ['Food bank collection','Families who need food this winter',['Ask the food bank what it needs','Make a poster','Collect at the masjid door','Count and deliver the food'],12],
  ['Cards for a care home','Older people who get few visitors',['Phone the care home','Write kind words','Draw the cards','Deliver them together'],8],
  ['Litter pick','Everyone who walks on our street',['Choose the street','Borrow gloves and bags','Pick for one hour','Weigh what we found'],15],
  ['Tea with older neighbours','Neighbours who feel lonely',['Invite the neighbours','Bake at home','Serve tea and listen','Write down one story each'],10]];
const linesOf = t => String(t).split('\n').map(x => x.trim().slice(0,120)).filter(Boolean).slice(0,6);
const count = v => Math.max(2, Math.min(60, Math.round(+v)||10));
const ordP = ps => [...ps].sort((a,b) => (a.date||'')<(b.date||'') ? -1 : 1);
const helperOf = (p, id, pcls, lead) => ({proj:id, pid:p.id, child:p.name, pcls, lead, need:p.need||'', contact:[p.phone, p.emergency].filter(Boolean).join('. ').slice(0,300)});
const planOf = x => `<p><b>When</b> <span>${nice(x.date)}${x.time?`, ${esc(x.time)}`:''}</span><br><b>Where</b> <span data-free>${esc(x.place)}</span><br><b>Adult in charge</b> <span data-free>${esc(x.adult)}</span></p>`;
const stepsOf = (x, act='') => `<ul class="steplist">${x.steps.map((t,i) => { const on = (x.done||[]).includes(i); return `<li>${act?`<label class="tick" for="st-${x.id}-${i}"><input type="checkbox" id="st-${x.id}-${i}" data-act="${act}" data-v="${x.id}" data-m="${i}" ${on?'checked':''}><span data-free>${esc(t)}</span></label>`:`<span class="${on?'ok':''}">${on?'✓':'○'}</span> <span data-free>${esc(t)}</span>`}</li>`; }).join('')}</ul>`;
const ideaFields = d => `${field('i-title','What is the idea?',{def:d.title,attr:'maxlength="80"'})}${field('i-why','Who will it help?',{def:d.why,attr:'maxlength="200"'})}${area('i-steps','What are the steps?',{hint:'one on each line, six at most',def:(d.steps||[]).join('\n'),rows:4,max:700})}${field('i-need','How many helpers?',{type:'number',def:d.need||10,attr:'min="2" max="60" inputmode="numeric"'})}`;
// An unchanged starter is saved in English, so every reader sees it in their own language.
const plain = t => STARTERS.flat(2).find(x => typeof x==='string' && tr(x)===t) || t;
const ideaData = d => ({title:plain(val('i-title',d.title||'').trim().slice(0,80)), why:plain(val('i-why',d.why||'').trim().slice(0,200)), steps:linesOf(val('i-steps',(d.steps||[]).join('\n'))).map(plain), need:count(val('i-need',d.need||10))});
const starters = () => `<p class="small">Need a start? Tap one and change it.</p><div class="chips">${STARTERS.map((x,i) => `<button type="button" class="pick" data-act="starter" data-v="${i}">${x[0]}</button>`).join('')}</div>`;
async function loadProjects(p){
  C.projects = ordP(await list(db.collection('projects'))).filter(x => x.all || x.cls===p.cls);
  const [idea, ...hs] = await Promise.all([db.doc('ideas/'+p.id).get(), ...C.projects.map(x => db.doc(`helpers/${x.id}_${p.id}`).get())]);
  C.kid.idea = idea.exists ? idea.data() : null; C.kid.help = Object.fromEntries(hs.filter(h => h.exists).map(h => [h.data().proj, h.data()]));
}
function kidProjects(p){
  const k = C.kid, n = esc(first(p)), i = k.idea, open = C.projects.filter(x => x.st==='open'), done = C.projects.filter(x => x.st==='done').reverse().slice(0,6), lead = open.find(x => k.help[x.id]?.lead);
  const own = lead ? `<div class="panel"><h2>${n} leads this</h2><h3 data-free>${esc(lead.title)}</h3>${planOf(lead)}<p>Tick each step when it is done.</p>${stepsOf(lead,'step')}<p><b>${lead.got} of ${lead.need} places filled</b></p></div>`
    : i?.st==='new' ? `<div class="panel"><h2>Your idea is with the teacher</h2><h3 data-free>${esc(i.title)}</h3><p data-free>${esc(i.why)}</p>${stepsOf(i)}<p>${confirmBtn('dropidea',p.id,'Take it back')}</p></div>`
    : `<div class="panel"><h2>Lead a project</h2>${i?.st==='back'?`<p class="ok">The teacher likes it and has a question.</p><p class="msg" data-free>${esc(i.reply)}</p>`:`<p>How could ${n} help other people? Talk about it together, then send the idea. A teacher checks it before anyone else sees it.</p>`}${U.share||i?.st==='back'?`${i?.st==='back'?'':starters()}<form novalidate data-form="idea">${ideaFields(i?.st==='back'?i:{})}<p class="err" id="i-err" role="alert"></p><p class="row"><button>Send to the teacher</button>${i?.st==='back'?'':'<button type="button" class="ghost" data-act="share1">Close</button>'}</p></form>`:'<button data-act="share1">Share an idea</button>'}</div>`;
  return `<div class="cols"><div>${own}</div><div><h2>Projects to join</h2>${open.filter(x => x!==lead).map(x => { const on = k.help[x.id], late = x.date<TODAY(); return `<div class="sheet"><h3 data-free>${esc(x.title)}</h3><p data-free>${esc(x.why)}</p>${planOf(x)}<details><summary>The steps</summary>${stepsOf(x)}</details>${bar(x.got,x.need)}<div class="foot"><span>${x.got} of ${x.need} places filled</span>${on?`<button class="ghost" data-act="leave" data-v="${x.id}">You're coming. Undo</button>`:`<button data-act="join" data-v="${x.id}" ${late||x.got>=x.need?'disabled':''}>${x.got>=x.need?'Full':`${n} can help`}</button>`}</div></div>`; }).join('')||'<p>Nothing to join yet. The first idea could be yours.</p>'}
  ${open.some(x => x!==lead)?'<p class="small">Joining gives your permission. The adult in charge will see your child\'s name, health needs and emergency contact. Other families will not.</p>':''}
  ${done.length?`<h2>What pupils have done</h2>${done.map(x => `<div class="sheet"><h3 data-free>${esc(x.title)}</h3><p data-free>${esc(x.result||x.why)}</p>${k.help[x.id]?`<p class="ok">✓ ${n} ${k.help[x.id].lead?'led this':'took part'}</p>`:''}</div>`).join('')}`:''}</div></div>`;
}
// The same page serves a teacher, for their class, and the head teacher, for every class.
async function loadStaffProjects(c){ const get = (n, f) => list(c ? db.collection(n).where(f,'==',c) : db.collection(n)); const [i,x,h] = await Promise.all([get('ideas','cls'), get('projects','cls'), get('helpers','pcls')]); C.ideas = i.map(d => ({...d, pid:d.id})); C.projects = ordP(x); C.helpers = h; }
const newIdeas = () => (C.ideas||[]).filter(i => i.st==='new');
const reload = () => page==='office' ? loadStaffProjects() : loadStaffProjects(tcls());
function staffProjects(ps){
  const open = C.projects.filter(x => x.st==='open'), done = C.projects.filter(x => x.st==='done').reverse(), who = id => person(id)?.name || 'A pupil';
  const form = (i, id) => `<form novalidate data-form="approve" data-v="${id}">${id==='own'?`${starters()}${select('i-pid','Who leads it?',[['','Choose a child'],...ps.map(p => [p.id,p.name])])}`:''}${ideaFields(i)}<div class="two">${field('j-date','Date',{type:'date'})}${field('j-time','Time',{type:'time'})}</div>${field('j-place','Where',{attr:'maxlength="120"'})}${field('j-adult','Adult in charge',{attr:'maxlength="80"',hint:'a member of staff'})}${select('j-all','Who can join',[['','This class only'],['1','Every class']])}${tick('j-safe1','An adult will be with the children the whole time')}${tick('j-safe2','I have checked the place and planned for the risks')}<p class="err" id="j-err" role="alert"></p><p class="row"><button>Approve</button><button type="button" class="ghost" data-act="idea" data-v="">Close</button></p></form>`;
  return `<div class="cols"><div><h2>Ideas from pupils</h2>${newIdeas().map(i => `<div class="panel"><p class="small">${esc(who(i.pid))}, ${esc(cls(i.cls).name)}</p>${U.idea===i.pid?form(i,i.pid):`<h3 data-free>${esc(i.title)}</h3><p data-free>${esc(i.why)}</p>${stepsOf(i)}<p><button data-act="idea" data-v="${i.pid}">Plan and approve</button></p><details><summary>Ask for a change</summary><form novalidate data-form="sendback" data-v="${i.pid}">${area('v-'+i.pid,'What would make it better?',{rows:2,max:500})}<button>Send back to the child</button></form></details>`}</div>`).join('')||'<p>No ideas waiting. Ask the class who they could help this term.</p>'}
  ${U.idea==='own'?`<div class="panel"><h2>Write down a pupil's idea</h2>${form({},'own')}</div>`:'<p><button class="ghost" data-act="idea" data-v="own">Write down a pupil\'s idea</button></p>'}
  <p class="small">The pupil leads and the adult keeps everyone safe. Families see the plan but never another child's name.</p></div>
  <div><h2>Running now</h2>${open.map(x => { const hs = C.helpers.filter(h => h.proj===x.id).sort((a,b) => b.lead-a.lead); return `<div class="sheet"><h3 data-free>${esc(x.title)}</h3><p class="small"><span>${esc(cls(x.cls).name)}</span>. <span>${x.all?'Every class can join':'This class only'}</span></p>${planOf(x)}<details><summary>${(x.done||[]).length} of ${x.steps.length} steps done</summary>${stepsOf(x)}</details><details ${U.openp===x.id?'open':''}><summary>${x.got} of ${x.need} places filled</summary><ul class="roll">${hs.map(h => `<li><span><b>${esc(h.child)}</b>${h.lead?' <span class="ok">Leads</span>':''}<br><span class="small">${esc(h.contact||'No phone number')}</span>${h.need?`<br><span class="warn" data-free>${esc(h.need)}</span>`:''}</span>${h.lead?'':`<button class="ghost" data-act="unhelp" data-v="${h.id}">Remove</button>`}</li>`).join('')}</ul></details><details ${U.sure==='dropproj|'+x.id?'open':''}><summary>Finish or cancel</summary><form novalidate data-form="finish" data-v="${x.id}">${field('z-'+x.id,'What did the pupils do?',{hint:'families will read this, so leave out names',attr:'maxlength="300"'})}<p class="row"><button>Finish project</button>${confirmBtn('dropproj',x.id,'Cancel project')}</p></form></details></div>`; }).join('')||'<p>No projects running.</p>'}
  ${done.length?`<h2>Finished</h2>${done.map(x => `<div class="sheet"><h3 data-free>${esc(x.title)}</h3><p data-free>${esc(x.result)}</p></div>`).join('')}`:''}</div></div>`;
}

/* ---------- class (teachers) ---------- */
const myClasses = () => me.head ? C.classes.map(c => c.id) : (me.staff?.classes||[]).filter(id => C.classes.some(c => c.id===id));
const tcls = () => myClasses().includes(U.cls) ? U.cls : myClasses()[0];
const tp = () => C.ps.find(p => p.id===U.tp) || C.ps[0];
const lessonOf = p => { const n = Q(p).now; return portion(n.heard||n.fresh); };
const homeOfQ = p => tonight(p).map(({t,x}) => `${t}: ${portion(x)}`).join('. ');
const blank = p => ({m:p.att?.[TODAY()]||'', lesson:lessonOf(p)||C.lastLesson?.lesson||'', hw:homeOfQ(p)||C.lastLesson?.hw||'', rate:'', merit:0, note:'', sent:false});
const day = p => C.days[p.id] || blank(p);
L.class = async () => {
  const c = tcls(); if (!c) return;
  C.ps = (await list(db.collection('pupils').where('cls','==',c))).sort((a,b) => a.name.localeCompare(b.name)); C.days = {}; C.lastLesson = null;
  const [ds, abs] = await Promise.all([Promise.all(C.ps.filter(p => p.att?.[TODAY()]).map(p => db.doc(`pupils/${p.id}/days/${TODAY()}`).get().then(d => [p.id, d.exists && d.data()]))), list(db.collection('absences').where('cls','==',c).where('date','==',TODAY()))]);
  ds.forEach(([id,d]) => d && (C.days[id] = d)); C.abs = abs;
  await loadEve(); C.bookings = E() ? await list(db.collection('bookings').where('ev','==',E().date).where('cls','==',c)) : [];
  await loadStaffProjects(c);
  if (tp()) await loadPupil(tp());
};
async function loadPupil(p){ const [notes, home] = await Promise.all([list(db.collection(`pupils/${p.id}/notes`)), list(db.collection(`pupils/${p.id}/home`).where('date','>=',iso(new Date(Date.now()-6*864e5))))]); C.pupil = {id:p.id, notes:notes.sort((a,b) => b.at-a.at), home:home.filter(h => h.done.length).length}; }
V.class = () => {
  const el = $('#v-class'), id = tcls();
  if (!id) { el.innerHTML = `<h1>No class yet</h1><p>${me.head?'Add your classes in the office first.':'The head teacher has not given you a class yet.'}</p>${me.head?'<a class="btn" href="#office">Open the office</a>':''}`; return; }
  const c = cls(id), ps = C.ps, p = tp(), marked = ps.filter(x => day(x).m), unsent = marked.filter(x => !day(x).sent).length; let h = '';
  if (!p && !['evening','projects'].includes(U.tab)) h = '<p>No pupils in this class yet. The head teacher adds them in the office.</p>';
  else if (U.tab==='register') { const d = day(p);
    h = `<div class="cols"><div><div class="top"><h2>Register, ${marked.length} of ${ps.length}</h2><button class="ghost" data-act="allhere" ${marked.length===ps.length?'disabled':''}>Mark the rest on time</button></div>
    <ul class="roll att">${ps.map(x => { const e = day(x), ab = C.abs.find(z => z.pid===x.id); return `<li class="${x.id===p.id?'sel':''}"><button class="name" data-act="tp" data-v="${x.id}">${esc(x.name)}<small>${e.sent?'Shared with family':C.days[x.id]?.rate?'Lesson noted':'Tap to add lesson'}${e.merit?`, ${e.merit} merit${e.merit>1?'s':''}`:''}</small>${x.need?`<small class="alert" data-free>${esc(x.need)}</small>`:''}${ab?`<small class="alert">Parent says: ${esc(ab.why)}${ab.note?`<br><span data-free>${esc(ab.note)}</span>`:''}</small>`:e.m==='A'?'<small class="alert">No message from the parent. Phone home.</small>':''}</button><div class="seg" role="group" aria-label="${esc(x.name)}">${[['P','On time'],['L','Late'],['A','Absent']].map(([k,t]) => `<button data-act="mark" data-v="${x.id}" data-m="${k}" aria-pressed="${e.m===k}">${t}</button>`).join('')}</div></li>`; }).join('')}</ul>
    <p class="row" style="margin-top:20px"><button data-act="share" ${unsent?'':'disabled'}>${unsent?`Share with ${unsent} famil${unsent>1?'ies':'y'}`:'Nothing waiting to share'}</button></p></div>
    <div><div class="panel"><h2>${esc(p.name)}</h2>${gw(p)}<form novalidate data-form="lesson">${field('l-lesson',"Today's lesson",{def:d.lesson,attr:'maxlength="200" placeholder="Page, surah or topic"'})}<div class="lab">How did it go?<div class="chips" style="margin:6px 0 0">${RATES.map(r => `<button type="button" class="pick" data-act="rate" data-v="${r}" aria-pressed="${d.rate===r}">${r}</button>`).join('')}</div></div>${field('l-hw','Practise tonight',{def:d.hw,attr:'maxlength="200"'})}
    <div class="lab">Merits for good adab<div class="row" style="margin-top:6px"><button type="button" class="pick" data-act="merit" data-v="-1" aria-label="Remove a merit">−</button><b>${d.merit||0}</b><button type="button" class="pick" data-act="merit" data-v="1" aria-label="Add a merit">+</button></div></div>
    ${field('l-note','Note to the parent',{hint:'optional',def:d.note,attr:'maxlength="300"'})}<div class="chips">${['Listened well today.','Helped another pupil.','Please revise once more tonight.'].map(t => `<button type="button" class="pick" data-act="phrase" data-v="${t}">${t}</button>`).join('')}</div><button>Save lesson</button></form></div>
    <div class="panel"><h3>What the parent will read</h3>${langs()}<div id="preview">${bubble(update(p,typed(d),U.mlang),U.mlang)}</div><p class="row"><button class="ghost" data-act="copyday">Copy</button>${waLink(p,update(p,d,U.mlang))}</p></div></div></div>`; }
  else if (U.tab==='quran') h = tabs('tp', ps.map(x => [x.id, esc(first(x))]), p.id) + quranTab(p);
  else if (U.tab==='growth') h = tabs('tp', ps.map(x => [x.id, esc(first(x))]), p.id) + `<div class="cols"><div><div class="sheet"><h2>${esc(first(p))}'s tree</h2>${tree(p,p.skills||{},U.area)}<ul class="roll">${AREAS.map(a => `<li><div><b>${a.name}</b><br><span class="small">${sk(p,a.k)} of 12, ${level(sk(p,a.k)).toLowerCase()}</span></div><div class="row"><button class="pick" data-act="leaf" data-v="${a.k}" data-m="-1" aria-label="Remove a leaf from ${a.name}">−</button><button class="pick" data-act="leaf" data-v="${a.k}" data-m="1" aria-label="Add a leaf to ${a.name}">+</button></div></li>`).join('')}</ul></div></div>
    <div><div class="panel"><h2>Strengths and next steps</h2><form novalidate data-form="growth">${area('w-good','Good at',{def:p.good,rows:2,max:400})}${area('w-work','Needs to work on',{def:p.work,rows:2,max:400})}${area('w-adv','Advice to the family',{def:advice(p),rows:3,max:600})}<div class="chips">${[weakest(p),...AREAS.filter(a => a!==weakest(p)).sort((a,b) => sk(p,a.k)-sk(p,b.k)).slice(0,1)].map(a => `<button type="button" class="pick" data-act="useadvice" data-v="${esc(a.next)}">Suggest for ${low(a.name)}</button>`).join('')}</div><button>Save for the family</button></form></div>
    <div class="sheet"><h2>Staff notes</h2><p class="small">Only teachers of this class and the head teacher see these. Child protection worries go straight to the child protection lead, not here.</p><form novalidate data-form="note">${area('n-text','New note',{rows:2,max:1500})}<button>Add note</button></form>${notes()}</div>
    <div class="sheet"><h3>Attendance: ${pct(p)}</h3>${dots(p)}<p>${C.pupil?.home||0} of the last 7 days practised at home.</p>${contactLine(p)}</div></div></div>`;
  else if (U.tab==='advice') { const all = ps.flatMap(x => flags(x).map(f => ({p:x,...f}))).sort((a,b) => b.w-a.w), need = all.filter(f => !f.good).slice(0,8), good = all.filter(f => f.good).slice(0,4);
    const row = f => `<div class="do"><b>${esc(f.p.name)}</b><br>${esc(f.why)}<p>${esc(f.act)}</p><p class="row">${f.quran?`<button class="ghost" data-act="toquran" data-v="${f.p.id}">Open the Qur'an tracker</button>`:f.edit?`<button class="ghost" data-act="write" data-v="${f.p.id}">Write them now</button>`:`<button class="ghost" data-act="copymsg" data-v="${esc(tr(f.msg,U.mlang))}">Copy a kind message</button>${waLink(f.p,tr(f.msg,U.mlang))}`}</p></div>`;
    h = `<div class="cols"><div><h2>Who needs you this week</h2><p class="small">Language for messages to parents</p>${langs()}${need.map(row).join('')||'<p>Nobody is falling behind, alhamdulillah.</p>'}${good.length?`<h2 style="margin-top:34px">Good news to share</h2>${good.map(row).join('')}`:''}<p class="small" style="margin-top:14px">Based on attendance and leaves only. You know the child, so you decide.</p></div><div class="panel"><h2>Teaching advice</h2>${GUIDES.map(([q,a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div></div>`; }
  else if (U.tab==='projects') h = staffProjects(ps);
  else h = desk([id]);
  el.innerHTML = `<div class="top"><div><h1>${esc(c.name)}</h1><p>${esc(c.teacher)}, ${esc(c.room)}, ${nice(TODAY())}</p></div>${myClasses().length>1?`<label for="t-cls" style="margin:0">Class<select id="t-cls" data-act="tcls">${myClasses().map(x => `<option value="${x}" ${x===id?'selected':''}>${esc(cls(x).name)}</option>`).join('')}</select></label>`:''}</div>` + tabs2('tab', [['register','Tonight'],['quran',"Qur'an tracker"],['growth','Strengths and growth']], [['advice','Who needs help'],['projects',newIdeas().length?`Projects (${newIdeas().length})`:'Projects'],['evening',"Parents' evening"]], U.tab, newIdeas().length) + h;
};
const typed = d => ({...d, lesson:val('l-lesson',d.lesson), hw:val('l-hw',d.hw), note:val('l-note',d.note)});
const notes = () => (C.pupil?.notes||[]).map(n => `<div class="ayah"><p><span data-free>${esc(n.text)}</span></p><p class="small">${esc(n.name||n.by)}, ${nice(iso(new Date(n.at)),{day:'numeric',month:'long'})}</p></div>`).join('');
const contactLine = p => `<p>Phone ${esc(p.phone||'not given')}. Emergency: ${esc(p.emergency||'not given')}. ${p.walk?'May walk home alone.':'Must be collected.'}</p>`;
// One class record: the day, the child's running attendance and the merit total are saved together.
async function saveDay(p, next){
  const old = C.days[p.id], merit = (next.merit||0) - (old?.merit||0), b = db.batch(), up = {};
  if (next.m && p.att?.[TODAY()]!==next.m) up['att.'+TODAY()] = next.m;
  if (merit) up.merits = inc(merit);
  if (Object.keys(up).length) b.update(db.doc('pupils/'+p.id), up);
  b.set(db.doc(`pupils/${p.id}/days/${TODAY()}`), next); await b.commit();
  if (next.m) (p.att ||= {})[TODAY()] = next.m; p.merits = (p.merits||0)+merit; C.days[p.id] = next; if (next.lesson) C.lastLesson = {lesson:next.lesson, hw:next.hw};
}
const keep = patch => { const p = tp(), d = typed(day(p)); return saveDay(p, {...d, sent:false, ...patch}).then(() => clearDraft('l-')); };

/* ---------- office (head teacher only) ---------- */
L.office = async () => {
  const [all, apps, staff, fees, notices, abs] = await Promise.all([list(db.collection('pupils')), list(db.collection('applications')), list(db.collection('staff')), list(db.collection('fees')), list(db.collection('notices')), list(db.collection('absences').where('date','==',TODAY()))]);
  C.all = all.sort((a,b) => a.name.localeCompare(b.name)); C.apps = apps.sort((a,b) => a.at-b.at); C.staff = staff; C.fees = Object.fromEntries(fees.map(f => [f.id, f.st])); C.notices = notices.sort((a,b) => b.at-a.at); C.abs = abs;
  await loadEve(); C.bookings = E() ? await list(db.collection('bookings').where('ev','==',E().date)) : [];
  await loadStaffProjects();
};
const old2 = d => !d || d < iso(new Date(Date.now()-730*864e5));
const classOpts = () => C.classes.map(c => [c.id, c.name]);
const guess = a => (C.classes.find(c => { const [x,y] = (c.ages||'').split(/\D+/).map(Number); return age(a)>=x && age(a)<=(y||99); }) || C.classes[0])?.id;
V.office = () => {
  const o = U.otab, news = C.apps.filter(a => a.st==='new'); let h = '';
  if (o==='overview') {
    const has = C.all.filter(p => rate(p)!==null), avg = ps => ps.length ? Math.round(ps.reduce((s,p) => s+rate(p),0)/ps.length) : null, need = C.all.filter(p => flags(p)[0]?.w>=9), due = C.staff.filter(s => old2(s.cp) || !s.pvg), steps = [[C.classes.length,'Add your classes','classes'],[C.staff.length,'Add your teachers','staff'],[C.all.length,'Add the children who already attend','pupils'],[C.eve,"Set the date of parents' evening",'settings']].filter(s => !s[0]);
    h = `${steps.length?`<div class="panel"><h2>Getting started</h2><ul class="roll">${steps.map(s => `<li><span>${s[1]}</span><button data-act="otab" data-v="${s[2]}">Open</button></li>`).join('')}</ul></div>`:''}
    <div class="stats field">${[[C.all.length,'pupils'],[has.length?avg(has)+'%':'–','attendance, recent classes'],[news.length,'new registrations'],[C.slots.length,"parents' evening bookings"]].map(([a,b]) => `<div><b>${a}</b>${b}</div>`).join('')}</div>
    ${C.all.length && (C.all.some(p => p.att?.[TODAY()]) || new Date().getDay()%6) ? `<div class="sheet"><h2>Today's registers</h2><ul class="roll">${C.classes.map(c => { const ps = C.all.filter(p => p.cls===c.id), m = ps.map(p => p.att?.[TODAY()]).filter(Boolean), n = x => m.filter(y => y===x).length; return `<li><span><b>${esc(c.name)}</b><br><span class="small">${esc(c.teacher)}</span></span><span class="${m.length&&m.length===ps.length?'ok':'small'}">${!m.length?'Not started':`${m.length===ps.length?'✓ ':''}${m.length} of ${ps.length} marked`}${n('A')?`, ${n('A')} absent`:''}${n('L')?`, ${n('L')} late`:''}</span></li>`; }).join('')}</ul></div>`:''}
    <div class="cols"><div><h2>Attendance by class</h2>${C.classes.map(c => { const v = avg(has.filter(p => p.cls===c.id)); return `<div class="hb"><span>${esc(c.name)}</span>${bar(v||0,100)}<b>${v===null?'–':v+'%'}</b></div>`; }).join('')||'<p>No classes yet.</p>'}</div>
    <div><h2>To do</h2><ul class="roll">${news.length?`<li><span>Reply to ${news.length} registration${news.length>1?'s':''}</span><button class="ghost" data-act="otab" data-v="apps">Open</button></li>`:''}${newIdeas().length?`<li><span>Project ideas from pupils: ${newIdeas().length}</span><button class="ghost" data-act="otab" data-v="projects">Open</button></li>`:''}${need.slice(0,4).map(p => `<li><span>${esc(p.name)}: ${esc(low(flags(p)[0].why))}</span><button class="ghost" data-act="open" data-v="${p.id}">Open</button></li>`).join('')}${C.all.filter(p => p.att?.[TODAY()]==='A' && !C.abs.some(a => a.pid===p.id)).map(p => `<li><span class="warn">${esc(p.name)} is absent with no message. Phone ${esc(p.phone||'home')}.</span></li>`).join('')}${C.abs.map(a => `<li><span>${esc(C.all.find(p => p.id===a.pid)?.name)}: ${esc(a.why)}${a.note?`<br><span data-free>${esc(a.note)}</span>`:''}</span></li>`).join('')}${due.map(s => `<li><span>Check ${esc(s.name)}'s ${!s.pvg?'PVG membership':'child protection training'}</span><button class="ghost" data-act="otab" data-v="staff">Open</button></li>`).join('')||(news.length||need.length?'':'<li>Nothing waiting, alhamdulillah.</li>')}</ul></div></div>`;
  }
  if (o==='apps') h = `<h2>${C.apps.length?'Registrations':'No registrations waiting'}</h2>${C.apps.length&&!C.classes.length?'<p>Add a class before you accept anyone.</p>':''}${C.apps.map(a => `<div class="sheet"><h3>${esc(a.name)}, age ${age(a)}</h3><p>${esc(a.level)}. ${a.group==='boys'?'Boys':'Girls'}. <br><span>${esc(a.parent)}</span>, <bdi dir="ltr">${esc(a.phone)}</bdi>, <bdi data-raw>${esc(a.email)}</bdi><br>Emergency: ${esc(a.emergency)}.<br>${a.walk?'May walk home alone.':'Must be collected.'} ${a.photo?'Photos allowed.':'No photos.'}</p>${a.need?`<p class="warn" data-free>${esc(a.need)}</p>`:''}${a.st==='waiting'?'<p class="ok">On the waiting list</p>':''}<div class="row end">${C.classes.length?`${select('pl-'+a.id,'Class',classOpts(),{def:guess(a)})}<button data-act="accept" data-v="${a.id}">Accept</button>`:''}${a.st==='new'?`<button class="ghost" data-act="wait" data-v="${a.id}">Waiting list</button>`:''}${confirmBtn('decline',a.id,'Remove')}</div></div>`).join('')}`;
  if (o==='pupils') h = `<label for="find">Find a pupil<input id="find" type="search" data-d value="${esc(val('find'))}" placeholder="Name or class"></label><table class="stack"><thead><tr><th>Pupil</th><th>Class</th><th>Attendance</th><th>Merits</th><th>Contribution</th></tr></thead><tbody id="found"></tbody></table>
    <details ${C.all.length?'':'open'}><summary>Add children who already attend</summary><form novalidate data-form="bulk" style="padding-top:12px">${select('k-cls','Class',classOpts())}${area('k-rows','One child per line',{hint:'name, date of birth, parent email, mobile',rows:6,max:20000})}<p class="small">Example: Yusuf Ali, 2016-05-21, parent@example.com, 07700 900123. When the parent makes an account with that email, the child appears for them.</p><p class="err" id="k-err" role="alert"></p><button ${C.classes.length?'':'disabled'}>Add children</button></form></details>`;
  if (o==='classes') h = `<h2>Classes</h2><p>These appear on the public front page.</p>${C.classes.map(c => classForm(c)).join('')}<h3>Add a class</h3>${classForm({id:'new'})}`;
  if (o==='staff') h = `<h2>Teachers and staff</h2><p>Add a teacher's email here. When they create an account with it, they see only the classes ticked. In Scotland, people in regulated roles with children must be in the PVG scheme.</p>${C.staff.map(s => staffForm(s)).join('')}<h3>Add someone</h3>${staffForm({id:'new', classes:[]})}`;
  if (o==='evening') h = desk(C.classes.map(c => c.id)) + (E()?`<div class="panel"><h2>Book for a family</h2><p>For parents who phone or ask in person.</p>${select('eb-p','Child',[['','Choose a child'],...C.all.filter(p => !C.slots.some(s => s.pid===p.id)).map(p => [p.id,`${p.name}, ${cls(p.cls).name}`])],{act:'ebp'})}${person(U.eb)&&!C.slots.some(s => s.pid===U.eb)?slotPick(person(U.eb),'bookfor'):''}</div>`:'');
  if (o==='projects') h = staffProjects(C.all);
  if (o==='notices') { const n = NOTICES.find(x => x.id===U.notice); h = `<div class="cols"><form novalidate data-form="notice"><h2>Send a notice</h2><p>It appears at the top of every parent's page. Copy it into your WhatsApp channel too.</p>${tabs('notice', NOTICES.map(x => [x.id,x.name]), n.id)}${area('o-en','English',{def:n.en})}<details><summary>Other languages</summary><div data-raw>${['ur','ps','fa','ar'].map(l => area('o-'+l,LANGS[l],{def:n[l]}).replace('<textarea','<textarea dir="rtl"')).join('')}</div><p class="small">If you change the English, change these too, or empty them so parents see the English.</p></details><p class="row"><button>Put on every parent's page</button><button type="button" class="ghost" data-act="copynotice">Copy</button></p><p class="small">Have a fluent speaker check the translations.</p></form><div><h2>Showing now</h2>${C.notices.map(x => `<div class="sheet"><p data-raw>${esc(x[I18N.lang]||x.en)}</p><p style="margin-top:12px">${confirmBtn('dropnotice',x.id,'Remove')}</p></div>`).join('')||'<p>No notices.</p>'}</div></div>`; }
  if (o==='settings') { const e = E()||{}, pr = C.site.prayers||{}; h = `<div class="cols"><form novalidate data-form="evening"><h2>Parents' evening</h2>${field('e-date','Date',{type:'date',def:e.date})}<div class="two">${field('e-start','Starts at',{type:'time',def:e.start||'17:00'})}${field('e-mins','Minutes each',{type:'number',def:e.mins||10,attr:'min="5" max="60"'})}${field('e-count','Meetings per teacher',{type:'number',def:e.count||12,attr:'min="1" max="60"'})}</div>${tick('e-open','Parents can book now',!!e.open)}<button>Save</button></form>
    <div><form novalidate data-form="prayers"><h2>Jamaat times on the front page</h2><div class="two">${['Fajr','Zuhr','Asr','Maghrib','Isha'].map(n => field('y-'+n,n,{def:pr[n],attr:'maxlength="8"'})).join('')}</div><button>Save times</button><p class="small" style="margin-top:12px">Leave all empty to hide them.</p></form>
    <h2 style="margin-top:30px">Backup</h2><p>The free plan keeps no backups for you. Save a copy every month and store it safely, because it holds children's details.</p>${canSave()?'<button data-act="backup">Save a backup</button>':''}</div></div>`; }
  $('#v-office').innerHTML = `<div class="top"><div><h1>Madrasa office</h1><p>${nice(TODAY())}. Only the head teacher can open this page.</p></div></div>` + tabs2('otab', [['overview','Overview'],['pupils','Pupils'],['apps',`Registrations (${news.length})`]], [['notices','Notices'],['projects',newIdeas().length?`Projects (${newIdeas().length})`:'Projects'],['evening',"Parents' evening"],['classes','Classes'],['staff','Staff'],['settings','Settings']], o, newIdeas().length) + h;
  if (o==='pupils') found();
};
function found(){
  const q = val('find').trim().toLowerCase(), ps = C.all.filter(p => (p.name+' '+cls(p.cls).name).toLowerCase().includes(q));
  $('#found').innerHTML = ps.map(p => { const f = C.fees[p.id]; return `<tr>${[['Pupil',`<button class="name" data-act="open" data-v="${p.id}">${esc(p.name)}</button>`],['Class',esc(cls(p.cls).name)],['Attendance',pct(p)],['Merits',p.merits||0],['Contribution',`<select id="fee-${p.id}" data-act="fee" data-m="${p.id}" aria-label="Contribution for ${esc(p.name)}">${[['','Not set'],['paid','Paid'],['due','Due'],['waived','Covered by the masjid']].map(([v,t]) => `<option value="${v}" ${v===(f||'')?'selected':''}>${t}</option>`).join('')}</select>`]].map(([l,x]) => `<td data-l="${l}"><span>${x}</span></td>`).join('')}</tr>`; }).join('') || '<tr><td colspan="5">No pupils to show.</td></tr>';
}
const classForm = c => { const k = 'x-'+c.id+'-'; return `<details ${c.id==='new'?'open':''}><summary>${c.id==='new'?'New class':esc(c.name)}</summary><form novalidate data-form="class" data-v="${c.id}" style="padding-top:12px"><div class="two">${field(k+'name','Name',{def:c.name})}${field(k+'ages','Ages',{def:c.ages,hint:'such as 6 to 7'})}${field(k+'teacher','Teacher',{def:c.teacher})}${field(k+'room','Room',{def:c.room})}${field(k+'time','Time',{def:c.time})}${field(k+'code','Ticket letter',{def:c.code,attr:'maxlength="2"'})}</div>${field(k+'learn','What they learn',{def:c.learn})}<p class="row"><button>${c.id==='new'?'Add class':'Save'}</button>${c.id!=='new'?confirmBtn('dropclass',c.id,'Remove class'):''}</p></form></details>`; };
const staffForm = s => { const k = 'q-'+s.id+'-'; return `<details ${s.id==='new'?'open':''}><summary>${s.id==='new'?'New person':`${esc(s.name)} <span class="small">${s.role==='head'?'Head teacher':s.classes.map(c => esc(cls(c).name)).join(', ')||'No class yet'}${old2(s.cp)||!s.pvg?'. Check needed':''}</span>`}</summary><form novalidate data-form="staff" data-v="${esc(s.id)}" style="padding-top:12px"><div class="two">${field(k+'name','Name',{def:s.name})}${s.id==='new'?field(k+'email','Email',{type:'email'}):`<p>${esc(s.id)}</p>`}${select(k+'role','Role',[['teacher','Teacher'],['head','Head teacher, sees everything']],{def:s.role||'teacher'})}${field(k+'cp','Child protection training date',{type:'date',def:s.cp})}</div><div class="lab">Classes they can see${C.classes.map(c => tick(k+'c-'+c.id, esc(c.name), s.classes.includes(c.id))).join('')||'<p>Add classes first.</p>'}</div>${tick(k+'pvg','PVG membership checked',!!s.pvg)}${tick(k+'aid','First aid trained',!!s.aid)}<p class="row"><button>${s.id==='new'?'Add':'Save'}</button>${s.id!=='new'&&s.id!==me.email?confirmBtn('dropstaff',s.id,'Remove access'):''}</p></form></details>`; };
function pupilDialog(p){
  const d = $('#dlg'); d.setAttribute('aria-label','Pupil details'); d.innerHTML = `<div class="top"><div><h2>${esc(p.name)}</h2><p>Age ${age(p)}, ${esc(cls(p.cls).name)}</p></div><button class="ghost" data-act="close">Close</button></div>${p.need?`<p class="warn" data-free>${esc(p.need)}</p>`:''}<div class="cols"><div>${tree(p)}</div><div>${gw(p)}<h3>Attendance: ${pct(p)}</h3>${dots(p)}${flags(p).filter(f => !f.edit && !f.quran).slice(0,2).map(f => `<p><b>${esc(f.why)}</b> ${esc(f.act)}</p>`).join('')}${contactLine(p)}</div></div>${report(p)}<h3>Staff notes</h3>${notes()||'<p>None yet.</p>'}
  <details><summary>Edit this record</summary><form novalidate data-form="pupil" data-v="${p.id}" style="padding-top:12px"><div class="two">${field('u-name','Name',{def:p.name})}${field('u-dob','Date of birth',{type:'date',def:p.dob})}</div>${select('u-cls','Class',classOpts(),{def:p.cls})}${field('u-guard','Parent emails, separated by commas',{def:p.guardians.join(', '),hint:'these people can see this child'})}${contactFields(p)}<p class="err" id="u-err" role="alert"></p><p class="row"><button>Save</button>${confirmBtn('droppupil',p.id,'Delete this child\'s record')}</p></form></details>`;
  if (!d.open) { d.showModal(); d.scrollTop = 0; }
}

/* ---------- waiting room screen ---------- */
L.screen = async () => { await loadEve(); stopScreen?.(); if (E()) stopScreen = db.collection('slots').where('ev','==',E().date).onSnapshot(s => { C.slots = s.docs.map(d => ({id:d.id, ...d.data()})); if (page==='screen') V.screen(); }, () => {}); };
V.screen = () => { $('#v-screen').innerHTML = `<div class="field board"><h1>Parents' evening</h1><div class="rooms">${C.classes.map(c => { const ss = ordered(c.id), now = ss.find(s => s.st==='seeing'), nx = ss.filter(s => s.st==='here').slice(0,2); return `<article><h2>${esc(c.room||c.name)}</h2><div class="no">${now?esc(code(now)):'–'}</div><p>${now?'Please go in':'Room is free'}</p><p><b>Next: ${nx.map(s => esc(code(s))).join(', ')||'nobody waiting'}</b></p></article>`; }).join('')}</div><p class="lead" style="margin-top:28px">Your number is on your booking. This screen updates by itself.</p></div>`; };

/* ---------- demo only: try another name and colours ---------- */
const NAME0 = SITE.name, PLACE0 = SITE.place;
V.setup = () => { $('#v-setup').innerHTML = `<h1>Use it for another madrasa</h1><p class="lead">Change the name and colours, and the whole site follows.</p><form novalidate data-form="setup" class="narrowin">${field('s-name','Masjid or madrasa name',{def:SITE.name,attr:'maxlength="40"'})}${field('s-place','Your area',{def:SITE.place,attr:'maxlength="40"'})}<div class="lab">Colours<div class="chips" style="margin-top:6px">${[['','Iznik cobalt'],['emerald','Emerald and brass'],['plum','Pomegranate'],['slate','Clyde slate']].map(([v,t]) => `<button type="button" class="pick" data-act="pal" data-v="${v}" aria-pressed="${SITE.palette===v}">${t}</button>`).join('')}</div></div><button>Use this name</button></form>`; };

const ROLES = [['parent@demo','Parent'],['juz@demo','Teacher'],['head@demo','Head teacher']];
function chrome(){
  if (DEMO) { $('#who').hidden = !me; $('#who').innerHTML = `<b>See it as</b>${ROLES.map(([e,n]) => `<button data-act="visit" data-v="${e}" aria-pressed="${me?.email===e}">${n}</button>`).join('')}`; }
  const own = SITE.name===NAME0; document.documentElement.dataset.pal = SITE.palette;
  $$('[data-demo]').forEach(e => e.hidden = !DEMO); $('#herolive').hidden = DEMO;
  const vals = {title:`${SITE.name} Madrasa`, name:SITE.name, place:SITE.place, hero:`Qur'an, Islamic studies and good character for children in ${SITE.place}, from age 6 until they graduate.`, good:`Good for ${SITE.place}`, full: own?'Masjid Umar, Islamic Centre Scotstoun':`${SITE.name}, ${SITE.place}`, where: own?'At Masjid Umar, 27-29 Burnham Road, Scotstoun, Glasgow G14 0XA.':`At ${SITE.name}, ${SITE.place}.`};
  $$('[data-cfg]').forEach(e => e.textContent = vals[e.dataset.cfg]);
  if (own) $('#address').innerHTML = '<bdi dir="ltr">27-29 Burnham Road, Glasgow G14 0XA</bdi><br><bdi dir="ltr">0141 237 6636</bdi><br>info@umarmasjid.co.uk<br><a href="https://umarmasjid.co.uk/">umarmasjid.co.uk</a><br>Scottish charity SC045554'; else $('#address').textContent = 'Your address and contact details go here';
  $('#nav').innerHTML = [['learn','Practise'], ...(!me?[['login','Sign in']]:[...(me.kids.length||!me.staff?[['family','My children']]:[]), ...(me.staff?[['class',me.head?'Classes':'My class']]:[]), ...(me.head?[['office','Office']]:[])])].map(([h,t]) => `<a href="#${h}" ${h===page?'aria-current="page"':''}>${t}</a>`).join('') + (auth.currentUser?'<button class="pick" data-act="out">Sign out</button>':'');
  $('#lang').value = I18N.lang;
}

/* ---------- routing ---------- */
const TITLES = {learn:'Practise at home',login:'Sign in',family:'My children',class:'My class',office:'Madrasa office',screen:'Waiting room',setup:'Use it for another madrasa',privacy:'Privacy'};
const NEEDS = {family:() => !!me, class:() => !!me?.staff, office:() => !!me?.head, screen:() => !!me?.staff, setup:() => DEMO};
function draw(){
  const a = document.activeElement, sel = a?.id ? '#'+CSS.escape(a.id) : a?.dataset?.act ? `[data-act="${a.dataset.act}"][data-v="${CSS.escape(a.dataset.v||'')}"]${a.dataset.m?`[data-m="${CSS.escape(a.dataset.m)}"]`:''}` : '';
  chrome(); V[page]();
  if (sel && document.activeElement===document.body) $(`[data-page="${page}"] ${sel}`)?.focus({preventScroll:true});
}
let turn = 0;
async function route(){
  const t = ++turn, h = location.hash.slice(1); let next = V[h] ? h : 'home';
  if (next==='login' && me) next = homeOf();
  if (NEEDS[next] && !NEEDS[next]()) { if (!me) { U.after = next; next = 'login'; } else { toast('Your account does not have access to that page.'); next = homeOf(); } }
  if (page==='screen' && next!=='screen') { stopScreen?.(); stopScreen = null; }
  if (next!==page) clearDraft('');
  page = next; U.sure = '';
  $$('[data-page]').forEach(e => e.hidden = e.dataset.page!==page);
  document.title = page==='home' ? tr(`${SITE.name} Madrasa`) : `${tr(TITLES[page])}, ${tr(SITE.name)}`; chrome();
  try { if (L[page]) $('#v-'+page).innerHTML = '<p role="status">Loading…</p>'; await base(); if (t!==turn) return; if (L[page]) await L[page](); if (t!==turn) return; draw(); }
  catch (e) { console.error(e); if (t===turn) { if ($('#v-'+page)) $('#v-'+page).innerHTML = `<p class="err">${why(e)}</p><button data-act="retry">Try again</button>`; else toast(why(e)); } return; }
  if (h && !V[h] && document.getElementById(h)) document.getElementById(h).scrollIntoView(); else scrollTo(0,0);
}
const go = h => { if (location.hash==='#'+h) route(); else location.hash = h; };
const canSave = () => !DEMO || !!downloads;
async function saveFile(filename, data){ if (!DEMO) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data])); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return; } await downloads.save({filename, data}).then(() => toast('Saved.'), () => toast('Not saved.')); }
async function copy(t, ok='Copied.'){ try { await navigator.clipboard.writeText(t); toast(ok); } catch { toast('Copying is blocked here. Select the text and copy it by hand.'); } }

/* ---------- actions ---------- */
const SURE = {
  async dropidea(id){ await db.doc('ideas/'+id).delete(); await loadProjects(kid()); },
  async dropproj(id){ const b = db.batch(); C.helpers.filter(h => h.proj===id).forEach(h => b.delete(db.doc('helpers/'+h.id))); b.delete(db.doc('projects/'+id)); await b.commit(); await reload(); toast('The project is cancelled. Please tell the families.'); },
  async withdraw(id){ await db.doc('applications/'+id).delete(); await L.family(); }, async decline(id){ await db.doc('applications/'+id).delete(); await L.office(); toast('Removed.'); },
  async cancel(id){ await dropBooking(C.slots.find(s => s.id===id)); await loadEve(); await loadKid(); toast('Your time is free again.'); },
  async dropclass(id){ if (C.all.some(p => p.cls===id)) return toast('Move its pupils to another class first.'); await db.doc('classes/'+id).delete(); C.based = false; await base(); },
  async dropstaff(id){ await db.doc('staff/'+id).delete(); await L.office(); toast('They no longer have access.'); }, async dropnotice(id){ await db.doc('notices/'+id).delete(); await L.office(); },
  async droppupil(id){
    const s = C.slots.find(x => x.pid===id); if (s) await dropBooking(s); const was = person(id).guardians;
    for (const h of C.helpers.filter(h => h.pid===id)) { const b = db.batch(); b.delete(db.doc('helpers/'+h.id)); if (C.projects.some(x => x.id===h.proj)) b.update(db.doc('projects/'+h.proj), {got:inc(-1)}); await b.commit(); }
    for (const sub of ['days','notes','home']) for (const d of await list(db.collection(`pupils/${id}/${sub}`))) await db.doc(`pupils/${id}/${sub}/${d.id}`).delete();
    for (const x of [...await list(db.collection('absences').where('pid','==',id)).then(r => r.map(d => 'absences/'+d.id)), ...await list(db.collection('bookings').where('pid','==',id)).then(r => r.map(d => 'bookings/'+d.id)), ...await list(db.collection('slots').where('pid','==',id)).then(r => r.map(d => 'slots/'+d.id)), 'fees/'+id, 'ideas/'+id, 'pupils/'+id]) await db.doc(x).delete();
    await leftFamily(was);
    $('#dlg').close(); await L.office(); toast('The record is deleted.');
  },
};
const A = {
  mlang(v){ U.mlang = v; }, lang(v){ I18N.set(v); if (NEEDS[page]?.()===false) return 0; }, area(v){ U.area = v; }, month(v){ U.month = +v; }, more(){ U.more = !U.more; }, login(v){ U.login = v; }, retry(){ route(); return 0; },
  learn(v){ U.learn = v; if (v==='quiz') { U.quiz = null; U.score = [0,0]; } }, letter(v){ U.letter = +v; }, surah(v){ U.surah = +v; U.hide = U.hide ? [] : null; }, hide(){ U.hide = U.hide ? null : []; }, reveal(v){ U.hide.push(+v); },
  answer(v){ const q = U.quiz; if (q.p!=null) return; q.p = +v; U.score[1]++; if (q.p===q.a) U.score[0]++; }, nextq(){ U.quiz = null; },
  as(v,n){ auth.as(v,n); return 0; }, visit(v,m){ U.jump = true; U.after = ''; U.ft = m||'tonight'; U.idea = U.plant = ''; U.tabsmore = U.allplants = U.share = false; U.tab = 'register'; U.otab = 'overview'; auth.as(v,''); return 0; }, async out(){ $('#dlg').close(); await auth.signOut(); return 0; },
  async verified(){ await auth.currentUser.reload(); if (!auth.currentUser.emailVerified) return toast('Not confirmed yet. Open the link in the email first.'); await auth.currentUser.getIdToken(true); await signedIn(auth.currentUser); return 0; },
  async resend(){ await auth.currentUser.sendEmailVerification(); toast('Sent again.'); },
  async sure(v){ if (U.sure!==v) { U.sure = v; if ($('#dlg').open) { const b = $('#dlg [data-act=sure]'); if (b) b.textContent = 'Tap again to confirm'; return 0; } return; } U.sure = ''; const i = v.indexOf('|'); await SURE[v.slice(0,i)](v.slice(i+1)); },
  ft(v){ U.ft = v; scrollTo(0,0); }, cert(v,m){ certificate(person(v), +m); return 0; }, openreport(v){ const p = person(v); sheet(`<p class="small">${esc(SITE.name)}, ${nice(TODAY(),{day:'numeric',month:'long',year:'numeric'})}</p>${report(p)}<h3>Attendance: ${pct(p)}</h3>${dots(p)}`, 'Report'); return 0; }, print(){ window.print(); return 0; },
  absday(v){ U.absday = v; }, async absent(v){ await sendAbs(v); toast('Sent. The teacher sees it on the register.'); }, async unabsent(){ await db.doc(`absences/${U.absday||TODAY()}_${kid().id}`).delete(); await loadKid(); toast('Taken back.'); },
  async install(){ install.prompt(); await install.userChoice; install = null; U.noinstall = true; },
  adding(){ U.adding = !U.adding; }, async kid(v){ U.kid = v; U.plant = ''; clearDraft(''); await loadKid(); },
  async prac(v){ const p = kid(), h = C.kid.home.find(x => x.date===TODAY()) || {date:TODAY(), done:[]}, done = h.done.includes(+v) ? h.done.filter(x => x!==+v) : [...h.done, +v]; await db.doc(`pupils/${p.id}/home/${TODAY()}`).set({date:TODAY(), done}); C.kid.home = [...C.kid.home.filter(x => x.date!==TODAY()), {date:TODAY(), done}]; },
  async book(v){ const p = kid(); try { await writeBooking(p, +v, val('b-note').trim()); clearDraft('b-'); toast('Booked, insha\'Allah.'); } catch (e) { if (e.code!=='permission-denied') throw e; toast('That time has just been taken. Please pick another.'); } await loadEve(); await loadKid(); },
  copyticket(){ const p = kid(), s = C.slots.find(x => x.pid===p.id), c = cls(p.cls); return copy(lines(`Parents' evening, ${SITE.name}\n${nice(E().date)}, ${slotTime(s.n)}\n${c.teacher}, ${c.room}\nYour number: ${code(s)}`)); },
  ics(){ const p = kid(), s = C.slots.find(x => x.pid===p.id), c = cls(p.cls), day = E().date.replace(/-/g,''), t = n => slotTime(n).replace(':','').padStart(4,'0'), x = q => String(q).replace(/([,;\\])/g,'\\$1'); return saveFile('parents-evening.ics', ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Madrasa//EN','BEGIN:VEVENT',`UID:${s.id}@madrasa`,`DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g,'')}`,`DTSTART;TZID=Europe/London:${day}T${t(s.n)}00`,`DTEND;TZID=Europe/London:${day}T${t(s.n+1)}00`,`SUMMARY:${x(`Parents' evening with ${c.teacher}`)}`,`LOCATION:${x(`${SITE.name}, ${c.room}`)}`,`DESCRIPTION:Your number is ${code(s)}`,'END:VEVENT','END:VCALENDAR',''].join('\r\n')); },
  copyreport(v){ return copy(lines(reportText(person(v))), 'Copied. Paste it into WhatsApp or an email.').then(() => 0); }, savereport(v){ return saveFile('report.txt', lines(reportText(person(v)))).then(() => 0); }, copymsg(v){ return copy(v); },
  async tcls(v){ U.cls = v; clearDraft(''); await L.class(); }, tab(v){ U.tab = v; U.tabsmore = false; clearDraft(''); }, async tp(v){ U.tp = v; U.plant = ''; clearDraft(''); await loadPupil(tp()); }, async write(v){ U.tp = v; U.tab = 'growth'; await loadPupil(tp()); },
  async mark(v,m){ const p = C.ps.find(x => x.id===v); await saveDay(p, {...day(p), m, sent:false}); },
  async allhere(){ const off = p => C.abs.some(a => a.pid===p.id && ['Sick','Away'].includes(a.why)); await Promise.all(C.ps.filter(p => !day(p).m).map(p => saveDay(p, {...day(p), m:off(p)?'A':'P', sent:false}))); toast('Done. Children with a sick or away note are marked absent.'); },
  async share(){ const ps = C.ps.filter(p => day(p).m && !day(p).sent); await Promise.all(ps.map(p => { const d = day(p); return saveDay(p, {...d, lesson:d.lesson||lessonOf(p)||C.lastLesson?.lesson||'', hw:d.hw||homeOfQ(p)||C.lastLesson?.hw||'', sent:true}); })); toast(`Shared with ${ps.length} famil${ps.length>1?'ies':'y'}. They see it when they sign in.`); },
  rate(v){ return keep({rate:v}); }, merit(v){ return keep({merit:Math.max(0, Math.min(5, (day(tp()).merit||0) + +v))}); }, phrase(v){ draft['l-note'] = `${val('l-note',day(tp()).note)} ${v}`.trim(); }, copyday(){ const p = tp(); return copy(update(p, typed(day(p)), U.mlang), 'Copied. Paste it into WhatsApp.'); },
  async leaf(v,m){ const p = tp(), n = Math.max(0, Math.min(12, sk(p,v) + +m)); if (n===sk(p,v)) return; const skills = {...Object.fromEntries(AREAS.map(a => [a.k, sk(p,a.k)])), [v]:n}; await db.doc('pupils/'+p.id).update({skills, ['hist.'+MONTH()]:skills}); p.skills = skills; (p.hist ||= {})[MONTH()] = skills; U.area = v; },
  async toquran(v){ U.tp = v; U.tab = 'quran'; await loadPupil(tp()); },
  async heard(v,m){
    const p = tp(), q = Q(p), T0 = TODAY(), x = v==='known' ? {s:+m, a:1, b:q.known[m].to} : q.now[v], old = q.known[x.s];
    q.known[x.s] = {to:Math.max(old?.to||0, x.b), st:'strong', on:T0, got:v==='fresh'||!old ? T0 : old.got, lv:v==='fresh'||!old ? 0 : left(old)<=0 ? Math.min(4, stage(old)+1) : stage(old)};
    if (v==='fresh') { q.now.heard = x; q.now.fresh = following(x); }
    if (v==='recent'||v==='old') q.now[v] = plan(q)[v];
    q.now.date = T0; await saveQ(p,q); toast(v==='fresh' ? 'Well done. The next portion is set.' : 'Saved.');
  },
  async again(v){ const p = tp(), q = Q(p), x = q.now[v]; if (v==='fresh') q.now.heard = null; else if (q.known[x.s]) q.known[x.s] = {...q.known[x.s], st:'weak', on:TODAY(), lv:0}; q.now.date = TODAY(); await saveQ(p,q); toast('Kept for another day.'); },
  async weak(v){ const p = tp(), q = Q(p), k = q.known[v]; q.known[v] = {...k, st:'weak', on:TODAY(), lv:0}; await saveQ(p,q); toast('Back to the start. Hear it again tomorrow.'); }, plant(v){ U.plant = U.plant===v ? '' : v; },
  planq(){ const q = Q(tp()), x = plan(q); ['recent','old'].forEach(k => { draft[`k-${k}-s`] = x[k]?.s||''; draft[`k-${k}-a`] = 1; draft[`k-${k}-b`] = x[k]?.b||''; }); toast(x.recent ? 'Suggested from what was heard longest ago. Save to use it.' : 'Add what they already know first.'); },
  useadvice(v){ draft['w-adv'] = v; },
  async arrived(v){ await db.doc('slots/'+v).update({st:'here'}); await loadEve(); },
  async callnext(v){ const ss = ordered(v), now = ss.find(s => s.st==='seeing'), nx = ss.find(s => s.st==='here'), b = db.batch(); if (now) b.update(db.doc('slots/'+now.id), {st:'done'}); if (nx) b.update(db.doc('slots/'+nx.id), {st:'seeing'}); await b.commit(); await loadEve(); toast(nx?`${code(nx)} is on the waiting room screen.`:'Meeting finished.'); },
  otab(v){ U.otab = v; U.tabsmore = false; clearDraft(''); }, notice(v){ U.notice = v; clearDraft('o-'); }, ebp(v){ U.eb = v; draft['eb-p'] = v; },
  async bookfor(v,pid){ await writeBooking(person(pid), +v, ''); U.eb = ''; delete draft['eb-p']; await L.office(); toast('Booked.'); },
  async accept(v){ const a = C.apps.find(x => x.id===v), c = val('pl-'+v, guess(a)), b = db.batch(); b.set(db.collection('pupils').doc(), newPupil({name:a.name, dob:a.dob, cls:c, guardians:[mail(a.email)], phone:a.phone, emergency:a.emergency, need:a.need, walk:a.walk, photo:a.photo})); b.set(db.doc('families/'+mail(a.email)), {ok:true}); b.delete(db.doc('applications/'+v)); await b.commit(); await L.office(); toast(`${a.name} joins ${cls(c).name}.`); },
  async wait(v){ await db.doc('applications/'+v).update({st:'waiting'}); await L.office(); },
  async open(v){ clearDraft(''); const p = person(v); await loadPupil(p); pupilDialog(p); return 0; }, close(){ $('#dlg').close(); return 0; },
  async fee(v,pid){ await (v ? db.doc('fees/'+pid).set({st:v}) : db.doc('fees/'+pid).delete()); C.fees[pid] = v; },
  copynotice(){ const n = NOTICES.find(x => x.id===U.notice); return copy(Object.keys(LANGS).map(k => val('o-'+k,n[k])).filter(Boolean).join('\n\n')); },
  async backup(){ const out = {saved:new Date().toISOString()}; for (const c of ['classes','settings','staff','pupils','applications','absences','fees','notices','bookings','slots','families','ideas','projects','helpers']) out[c] = await list(db.collection(c)); for (const p of out.pupils) for (const s of ['days','notes','home']) p[s] = await list(db.collection(`pupils/${p.id}/${s}`)); await saveFile(`madrasa-backup-${TODAY()}.json`, JSON.stringify(out,null,1)); },
  pal(v){ SITE.palette = v; },
  tabsmore(){ U.tabsmore = !U.tabsmore; if (!U.tabsmore) { U.tab = 'register'; U.otab = 'overview'; clearDraft(''); } }, allplants(){ U.allplants = !U.allplants; }, share1(){ U.share = !U.share; clearDraft('i-'); },
  starter(v){ const [t,w,st,n] = STARTERS[v].map((x,i) => i===2 ? x.map(y => tr(y)) : typeof x==='string' ? tr(x) : x); draft['i-title'] = t; draft['i-why'] = w; draft['i-steps'] = st.join('\n'); draft['i-need'] = n; },
  idea(v){ U.idea = v; clearDraft('i-'); clearDraft('j-'); },
  async join(v){ const p = kid(), x = C.projects.find(y => y.id===v), b = db.batch(); b.set(db.doc(`helpers/${v}_${p.id}`), helperOf(p,v,x.cls,false)); b.update(db.doc('projects/'+v), {got:x.got+1, last:p.id}); try { await b.commit(); toast('JazakAllahu khayran. Your place is saved.'); } catch (e) { if (e.code!=='permission-denied') throw e; toast('Someone joined at the same moment. Please try again.'); } await loadProjects(p); },
  async leave(v){ const p = kid(), x = C.projects.find(y => y.id===v), b = db.batch(); b.delete(db.doc(`helpers/${v}_${p.id}`)); b.update(db.doc('projects/'+v), {got:x.got-1, last:p.id}); try { await b.commit(); } catch (e) { if (e.code!=='permission-denied') throw e; toast('Someone joined at the same moment. Please try again.'); } await loadProjects(p); },
  async step(v,m){ const p = kid(), x = C.projects.find(y => y.id===v), done = (x.done||[]).includes(+m) ? x.done.filter(i => i!==+m) : [...(x.done||[]), +m]; await db.doc('projects/'+v).update({done, last:p.id}); x.done = done; },
  async unhelp(v){ const h = C.helpers.find(x => x.id===v), b = db.batch(); b.delete(db.doc('helpers/'+v)); b.update(db.doc('projects/'+h.proj), {got:inc(-1)}); await b.commit(); U.openp = h.proj; await reload(); },
};
const sendAbs = async (why, note='') => { const p = kid(), date = U.absday||TODAY(); await db.doc(`absences/${date}_${p.id}`).set({pid:p.id, cls:p.cls, by:me.uid, date, why, note}); clearDraft('ab-'); await loadKid(); };
const saveQ = async (p, q) => { await db.doc('pupils/'+p.id).update({quran:q}); p.quran = q; clearDraft('k-'); };
// families/{email} marks who has a child here, so the rules can keep project plans away from strangers who only made an account.
const leftFamily = async gs => { for (const e of gs) if (!(await list(db.collection('pupils').where('guardians','array-contains',e))).length) await db.doc('families/'+e).delete(); };
const newPupil = o => ({phone:'', emergency:'', need:'', walk:false, photo:false, skills:Object.fromEntries(AREAS.map(a => [a.k,0])), hist:{}, merits:0, att:{}, quran:{now:{}, known:{}}, good:'', work:'', advice:'', ...o});
const isMail = s => /^[^\s@,\/]+@[^\s@,\/]+\.[^\s@,\/]+$/.test(s) || (DEMO && /@demo$/.test(s));
const isDate = s => /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(new Date(s)) && s < TODAY() && s > '1950';
const F = {
  async signin(){ const e = mail($('#g-email').value), p = $('#g-pass').value; if (!e||!p) return $('#g-err').textContent = 'Please type your email and password.'; await auth.setPersistence(val('g-keep',false)?'local':'session'); await auth.signInWithEmailAndPassword(e,p); },
  async signup(){ const n = $('#g-name').value.trim(), e = mail($('#g-email').value), p = $('#g-pass').value; if (!n||!e) return $('#g-err').textContent = 'Please fill in every box.'; if (p.length<10) return $('#g-err').textContent = 'Please use at least 10 characters.'; await auth.setPersistence('session'); const c = await auth.createUserWithEmailAndPassword(e,p); await c.user.updateProfile({displayName:n}); await c.user.sendEmailVerification(); V.login(); },
  async forgot(){ const e = mail($('#g-email').value); if (!e) return $('#g-err').textContent = 'Please type your email.'; await auth.sendPasswordResetEmail(e).catch(x => { if (x.code!=='auth/user-not-found') throw x; }); U.login = 'in'; draw(); toast('If that email has an account, a link is on its way.'); },
  async apply(){
    const g = k => String(val(k)).trim(), err = $('#r-err'), name = g('r-child'), parent = String(val('r-parent', me.name.includes('@')?'':me.name)).trim(), dob = g('r-dob');
    if (!name||!parent||!g('r-phone')||!g('r-em')) return err.textContent = 'Please fill in every box that is not marked optional.';
    if (!isDate(dob)) return err.textContent = 'Please check the date of birth.'; if (age({dob})<6) return err.textContent = 'The madrasa starts at age 6.';
    if (!val('r-ok',false)) return err.textContent = 'Please tick the last box so we may keep these details.';
    await db.collection('applications').add({uid:me.uid, email:me.email, st:'new', at:Date.now(), name, dob, group:val('r-group','girls'), level:val('r-level',LEVELS[0]), parent, phone:g('r-phone'), emergency:g('r-em'), need:g('r-need'), walk:!!val('r-walk',false), photo:!!val('r-photo',false)});
    clearDraft('r-'); U.adding = false; await L.family(); draw(); scrollTo(0,0); toast(`${name.split(' ')[0]}'s registration is sent.`);
  },
  async idea(){ const p = kid(), d = ideaData(C.kid.idea?.st==='back'?C.kid.idea:{}); if (!d.title||!d.why||!d.steps.length) return $('#i-err').textContent = 'Please write the idea, who it helps and at least one step.'; await db.doc('ideas/'+p.id).set({...d, cls:p.cls, st:'new', reply:'', at:Date.now()}); clearDraft('i-'); U.share = false; await loadProjects(p); draw(); toast('Sent to the teacher, masha\'Allah.'); },
  async sendback(v){ const reply = val('v-'+v).trim(); if (!reply) return toast('Write what would make it better.'); await db.doc('ideas/'+v).update({st:'back', reply}); clearDraft('v-'); await reload(); draw(); toast('Sent back. The family can change it and send it again.'); },
  async approve(v){
    const own = v==='own', pid = own ? val('i-pid') : v, p = person(pid), i = own ? {} : C.ideas.find(x => x.pid===v), d = ideaData(i), err = $('#j-err'), g = k => String(val('j-'+k)).trim();
    if (!p) return err.textContent = 'Choose the pupil who leads it.'; if (!d.title||!d.why||!d.steps.length) return err.textContent = 'Please write the idea, who it helps and at least one step.';
    if (!g('date')||g('date')<TODAY()||!g('place')||!g('adult')) return err.textContent = 'Please add a date to come, the place and the adult in charge.'; if (!val('j-safe1',false)||!val('j-safe2',false)) return err.textContent = 'Please tick both safety boxes first.';
    const r = db.collection('projects').doc(), b = db.batch(); b.set(r, {...d, cls:p.cls, all:!!g('all'), date:g('date'), time:g('time'), place:g('place'), adult:g('adult'), st:'open', got:1, done:[], last:'', result:'', at:Date.now()}); b.set(db.doc(`helpers/${r.id}_${pid}`), helperOf(p,r.id,p.cls,true)); if (!own) b.update(db.doc('ideas/'+pid), {st:'ok'}); await b.commit();
    U.idea = ''; clearDraft('i-'); clearDraft('j-'); await reload(); draw(); toast('Approved. Families can join now.');
  },
  async finish(v){ const result = val('z-'+v).trim(); if (!result) return toast('Write one line about what the pupils did.'); await db.doc('projects/'+v).update({st:'done', result}); clearDraft('z-'); await reload(); draw(); toast('Alhamdulillah. Families can read about it now.'); },
  async absnote(){ const d = U.absday||TODAY(); await sendAbs(C.kid.abs[d].why, val('ab-note').trim()); draw(); toast('Saved.'); },
  async contact(){ const p = kid(), d = contactData(p); const b = db.batch(); b.update(db.doc('pupils/'+p.id), d); Object.keys(C.kid.help).filter(id => C.projects.find(x => x.id===id)?.st==='open').forEach(id => b.update(db.doc(`helpers/${id}_${p.id}`), {need:d.need, contact:helperOf({...p,...d}).contact})); await b.commit(); Object.assign(p,d); clearDraft('c-'); draw(); toast('Saved.'); },
  async lesson(){ await keep({}); draw(); toast(day(tp()).m ? 'Saved. Share it when class is finished.' : 'Saved. Mark attendance before you share it.'); },
  async growth(){ const p = tp(), d = {good:val('w-good',p.good||'').trim(), work:val('w-work',p.work||'').trim(), advice:val('w-adv',advice(p)).trim()}; await db.doc('pupils/'+p.id).update(d); Object.assign(p,d); clearDraft('w-'); draw(); toast('Saved. The family can see it now.'); },
  async quran(){
    const p = tp(), q = Q(p), err = $('#k-err2');
    for (const [k,t] of NOW) { const n = +val(`k-${k}-s`, q.now[k]?.s||''); if (!n) { q.now[k] = null; continue; } const max = su(n)[1], a = +val(`k-${k}-a`, q.now[k]?.a||1)||1, b = +val(`k-${k}-b`, q.now[k]?.b||'')||max; if (a<1||b<a||b>max) return err.textContent = `${su(n)[0]} has ${max} ayahs. Please check the numbers.`; q.now[k] = {s:n, a, b}; }
    q.now.date = TODAY(); await saveQ(p,q); draw(); toast('Saved. The family can see it now.');
  },
  async knows(){ const n = +val('kn-s'), b = +val('kn-b'); if (!n) return toast('Choose a surah.'); if (b>su(n)[1]) return toast(`${su(n)[0]} has ${su(n)[1]} ayahs.`); const p = tp(), q = Q(p); for (let s=n; s<=(val('kn-all',false)?114:n); s++) q.known[s] ||= {to:s===n&&b?b:su(s)[1], st:'strong', on:TODAY(), got:'2000-01-01', lv:2+s%3}; // spread out, so they are not all due on one day
     if (q.known[n] && b) q.known[n].to = b; clearDraft('kn-'); await saveQ(p,q); draw(); toast('Saved.'); },
  async note(){ const p = tp(), text = val('n-text').trim(); if (!text) return; await db.collection(`pupils/${p.id}/notes`).add({text, by:me.email, name:me.staff?.name||me.name, at:Date.now()}); clearDraft('n-'); await loadPupil(p); draw(); },
  async bulk(){
    const rows = val('k-rows').split('\n').map(r => r.split(/[,\t]/).map(x => x.trim())).filter(r => r[0]), err = $('#k-err');
    const bad = rows.findIndex(r => !isDate(r[1]||'') || (r[2] && !isMail(mail(r[2])))); if (!rows.length) return err.textContent = 'Type at least one child.'; if (bad>=0) return err.textContent = `Line ${bad+1} needs a date like 2016-05-21 and a correct email.`;
    const c = val('k-cls', C.classes[0].id); for (let i=0;i<rows.length;i+=20) { const b = db.batch(); rows.slice(i,i+20).forEach(r => { b.set(db.collection('pupils').doc(), newPupil({name:r[0], dob:r[1], cls:c, guardians:r[2]?[mail(r[2])]:[], phone:r[3]||''})); if (r[2]) b.set(db.doc('families/'+mail(r[2])), {ok:true}); }); await b.commit(); }
    clearDraft('k-'); await L.office(); draw(); toast(`${rows.length} added.`);
  },
  async class(v){ const k = 'x-'+v+'-', c = v==='new' ? {} : cls(v), g = f => String(val(k+f, c[f]||'')).trim(); if (!g('name')) return toast('Give the class a name.'); const d = {name:g('name'), ages:g('ages'), teacher:g('teacher'), room:g('room'), time:g('time'), learn:g('learn'), code:(g('code')||g('name')[0]).toUpperCase(), order:c.order??C.classes.length}; await (v==='new' ? db.collection('classes').doc() : db.doc('classes/'+v)).set(d); clearDraft(k); C.based = false; await base(); draw(); toast('Saved.'); },
  async staff(v){ const k = 'q-'+v+'-', s = v==='new' ? {classes:[]} : C.staff.find(x => x.id===v), e = v==='new' ? mail(val(k+'email')) : v, name = val(k+'name', s.name||'').trim(); if (!name || !isMail(e)) return toast('Please add a name and a correct email.'); await db.doc('staff/'+e).set({name, role:val(k+'role',s.role||'teacher'), cp:val(k+'cp',s.cp||''), pvg:!!val(k+'pvg',!!s.pvg), aid:!!val(k+'aid',!!s.aid), classes:C.classes.filter(c => val(k+'c-'+c.id, s.classes.includes(c.id))).map(c => c.id)}); clearDraft(k); await L.office(); draw(); toast(v==='new'?`Saved. Ask ${name} to create an account with ${e}.`:'Saved.'); },
  async notice(){ const n = NOTICES.find(x => x.id===U.notice), d = {at:Date.now()}; Object.keys(LANGS).forEach(k => d[k] = val('o-'+k,n[k]).trim()); if (!d.en) return toast('Please write the English message.'); await db.collection('notices').add(d); clearDraft('o-'); await L.office(); draw(); toast('Every parent sees it when they sign in.'); },
  async evening(){ const e = E()||{}, date = val('e-date',e.date||''), d = {date, start:val('e-start',e.start||'17:00'), mins:Math.max(5,+val('e-mins',e.mins||10)||10), count:Math.min(60,Math.max(1,+val('e-count',e.count||12)||12)), open:!!val('e-open',!!e.open)}; if (!/^\d{4}-\d\d-\d\d$/.test(date)) return toast('Please choose a date.'); await db.doc('settings/evening').set(d); clearDraft('e-'); await L.office(); draw(); toast('Saved.'); },
  async prayers(){ const pr = C.site.prayers||{}, prayers = Object.fromEntries(['Fajr','Zuhr','Asr','Maghrib','Isha'].map(n => [n, val('y-'+n,pr[n]||'').trim()])); await db.doc('settings/site').set({prayers, updated:TODAY()}); C.based = false; await base(); clearDraft('y-'); draw(); toast('Saved.'); },
  async pupil(v){ const p = person(v), g = val('u-guard',p.guardians.join(', ')).split(',').map(mail).filter(Boolean), err = $('#u-err'), dob = val('u-dob',p.dob), name = val('u-name',p.name).trim(), c = val('u-cls',p.cls); if (!name||!isDate(dob)) return err.textContent = 'Please check the name and date of birth.'; if (g.some(x => !isMail(x))) return err.textContent = 'Please check the parent emails.'; if (c!==p.cls) { const s = C.slots.find(x => x.pid===v); if (s) await dropBooking(s); } const d = {name, dob, cls:c, guardians:g, ...contactData(p)}, b = db.batch(); b.update(db.doc('pupils/'+v), d); g.forEach(x => b.set(db.doc('families/'+x), {ok:true})); C.helpers.filter(h => h.pid===v).forEach(h => b.update(db.doc('helpers/'+h.id), {need:d.need, contact:helperOf({...p,...d}).contact, child:name})); if (c!==p.cls && C.ideas.some(i => i.pid===v)) b.update(db.doc('ideas/'+v), {cls:c}); await b.commit(); await leftFamily(p.guardians.filter(x => !g.includes(x))); clearDraft('u-'); clearDraft('c-'); $('#dlg').close(); await L.office(); draw(); toast('Saved.'); },
  setup(){ SITE.name = val('s-name',SITE.name).trim()||NAME0; SITE.place = val('s-place',SITE.place).trim()||PLACE0; go('home'); },
};
let busy = false;
async function run(f){ if (busy) return; busy = true; document.body.classList.add('busy'); try { return await f(); } catch (e) { console.error(e); const g = $('#g-err'); if (g && page==='login') g.textContent = why(e); else toast(why(e)); return 0; } finally { busy = false; document.body.classList.remove('busy'); } }
// An action returns 0 when it has already drawn what it needs.
document.addEventListener('click', async e => { const b = e.target.closest('[data-act]'); if (!b || b.disabled || b.tagName==='SELECT') return; if (b.tagName==='A') e.preventDefault(); $('#toast').textContent = ''; if (await run(() => A[b.dataset.act](b.dataset.v, b.dataset.m)) !== 0) draw(); });
document.addEventListener('change', async e => { const t = e.target; if (t.dataset.act && t.tagName==='SELECT' && await run(() => A[t.dataset.act](t.value, t.dataset.m)) !== 0) draw(); });
document.addEventListener('input', e => { const t = e.target; if (!('d' in t.dataset) || t.type==='password') return; draft[t.id] = t.type==='checkbox' ? t.checked : t.value; if (t.id==='find') found(); if (t.id.startsWith('l-')) { const p = tp(); $('#preview').innerHTML = bubble(update(p,typed(day(p)),U.mlang),U.mlang); } });
document.addEventListener('submit', e => { const f = e.target.dataset.form; if (f) { e.preventDefault(); run(() => F[f](e.target.dataset.v)); } });
addEventListener('hashchange', route);

/* Staff pages hold children's details, so a forgotten screen signs itself out. The waiting room screen stays on. */
let install = null; const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); install = e; if (page==='family') draw(); });
const installCard = () => standalone || U.noinstall ? '' : `<div class="panel"><h2>Keep it on your phone</h2>${DEMO?'<p>On the real site, parents can add an icon to their home screen here and it opens like an app.</p>':install?'<p>Add an icon to your home screen and open it like an app.</p><button data-act="install">Add to home screen</button>':'<p>iPhone: tap Share, then Add to Home Screen. Android: tap the menu, then Add to Home screen.</p>'}</div>`;
let last = Date.now(); ['pointerdown','keydown'].forEach(x => addEventListener(x, () => last = Date.now(), true));
setInterval(() => { if (!DEMO && me?.staff && page!=='screen' && Date.now()-last > 30*6e4) auth.signOut(); }, 6e4);

async function signedIn(u){
  try { await whoami(u); } catch (e) { me = null; toast(why(e)); }
  C = {classes:C.classes, site:C.site, based:C.based}; clearDraft(''); U.login = 'in'; U.adding = false; U.kid = U.tp = U.cls = '';
  if (u && me) { const to = U.after && NEEDS[U.after]?.() ? U.after : homeOf(); U.after = ''; if (['login'].includes(location.hash.slice(1)) || page==='login' || U.jump) { U.jump = false; go(to); return; } }
  else if (u && !u.emailVerified) { go('login'); return; }
  else if (NEEDS[page]) { go('home'); return; }
  route();
}
scene(); chrome();
auth.onAuthStateChanged(signedIn);
}
