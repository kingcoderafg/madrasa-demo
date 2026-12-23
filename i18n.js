// Translation. Pages are written in English, and this swaps every piece of text for the chosen language.
// The words live in lang.js, one row per phrase. {0} marks a part that changes, such as a name or number.
const LANGS = {en:'English', ur:'اردو', ps:'پښتو', fa:'دری', ar:'العربية'};
const I18N = (() => {
  const order = ['en','ur','ps','fa','ar'], exact = new Map(), patterns = [], missing = new Set(), origText = new WeakMap(), origAttr = new WeakMap();
  const norm = s => s.replace(/\s+/g,' ').trim(), key = s => norm(s).toLowerCase();
  let lang = 'en'; try { const l = localStorage.getItem('lang'); if (LANGS[l]) lang = l; } catch {}
  for (const row of WORDS) {
    if (/\{\d\}/.test(row[0])) patterns.push({row, len:row[0].replace(/\{\d\}/g,'').length, re:new RegExp('^'+row[0].split(/\{\d\}/).map(x => x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join(row[0]==='{0} to {1}' ? '(\\d+)' : '(.+?)')+'$','i')});
    else exact.set(key(row[0]), row);
  }
  const surahs = new Map(SURAH_INDEX.map(([n,,a]) => [key(n), a])), aboutQuran = /ayah|all of it|beginning with/; // children share names with surahs, so these need a reason
  patterns.sort((a,b) => b.len-a.len);
  // Returns the translation, or null when there is none.
  function find(s, l, deep=0, su=false){
    const t = norm(s), row = exact.get(t.toLowerCase()); if (row) return row[order.indexOf(l)] || null;
    if (su && surahs.has(t.toLowerCase())) return surahs.get(t.toLowerCase());
    if (!/[a-z]/i.test(t)) return /\d \d/.test(t) ? `\u2066${t}\u2069` : s; // keeps phone numbers in order inside right-to-left text
    if (deep>5) return null;
    const split = (sep, join) => {
      const parts = t.split(sep); if (parts.length<2) return null;
      const got = parts.map(x => find(x,l,deep+1,su || /^\d+\.$/.test(parts[0]))); if (!got.some((g,i) => g!==null && /[a-z]/i.test(parts[i]))) return null;
      return got.map((g,i) => { if (g===null) missing.add('…'+parts[i]); return g ?? `\u2068${parts[i]}\u2069`; }).join(join);
    };
    // Whole sentences first, so a short pattern never swallows two of them.
    const said = split(/(?<=[.?!])\s+/, ' '); if (said) return said;
    for (const p of patterns) { if (t.endsWith('.') && !p.row[0].endsWith('.')) continue; const m = t.match(p.re); if (m) return p.row[order.indexOf(l)].replace(/\{(\d)\}/g, (_,i) => { const v = m[+i+1]; return find(v,l,deep+1,su || aboutQuran.test(p.row[0])) ?? `\u2068${v}\u2069`; }); }
    if (t.endsWith('.')) { const g = find(t.slice(0,-1), l, deep+1, su); if (g!==null) return g+(l==='ur'?'۔':'.'); }
    return split(/,\s+/, '، ');
  }
  // Text that people typed. Only known phrases are translated, whole, so nobody's words get mixed up.
  function typed(s, l){
    const t = norm(s), row = exact.get(t.toLowerCase()); if (row) return row[order.indexOf(l)]; if (surahs.has(t.toLowerCase())) return surahs.get(t.toLowerCase());
    if (!/[a-z]/i.test(t)) return /\d \d/.test(t) ? `\u2066${t}\u2069` : t;
    const all = (parts, join) => { if (parts.length<2) return null; const g = parts.map(x => typed(x,l)); return g.includes(null) ? null : g.join(join); };
    const said = all(t.split(/(?<=[.?!])\s+/), ' '); if (said) return said;
    if (t.endsWith('.')) { const g = typed(t.slice(0,-1), l); if (g!==null) return g+(l==='ur'?'۔':'.'); }
    for (const p of patterns) { const m = t.match(p.re); if (!m || /^\W*$/.test(p.row[0].replace(/\{\d\}/g,''))) continue; const v = m.slice(1).map(x => typed(x,l)); if (!v.includes(null)) return p.row[order.indexOf(l)].replace(/\{(\d)\}/g, (_,i) => v[i]); }
    return all(t.split(/,\s+/), '، ');
  }
  const free = (s, l=lang) => l==='en' || !s ? s : typed(s,l) ?? s;
  const tr = (s, l=lang) => l==='en' || !s ? s : find(String(s), l) ?? s;
  const lines = (s, l=lang) => l==='en' ? s : s.split('\n').map(x => tr(x,l)).join('\n');
  const skip = el => !el || el.closest('[data-raw],script,style,textarea,[lang=ar]:not(html)');
  function text(n){
    if (!/[a-z]/i.test(origText.get(n) || n.data) || skip(n.parentElement)) return;
    if (!origText.has(n)) origText.set(n, n.data);
    const o = origText.get(n); if (lang==='en') { if (n.data!==o) n.data = o; return; }
    const got = n.parentElement.closest('[data-free]') ? free(o) : find(o, lang, 0, !!n.parentElement.closest('[data-su]')); if (got===null) { missing.add(norm(o)); n.data = o; } else n.data = o.match(/^\s*/)[0] + got + o.match(/\s*$/)[0];
  }
  function attrs(el){ if (el.closest('[data-raw]')) return; for (const a of ['placeholder','aria-label','title','data-l']) if (el.hasAttribute(a)) { const m = origAttr.get(el) || {}; m[a] ??= el.getAttribute(a); origAttr.set(el,m); el.setAttribute(a, tr(m[a])); } }
  function walk(root){
    if (root.nodeType===3) return text(root); if (root.nodeType!==1) return;
    attrs(root); root.querySelectorAll('[placeholder],[aria-label],[title],[data-l]').forEach(attrs);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; while (n = w.nextNode()) text(n);
  }
  const page = () => { document.documentElement.lang = lang==='fa' ? 'fa-AF' : lang; document.documentElement.dir = lang==='en' ? 'ltr' : 'rtl'; };
  new MutationObserver(ms => { if (lang!=='en') for (const m of ms) m.addedNodes.forEach(walk); }).observe(document.body, {childList:true, subtree:true});
  page(); if (lang!=='en') walk(document.body);
  return {tr, free, lines, missing, get lang(){ return lang; }, set(l){ lang = l; try { localStorage.setItem('lang', l); } catch {} page(); walk(document.body); }};
})();
