// Demo mode only. A small in-memory stand-in for Firebase with made-up people, so the site can be tried before it is set up.
const DEMO = !SITE.firebase.apiKey;
if (DEMO) {
  const store = new Map(), watchers = new Set();
  const copy = v => v === undefined ? v : structuredClone(v);
  const snap = (path, d) => ({id: path.split('/').pop(), exists: d !== undefined, data: () => copy(d), ref: ref(path)});
  const apply = (path, patch) => {
    const d = copy(store.get(path)); if (!d) throw Object.assign(new Error('Not found'), {code:'not-found'});
    for (const [k,v] of Object.entries(patch)) { const parts = k.split('.'); let o = d; while (parts.length>1) { const p = parts.shift(); o = o[p] ||= {}; } o[parts[0]] = v && v.__inc !== undefined ? (o[parts[0]]||0)+v.__inc : copy(v); }
    store.set(path, d);
  };
  const ping = () => watchers.forEach(f => f());
  const ref = path => ({ id: path.split('/').pop(), path, get: async () => snap(path, store.get(path)), set: async (d,o) => { store.set(path, o?.merge ? {...store.get(path), ...copy(d)} : copy(d)); ping(); }, update: async d => { apply(path,d); ping(); }, delete: async () => { store.delete(path); ping(); }, collection: n => col(`${path}/${n}`) });
  const OPS = {'==':(a,b) => a===b, '>=':(a,b) => a>=b, 'array-contains':(a,b) => (a||[]).includes(b)};
  const col = (path, ws=[]) => {
    const read = () => { const n = path.split('/').length+1, docs = [...store].filter(([k,d]) => k.startsWith(path+'/') && k.split('/').length===n && ws.every(([f,o,v]) => OPS[o](d[f],v))).map(([k,d]) => snap(k,d)); return {docs, empty: !docs.length, size: docs.length}; };
    return { where: (...w) => col(path, [...ws, w]), get: async () => read(), doc: id => ref(`${path}/${id || Math.random().toString(36).slice(2,14)}`), add: async d => { const r = ref(`${path}/${Math.random().toString(36).slice(2,14)}`); await r.set(d); return r; }, onSnapshot: f => { const g = () => f(read()); watchers.add(g); g(); return () => watchers.delete(g); } };
  };
  const db = { collection: p => col(p), doc: ref, batch: () => { const q = []; return { set: (r,d,o) => q.push(() => r.set(d,o)), update: (r,d) => q.push(() => r.update(d)), delete: r => q.push(() => r.delete()), commit: async () => { for (const f of q) await f(); } }; } };
  let cb = () => {}; const auth = { currentUser: null, onAuthStateChanged: f => { cb = f; f(null); }, signOut: async () => { auth.currentUser = null; cb(null); }, as: (email, displayName) => { auth.currentUser = {uid:email, email, displayName, emailVerified:true}; cb(auth.currentUser); } };
  window.firebase = { initializeApp(){}, auth: () => auth, firestore: Object.assign(() => db, {FieldValue:{increment: n => ({__inc:n})}}) };

  /* made-up people */
  const iso = d => new Intl.DateTimeFormat('en-CA', {timeZone:'Europe/London'}).format(d), today = new Date(), days = [];
  for (let d = new Date(today); days.length<20;) { d = new Date(d.getTime()-864e5); if (d.getDay()%6) days.unshift(iso(d)); }
  const months = [3,2,1,0].map(n => iso(new Date(today.getFullYear(), today.getMonth()-n, 1, 12)).slice(0,7));
  const eve = iso(new Date(today.getTime()+21*864e5));
  let s = 7; const rnd = () => (s = s*16807%2147483647)/2147483647;
  const cl = [['qaida','Qaida','6 to 7','Ustadha Khadija','Room 1','Arabic letters, joining sounds, first duas','Q'],['reading',"Qur'an reading",'8 to 9','Ustadh Bilal','Room 2','Reading from the mushaf, wudu and salah','R'],['juz','Juz Amma','9 to 11','Ustadha Safiyya','Room 3','Short surahs by heart, tajweed, seerah','J'],['hifz','Hifz','10 to 14','Ustadh Hamza','Room 4','Daily new, recent and long revision','H']];
  const names = {qaida:['Maryam Siddiq','Ibrahim Noor','Hafsa Karim','Zayd Malik','Aisha Rahimi','Musa Aziz'],reading:['Hamza Farooq','Ruqayyah Ali','Adam Hassan','Khadijah Mirza','Yahya Osman','Zaynab Shah'],juz:['Yusuf Siddiq','Fatimah Iqbal','Idris Rahman','Salma Haidari','Bilal Chaudhry','Noor Abdi'],hifz:['Abdullah Qureshi','Safa Mahmood','Ismail Popal','Hana Saleem','Anas Butt','Amina Warsame']};
  const put = (p,d) => store.set(p,d), back = n => iso(new Date(today.getTime()-n*864e5));
  const quranOf = (id,i) => { if (id==='qaida') return {now:{fresh:{s:1,a:1,b:3},date:back(1)}, known:{}}; const from = {reading:109,juz:91,hifz:78}[id]-i, known = {1:{to:7,st:'strong',on:back(6),got:back(300)}}; for (let n=from; n<=114; n++) { const g = (n-from)*6+4, lv = g<8?1:g<14?2:g<26?3:4, z = (n*7+i*5)%11, slip = z===4; known[n] = {to:SURAH_INDEX[n-1][1], st:slip?'weak':'strong', lv:slip?0:lv, on:back(Math.min(g, slip?1:z===7&&lv===4?50:z===1||z===9?[0,3,8,15,32][lv]:n%[1,2,6,12,24][lv])), got:back(g)}; } const w = n => ({s:n,a:1,b:SURAH_INDEX[n-1][1]}); return {now:{fresh:{s:from-1,a:1,b:Math.min(5,SURAH_INDEX[from-2][1])}, recent:w(from), old:w(from+6>114?114:from+6), date:back(1)}, known}; };
  put('settings/site', {prayers:{Fajr:'7:30',Zuhr:'1:00',Asr:'2:15',Maghrib:'3:52',Isha:'7:30'}, updated:'2026-12-22'});
  put('settings/evening', {date:eve, start:'17:00', count:12, mins:10, open:true});
  put('staff/head@demo', {name:'Head teacher', role:'head', classes:[], pvg:true, cp:iso(today).slice(0,4)-1+'-09-01', aid:true});
  cl.forEach(([id,name,ages,teacher,room,learn,code],ci) => {
    put(`classes/${id}`, {name,ages,teacher,room,learn,code,time:'Mon to Fri, 5pm to 6:30pm',order:ci});
    put(`staff/${id}@demo`, {name:teacher, role:'teacher', classes:[id], pvg:true, cp:ci===3?'2023-09-01':iso(today).slice(0,4)-1+'-09-01', aid:ci%2===0});
    names[id].forEach((n,i) => {
      const hist = {}, cur = {}, mine = n.endsWith('Siddiq'), pid = id+i;
      AREAS.forEach(a => cur[a.k] = 2+Math.floor(rnd()*3)); months.forEach((m,mi) => { if (mi) AREAS.forEach((a,j) => { if (!(mi===3 && (i+j)%7===5)) cur[a.k] = Math.min(12, cur[a.k]+1+Math.floor(rnd()*3)); }); hist[m] = {...cur}; });
      const att = Object.fromEntries(days.map(d => { const r = rnd(); return [d, r<(i===5?.25:.04)?'A': r<(i===4?.4:.1)?'L':'P']; }));
      put(`pupils/${pid}`, {name:n, dob:`${2026-Number(ages.split(' ')[0])-1}-0${1+i}-12`, cls:id, guardians:[mine?'parent@demo':`family${pid}@demo`], phone:'07700 900'+(100+ci*10+i), emergency:'Grandparent, 07700 900555', need:{'Hafsa Karim':'Nut allergy','Adam Hassan':'Asthma, inhaler in bag','Musa Aziz':'New to English, speaks Dari'}[n]||'', walk:false, photo:false, quran:quranOf(id,i), skills:cur, hist, merits:5+Math.floor(rnd()*20), att,
        good:!mine?(i===3?'':['Recites clearly and listens well','Always ready with the lesson','Helps others find their page','Strong memory for new ayahs'][(i+ci)%4]):(ci?'Beautiful voice, remembers new ayahs quickly':'Knows every letter by sight, always kind'), work:!mine?(i===3?'':['Confidence when reading alone','Holding long sounds for the full count','Revising at home between classes'][(i+ci)%3]):(ci?'Slowing down and stopping at the end of each ayah':'Joining sounds without a pause'), advice:mine?(ci?'Ask him to breathe before each new ayah at home.':'Five minutes of joining sounds each night helps more than one long sitting.'):''});
      if (mine) days.slice(-3).forEach((d,k) => put(`pupils/${pid}/days/${d}`, {m:att[d], lesson:ci?`Al-A'la, ayahs ${k*3+1} to ${k*3+3}`:`Qaida page ${12+k}`, rate:['Good','Excellent','Good'][k], hw:ci?'Recite today\'s ayahs without looking':'Read the page aloud three times', merit:1, note:k===2?'Helped a younger pupil today.':'', sent:true}));
      if (i>0 && i<5) { const st = ['','done','seeing','here','booked'][i]; put(`slots/${eve}_${id}_${i-1}`, {ev:eve,cls:id,n:i-1,pid,st}); put(`bookings/${eve}_${pid}`, {ev:eve,cls:id,n:i-1,pid,child:n,note:''}); }
    });
  });
  if (today.getDay()%6) { // two classes have already taken today's register
    const t = iso(today); ['qaida','reading'].forEach(c => names[c].forEach((_,i) => { const m = i===5?'A':i===2?'L':'P'; store.get(`pupils/${c}${i}`).att[t] = m; put(`pupils/${c}${i}/days/${t}`, c==='qaida'?{m, lesson:m==='A'?'':'Qaida page 15', rate:m==='A'?'':'Excellent', hw:'Read the page aloud three times', merit:i?0:1, note:i?'':'Listened well today.', sent:true}:{m, sent:true}); }));
    put(`absences/${t}_reading5`, {pid:'reading5', cls:'reading', by:'x', date:t, why:'Sick', note:''});
  }
  Object.values(names).flat().forEach((n,i) => put('families/'+(n.endsWith('Siddiq')?'parent@demo':`f${i}@demo`), {ok:true}));
  const on = n => iso(new Date(today.getTime()+n*864e5)), proj = (id, lead, who, d) => { const all = [lead,...who]; put('projects/'+id, {st:'open', done:[], last:'', result:'', at:Date.now(), got:all.length, ...d}); all.forEach((pid,i) => { const p = store.get('pupils/'+pid); put(`helpers/${id}_${pid}`, {proj:id, pid, child:p.name, pcls:d.cls, lead:!i, need:p.need, contact:`${p.phone}. ${p.emergency}`}); }); };
  proj('food','reading1',['reading0','reading2','juz2','hifz1','hifz3','qaida2'],{cls:'reading',all:true,title:'Food bank collection',why:'Families who need food this winter',steps:['Ask the food bank what it needs','Make a poster','Collect at the masjid door','Count and deliver the food'],done:[0,1],need:12,date:on(18),time:'11:00',place:'Main hall',adult:'Ustadh Bilal'});
  proj('cards','juz0',['juz1','juz5'],{cls:'juz',all:false,title:'Cards for a care home',why:'Older people who get few visitors',steps:['Phone the care home','Write kind words','Draw the cards','Deliver them together'],done:[0],need:8,date:on(25),time:'17:00',place:'Room 3',adult:'Ustadha Safiyya'});
  proj('litter','hifz0',['hifz2','hifz4','juz0','juz4'],{cls:'hifz',all:true,st:'done',title:'Litter pick',why:'Everyone who walks on our street',steps:['Choose the street','Borrow gloves and bags','Pick for one hour','Weigh what we found'],done:[0,1,2,3],need:15,date:back(20),time:'11:00',place:'Main hall',adult:'Ustadh Hamza',result:'We filled 14 bags, and two neighbours came out to help.'});
  put('ideas/juz3', {cls:'juz',st:'new',reply:'',at:Date.now(),title:'Tea with older neighbours',why:'Neighbours who feel lonely',steps:['Invite the neighbours','Bake at home','Serve tea and listen','Write down one story each'],need:10});
  [1,2,3,5].forEach(n => ['qaida0','juz0'].forEach(p => put(`pupils/${p}/home/${back(n)}`, {date:back(n), done:[0,1]})));
  put('pupils/juz0/notes/n1', {text:'Enjoys helping the younger ones line up for salah.', by:'juz@demo', name:'Ustadha Safiyya', at:Date.now()-3*864e5});
  Object.keys(names).forEach(c => names[c].forEach((_,i) => put(`fees/${c+i}`, {st:i===4?'due':i===2&&c==='qaida'?'waived':'paid'})));
  const {id, name, ...evening} = NOTICES[0]; put('notices/n1', {...evening, at:Date.now()-864e5});
  put('applications/a1', {uid:'x',email:'ilyas.family@demo',st:'new',at:Date.now(),name:'Ilyas Sharif',dob:'2020-03-02',group:'boys',level:'Complete beginner',parent:'Parent of Ilyas',phone:'07700 900201',emergency:'Aunt, 07700 900202',need:'',walk:false,photo:true});
  put('applications/a2', {uid:'y',email:'mina.family@demo',st:'new',at:Date.now(),name:'Mina Stanikzai',dob:'2017-06-10',group:'girls',level:"Reads the Qur'an slowly",parent:'Parent of Mina',phone:'07700 900203',emergency:'Uncle, 07700 900204',need:'Eczema',walk:false,photo:false});
}
