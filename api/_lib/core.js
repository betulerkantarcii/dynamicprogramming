/* Dinamik Programlama Sınavı — ortak çekirdek (soru üretimi, puanlama, dürüstlük analizi).
   Bu dosya YALNIZCA sunucuda çalışır (api/_lib/ klasörü Vercel'de dışarıya sunulmaz).
   Doğru cevaplar öğrenci tarayıcısına hiç gönderilmez. */
const CONFIG = { CELLS_PER_STEP: 4 };
const trLower = s => String(s || '').toLocaleLowerCase('tr');
const isInt = v => /^-?\d+$/.test(String(v).trim());
/* ====================== Tohumlu rastgele sayılar ===================== */
function hashStr(str){
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++){ h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^= h >>> 16) >>> 0;
}
function mulberry32(a){ return function(){ a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function makeRng(seedStr){ const r = mulberry32(hashStr(seedStr)); return { f: r, int: (a, b) => a + Math.floor(r() * (b - a + 1)) }; }

/* ======================= Soru üreteçleri (DP) ======================== */
function chunk(arr, n){ const out = []; for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n)); return out; }

function genStairs(R){
  const n = R.int(8, 11), k = R.int(3, n - 3);
  const dp = [1]; for (let i = 1; i <= n; i++) dp[i] = (i === k) ? 0 : dp[i-1] + (i >= 2 ? dp[i-2] : 0);
  const pl = [1]; for (let i = 1; i <= n; i++) pl[i] = pl[i-1] + (i >= 2 ? pl[i-2] : 0);
  const cols = []; for (let c = 0; c <= n; c++) cols.push(String(c));
  const cells = []; for (let c = 1; c <= n; c++) cells.push([0, c]);
  return {
    id: 'q1', title: 'Kırık Basamaklı Merdiven', params: { n, k },
    statement: `Bir merdivende <b>${n}</b> basamak var. Her hamlede <b>1</b> ya da <b>2</b> basamak çıkabilirsiniz. Ancak <b>${k}.</b> basamak kırık; bu basamağa <u>basılamaz</u>. Zeminden (0. basamak) başlayarak tam olarak <b>${n}.</b> basamağa kaç farklı yolla çıkılabilir?<br><span class="muted">dp[i] = i. basamağa ulaşmanın yol sayısı olsun. dp[0] = 1 olarak verilmiştir.</span>`,
    table: { rowLabels: ['dp[i]'], colLabels: cols, colHead: 'i', truth: [dp], given: { '0,0': 1 } },
    cellSteps: chunk(cells, CONFIG.CELLS_PER_STEP).map(g => ({ cells: g, title: `dp[${g[0][1]}] … dp[${g[g.length-1][1]}] değerlerini hesaplayın` })),
    expect(G, r, c){ if (c === k) return 0; if (c === 1) return G[0][0]; return G[0][c-1] + G[0][c-2]; },
    answer: dp[n],
    finalPrompt: `${n}. basamağa toplam kaç farklı yolla çıkılır?`,
    extraPrompt: `Hiç kırık basamak olmasaydı ${n}. basamağa kaç farklı yolla çıkılırdı? (Sadece sayı)`,
    extraPlaceholder: 'ör: 34',
    checkExtra(v){ return isInt(v) && +v === pl[n] ? 3 : 0; },
    extraTruth: pl[n],
    formulaPrompt: 'dp[i] nasıl hesaplanır? Geçiş bağıntısını (recurrence) ve kırık basamağın nasıl ele alınacağını kendi ifadenizle yazın.',
    formulaGroups: [/i\s*-\s*1/, /i\s*-\s*2/, /\+|topla/, /kırık|bozuk|basılamaz|sıfır|=\s*0(?!\d)/]
  };
}

function genCoins(R){
  let c2, c3, A, dp, greedy;
  for (let t = 0; t < 80; t++){
    c2 = R.int(3, 5); c3 = R.int(c2 + 2, 9); if (c3 % c2 === 0) c3++;
    A = R.int(11, 16);
    dp = coinDP([1, c2, c3], A); greedy = greedyCoins([1, c2, c3], A);
    if (greedy > dp[A]) break;
  }
  const coins = [1, c2, c3];
  const cols = []; for (let c = 0; c <= A; c++) cols.push(String(c));
  const cells = []; for (let c = 1; c <= A; c++) cells.push([0, c]);
  return {
    id: 'q2', title: 'En Az Bozuk Para', params: { coins, A },
    statement: `Elinizde sınırsız sayıda <b>${coins.join('</b>, <b>')}</b> TL'lik bozuk para var. Tam olarak <b>${A}</b> TL'yi <u>en az sayıda</u> para kullanarak oluşturmak istiyorsunuz.<br><span class="muted">dp[i] = i TL'yi oluşturmak için gereken en az para sayısı olsun. dp[0] = 0 olarak verilmiştir.</span>`,
    table: { rowLabels: ['dp[i]'], colLabels: cols, colHead: 'i (TL)', truth: [dp], given: { '0,0': 0 } },
    cellSteps: chunk(cells, CONFIG.CELLS_PER_STEP).map(g => ({ cells: g, title: `dp[${g[0][1]}] … dp[${g[g.length-1][1]}] değerlerini hesaplayın` })),
    expect(G, r, c){ let best = Infinity; for (const x of coins) if (x <= c){ const v = G[0][c-x]; if (Number.isNaN(v)) return NaN; best = Math.min(best, v + 1); } return best; },
    answer: dp[A],
    finalPrompt: `${A} TL için gereken en az para sayısı kaçtır?`,
    extraPrompt: `Bu en az sayıdaki paraları yazın (ör: ${c3}+${c2}+1 biçiminde, toplamı ${A} olmalı).`,
    extraPlaceholder: `ör: ${c2}+${c2}+1`,
    checkExtra(v){
      const parts = String(v).split(/[+,\s]+/).filter(Boolean);
      if (!parts.length || !parts.every(isInt)) return 0;
      const nums = parts.map(Number);
      if (!nums.every(x => coins.includes(x))) return 0;
      if (nums.reduce((a, b) => a + b, 0) !== A) return 0;
      return nums.length === dp[A] ? 3 : 1;
    },
    extraTruth: '(en az ' + dp[A] + ' para)',
    formulaPrompt: 'dp[i] nasıl hesaplanır? Geçiş bağıntısını ve başlangıç durumunu kendi ifadenizle yazın.',
    formulaGroups: [/min|en\s*az|en\s*küçü/, /\+\s*1|bir\s*fazla|1\s*ekle/, /i\s*-\s*[a-zçğıöşü]|çıkar/, /dp\s*\[\s*0\s*\]\s*=\s*0|başlangıç|taban|0\s*tl/]
  };
}
function coinDP(coins, A){ const dp = [0]; for (let i = 1; i <= A; i++){ let b = Infinity; for (const c of coins) if (c <= i) b = Math.min(b, dp[i-c] + 1); dp[i] = b; } return dp; }
function greedyCoins(coins, A){ const cs = coins.slice().sort((a, b) => b - a); let n = 0; for (const c of cs){ n += Math.floor(A / c); A %= c; } return n; }

function genFence(R){
  const k = R.int(3, 5), n = k === 5 ? R.int(5, 7) : R.int(5, 8); // 11 farklı (k, n) birleşimi; en büyük cevap 65.280
  const dp = [0, k, k * k]; for (let i = 3; i <= n; i++) dp[i] = (k - 1) * (dp[i-1] + dp[i-2]);
  const same = (k - 1) * dp[n-2];
  // tabloda sütun c, direk sayısı i = c + 1'e karşılık gelir
  const row = []; for (let i = 1; i <= n; i++) row.push(dp[i]);
  const cols = []; for (let i = 1; i <= n; i++) cols.push(String(i));
  const cells = []; for (let c = 1; c < n; c++) cells.push([0, c]);
  return {
    id: 'q3', title: 'Çit Boyama (Painting Fence)', params: { n, k },
    statement: `Bir çitte <b>${n}</b> direk ve <b>${k}</b> farklı renk boya var. Her direk tek bir renge boyanacak. Kural: <u>aynı renkte en fazla 2 ardışık direk</u> olabilir; yani yan yana 3 direk aynı renkte olamaz. Çit kaç farklı şekilde boyanabilir?<br><span class="muted">dp[i] = ilk i direğin kurala uygun boyanma sayısı olsun. dp[1] = ${k} olarak verilmiştir. (Kaynak: GeeksforGeeks — Painting Fence)</span>`,
    table: { rowLabels: ['dp[i]'], colLabels: cols, colHead: 'i (direk)', truth: [row], given: { '0,0': k } },
    cellSteps: chunk(cells, 3).map(g => ({ cells: g, title: `dp[${g[0][1] + 1}] … dp[${g[g.length-1][1] + 1}] değerlerini hesaplayın` })),
    expect(G, r, c){ if (c === 1) return k * k; const a = G[0][c-1], b = G[0][c-2]; if (Number.isNaN(a) || Number.isNaN(b)) return NaN; return (k - 1) * (a + b); },
    answer: dp[n],
    finalPrompt: `${n} direkli çit toplam kaç farklı şekilde boyanabilir?`,
    extraPrompt: `Bu boyamaların kaç tanesinde SON İKİ direk (${n - 1}. ve ${n}.) aynı renktedir? (Sadece sayı)`,
    extraPlaceholder: 'ör: 120',
    checkExtra(v, G){ if (!isInt(v)) return 0; if (+v === same) return 3; const own = G && G[0][n-3]; return (!Number.isNaN(own) && +v === (k - 1) * own) ? 1.5 : 0; },
    extraTruth: '(son iki direk aynı: ' + same + ')',
    formulaPrompt: 'dp[i] nasıl hesaplanır? Son direğin bir öncekiyle "farklı" ve "aynı" renkte olduğu durumları düşünerek geçiş bağıntısını ve başlangıç değerlerini kendi ifadenizle yazın.',
    formulaGroups: [/k\s*-\s*1|bir\s*eksik/, /i\s*-\s*1/, /i\s*-\s*2/, /aynı|farklı|same|diff/]
  };
}

function wordBreakDP(s, dict){
  const n = s.length, dp = [1];
  for (let i = 1; i <= n; i++){ dp[i] = 0; for (const w of dict){ const st = i - w.length; if (st >= 0 && dp[st] && s.slice(st, i) === w){ dp[i] = 1; break; } } }
  return dp;
}
function genWordBreak(R){
  const AL = 'abc'; let dict, s, dp;
  const rw = len => { let w = ''; for (let i = 0; i < len; i++) w += AL[R.int(0, 2)]; return w; };
  const wantTrue = R.int(0, 1) === 1;
  for (let t = 0; t < 400; t++){
    const lens = [2, 2, 3, 3, 4]; dict = [];
    for (const L of lens){ let w; let g = 0; do { w = rw(L); g++; } while (dict.includes(w) && g < 20); dict.push(w); }
    if (new Set(dict).size !== dict.length) continue;
    s = ''; while (s.length < 9){ s += dict[R.int(0, dict.length - 1)]; }
    if (s.length > 11) continue;
    if (!wantTrue){ const pos = s.length - 1 - R.int(0, 2); const ch = AL[(AL.indexOf(s[pos]) + R.int(1, 2)) % 3]; s = s.slice(0, pos) + ch + s.slice(pos + 1); }
    dp = wordBreakDP(s, dict);
    const ones = dp.slice(1).filter(x => x === 1).length;
    if ((dp[s.length] === 1) !== wantTrue) continue;
    if (ones < 3 || ones > s.length - 3) continue;
    break;
  }
  dp = wordBreakDP(s, dict);
  const n = s.length;
  let best = 0; for (let i = n; i >= 0; i--) if (dp[i]){ best = i; break; }
  const cols = []; for (let i = 0; i <= n; i++) cols.push(i === 0 ? '0' : `${i}:${s[i-1]}`);
  const cells = []; for (let c = 1; c <= n; c++) cells.push([0, c]);
  const expectFrom = (G, c) => { let unknown = false; for (const w of dict){ const st = c - w.length; if (st >= 0 && s.slice(st, c) === w){ const v = G[0][st]; if (Number.isNaN(v)) unknown = true; else if (v === 1) return 1; } } return unknown ? NaN : 0; };
  return {
    id: 'q4', title: 'Kelime Bölme (Word Break)', params: { s, sozluk: dict },
    statement: `Metin: s = <b>${s.split('').join(' ')}</b> (uzunluk ${n})<br>Sözlük: ${dict.map(w => `<b>${w}</b>`).join(', ')}<br>s, sözlükteki kelimeler art arda eklenerek (her kelime istendiği kadar ve istenen sırada kullanılabilir) <u>tamamen</u> oluşturulabilir mi?<br><span class="muted">dp[i] = s'nin ilk i harfi sözlük kelimelerine bölünebiliyorsa 1 (doğru), bölünemiyorsa 0 (yanlış). dp[0] = 1 (boş metin) olarak verilmiştir. (Kaynak: GeeksforGeeks — Word Break)</span>`,
    table: { rowLabels: ['dp[i]'], colLabels: cols, colHead: 'i : harf', truth: [dp], given: { '0,0': 1 } },
    cellSteps: chunk(cells, CONFIG.CELLS_PER_STEP).map(g => ({ cells: g, title: `dp[${g[0][1]}] … dp[${g[g.length-1][1]}] değerlerini (1 ya da 0) belirleyin` })),
    expect(G, r, c){ return expectFrom(G, c); },
    answer: dp[n],
    finalPrompt: 's sözlük kelimelerine tamamen bölünebilir mi? Evet ise 1, hayır ise 0 yazın.',
    extraPrompt: 's\'nin sözlük kelimelerine bölünebilen EN UZUN ön ekini (baştan başlayan parçasını), kelimeleri | ile ayırarak yazın. s tamamen bölünebiliyorsa s\'nin tamamını bölün. (ör: ab|cab)',
    extraPlaceholder: 'ör: ab|cab|ba',
    checkExtra(v){
      const parts = String(v).toLowerCase().replace(/\s+/g, '').split('|').filter(Boolean);
      if (!parts.length || !parts.every(p => dict.includes(p))) return 0;
      const joined = parts.join('');
      if (!s.startsWith(joined)) return 0;
      return joined.length === best ? 3 : 1;
    },
    extraTruth: '(bölünebilen en uzun ön ek: ' + best + ' harf)',
    formulaPrompt: 'dp[i] nasıl hesaplanır? Bir dp[i] değerinin 1 olması için hangi koşulun sağlanması gerektiğini (hangi önceki dp değerine ve sözlüğe bakılacağını) kendi ifadenizle yazın.',
    formulaGroups: [/sözlük|kelime|word|dict/, /i\s*-\s*(len|uzunluk|\|?w\|?|l\b|k\b)|j\s*<\s*i|önceki|start|başlangıç|dp\s*\[\s*j\s*\]/, /doğru|true|=\s*1|evet|bölünebil/, /veya|\bor\b|\|\||herhangi|en az bir|any|varsa/]
  };
}

function genQuestions(seedStr){
  const R = makeRng(seedStr);
  const qs = [genStairs(R), genCoins(R), genFence(R), genWordBreak(R)];
  qs.forEach((q, qi) => {
    q.steps = [{ type: 'text', key: 'formula', title: 'Durum ve geçiş formülü', prompt: q.formulaPrompt, minLen: 15 }];
    q.cellSteps.forEach(cs => q.steps.push({ type: 'cells', cells: cs.cells, title: cs.title }));
    q.steps.push({ type: 'number', key: 'final', title: 'Sonuç', prompt: q.finalPrompt });
    q.steps.push({ type: 'short', key: 'extra', title: 'Çözümü geri izleme / ek soru', prompt: q.extraPrompt, placeholder: q.extraPlaceholder });
    q.steps.push({ type: 'text', key: 'explain', title: 'Çözümünüzü kendi cümlelerinizle açıklayın', prompt: 'Tabloyu nasıl doldurduğunuzu ve sonuca nasıl ulaştığınızı kısaca anlatın. (Bu kısım hocanız tarafından değerlendirilecektir.)', minLen: 30 });
  });
  return qs;
}

/* ============================== Puanlama ============================= */
function buildGrid(q, cellsAns){
  const T = q.table.truth, G = [];
  for (let r = 0; r < T.length; r++){ G[r] = []; for (let c = 0; c < T[r].length; c++){
    const k = r + ',' + c;
    if (k in q.table.given) G[r][c] = q.table.given[k];
    else { const v = cellsAns[k]; G[r][c] = isInt(v) ? +v : NaN; }
  } }
  return G;
}
function scoreQuestion(q, ans){
  // 1) Formül (4)
  const ft = trLower(ans.formula || '');
  let f = 0; if (ft.replace(/\s/g, '').length >= 10) for (const g of q.formulaGroups) if (g.test(ft)) f++;
  f = Math.min(4, f);
  // 2) Tablo (14) — doğru: tam puan; kendi önceki değerlerinizle tutarlı: yarım puan
  const G = buildGrid(q, ans.cells || {});
  const all = q.cellSteps.flatMap(s => s.cells);
  let right = 0, follow = 0;
  for (const [r, c] of all){
    const sv = G[r][c];
    if (sv === q.table.truth[r][c]) right++;
    else if (!Number.isNaN(sv)){ const ex = q.expect(G, r, c); if (!Number.isNaN(ex) && sv === ex) follow++; }
  }
  const tbl = Math.round(((right + follow * 0.5) / all.length) * 14 * 10) / 10;
  // 3) Sonuç (4)
  const last = all[all.length - 1];
  let fin = 0; const fv = ans.final;
  if (isInt(fv) && +fv === q.answer) fin = 4;
  else if (isInt(fv) && +fv === G[last[0]][last[1]]) fin = 2;
  // 4) Ek (3)
  const ex = ans.extra ? q.checkExtra(ans.extra, G) : 0;
  const total = Math.round((f + tbl + fin + ex) * 10) / 10;
  return { parts: [ ['Formül / geçiş bağıntısı', f, 4], ['Tablo adımları', tbl, 14, `${right} doğru, ${follow} tutarlı (kendi önceki değerlerinize göre) / ${all.length} hücre`], ['Sonuç', fin, 4], ['Geri izleme / ek soru', ex, 3] ], total, right, follow, cells: all.length };
}

/* ===================== Dürüstlük / YZ şüphe analizi ================== */
function textSignals(t){
  const r = []; const low = trLower(t);
  if (/\*\*[^*]+\*\*/.test(t)) r.push('Markdown kalın yazı (**…**)');
  if (/^\s*#{1,6}\s/m.test(t)) r.push('Markdown başlık (#)');
  if (/^\s*(?:[-*•]|\d+[.)])\s+\S/m.test(t) && (t.match(/\n/g) || []).length >= 2) r.push('Madde işaretli / numaralı liste yapısı');
  if (/[—]/.test(t)) r.push('Uzun tire (—)');
  if (/\\\(|\\\[|\$\$|\\frac|\\max|\\min|\\text/.test(t)) r.push('LaTeX ifadeleri');
  if (/[✅✔➡🔹📌💡🚀]/u.test(t)) r.push('Emoji / simge');
  const phrases = ['öncelikle','sonuç olarak','özetle','bu yaklaşım','bu sayede','dolayısıyla','bu nedenle','şöyle ki','ilk olarak','son olarak','böylece','temel fikir','optimal alt yapı','örtüşen alt problem','alt problemlerin çözüm','adım adım','yukarıdaki tablo'];
  const hits = phrases.filter(p => low.includes(p));
  if (hits.length >= 3) r.push('Kalıplaşmış ifadeler: ' + hits.slice(0, 4).join(', '));
  if (/\b(memoization|tabulation|bottom-up|top-down|recurrence|subproblem|optimal substructure|overlapping|base case)\b/i.test(t)) r.push('İngilizce teknik terimler');
  if (/\bO\s*\(\s*[nmkcwNMKCW][^)]{0,8}\)/.test(t)) r.push('Karmaşıklık notasyonu O(…)');
  if (/(yapay zek|as an ai|i cannot|üzgünüm, ancak|bu bir sınav)/i.test(low)) r.push('YZ yanıtına özgü cümle kalıbı');
  return r;
}
function analyzeIntegrity(E){
  const M = E.metrics; // E = { metrics, answers }
  const reasons = []; let score = 0;
  const add = (pts, msg) => { score += pts; reasons.push(`+${pts} ${msg}`); };
  if (M.awayCount > 0) add(Math.min(30, M.awayCount * 6), `Sınav ekranından ayrılma (sekme/pencere/uygulama): ${M.awayCount} kez, toplam ${Math.round(M.awayMs/1000)} sn`);
  if (M.awayMs > 60000) add(Math.min(20, Math.floor(M.awayMs / 60000) * 5), `Sınav dışında uzun süre (${Math.round(M.awayMs/60000)} dk)`);
  if (M.pasteAttempts > 0) add(Math.min(20, M.pasteAttempts * 5), `Engellenen yapıştırma denemesi: ${M.pasteAttempts}`);
  if (M.copyEvents > 0) add(Math.min(15, M.copyEvents * 5), `Soru metninden kopyalama: ${M.copyEvents} kez`);
  if (M.reloads > 0) add(Math.min(15, M.reloads * 5), `Sayfa yenileme / yeniden açma: ${M.reloads}`);
  const bulk = Object.entries(M.fields).filter(([, f]) => f.bulk > 0);
  if (bulk.length) add(Math.min(40, bulk.length * 15), `Toplu metin girişi (tek seferde çok karakter) ${bulk.length} alanda — yapıştırma/eklenti/otomatik yazma şüphesi`);
  for (const [id, f] of Object.entries(M.fields)){
    if (f.iv && f.iv.length >= 40){
      const iv = f.iv.filter(x => x < 2000); if (iv.length < 30) continue;
      const mean = iv.reduce((a, b) => a + b, 0) / iv.length;
      const sd = Math.sqrt(iv.reduce((a, b) => a + (b - mean) * (b - mean), 0) / iv.length);
      const cv = sd / mean;
      if (cv < 0.18) add(15, `Aşırı düzenli yazma ritmi (${id}, CV=${cv.toFixed(2)}) — otomatik yazdırma şüphesi`);
      if (mean < 45) add(10, `İnsan üstü yazma hızı (${id}, ort. ${Math.round(mean)} ms/karakter)`);
    }
  }
  if (M.fastSteps.length) add(Math.min(20, M.fastSteps.length * 5), `Çok hızlı tamamlanan tablo adımları: ${M.fastSteps.length}`);
  const texts = []; E.answers.forEach(a => { if (a.formula) texts.push(a.formula); if (a.explain) texts.push(a.explain); });
  const sig = new Set(); texts.forEach(t => textSignals(t).forEach(s => sig.add(s)));
  if (sig.size) add(Math.min(30, sig.size * 6), 'Metin üslubu: ' + Array.from(sig).join('; '));
  score = Math.min(100, score);
  const level = score >= 55 ? 'Yüksek' : score >= 25 ? 'Orta' : 'Düşük';
  return { score, level, reasons };
}


/* ======================= Sunucu yardımcıları ======================= */
function studentKey(ad, soyad, no){ return trLower(`${ad} ${soyad} ${no || ''}`).replace(/\s+/g, ' ').trim(); }
function validStudent(st){
  if (!st || typeof st !== 'object') return null;
  const clean = s => String(s || '').trim().replace(/\s+/g, ' ');
  const ad = clean(st.ad), soyad = clean(st.soyad), no = clean(st.no);
  const ok = s => /^[A-Za-zÇĞİÖŞÜçğıöşüÂâÎîÛû' -]{2,40}$/.test(s);
  if (!ok(ad) || !ok(soyad)) return null;
  if (no && !/^[0-9A-Za-z-]{1,20}$/.test(no)) return null;
  return { ad, soyad, no };
}
function seedFor(examId, secret, key){ return `${examId}|${secret}|${key}`; }
function publicQuestion(q){
  return { id: q.id, title: q.title, params: q.params, statement: q.statement,
    table: { rowLabels: q.table.rowLabels, colLabels: q.table.colLabels, colHead: q.table.colHead,
      rows: q.table.truth.length, cols: q.table.truth[0].length, given: q.table.given },
    steps: q.steps.map(s => ({ type: s.type, key: s.key, title: s.title, prompt: s.prompt, minLen: s.minLen, placeholder: s.placeholder, cells: s.cells })) };
}
const cut = (v, n) => String(v == null ? '' : v).slice(0, n);
function sanitizeAnswers(raw){
  const out = [];
  for (let i = 0; i < 4; i++){
    const a = (Array.isArray(raw) && raw[i] && typeof raw[i] === 'object') ? raw[i] : {};
    const cells = {};
    if (a.cells && typeof a.cells === 'object') for (const [k, v] of Object.entries(a.cells).slice(0, 200)) if (/^\d{1,2},\d{1,2}$/.test(k)) cells[k] = cut(v, 10);
    out.push({ formula: cut(a.formula, 3000), cells, final: cut(a.final, 40), extra: cut(a.extra, 200), explain: cut(a.explain, 6000) });
  }
  return out;
}
function sanitizeMetrics(m){
  m = (m && typeof m === 'object') ? m : {};
  const n = (v, max) => { v = Number(v); return Number.isFinite(v) ? Math.max(0, Math.min(max, v)) : 0; };
  const fields = {};
  if (m.fields && typeof m.fields === 'object') for (const [k, f] of Object.entries(m.fields).slice(0, 200)){
    if (!/^[a-z0-9-]{1,20}$/i.test(k) || !f || typeof f !== 'object') continue;
    fields[k] = { typed: n(f.typed, 1e6), bulk: n(f.bulk, 1e4), bulkChars: n(f.bulkChars, 1e6), iv: Array.isArray(f.iv) ? f.iv.slice(-400).map(x => n(x, 1e5)) : [] };
  }
  const fastSteps = Array.isArray(m.fastSteps) ? m.fastSteps.slice(0, 100).map(x => ({ q: n(x && x.q, 10), step: n(x && x.step, 50), secPerCell: n(x && x.secPerCell, 1e4) })) : [];
  const events = Array.isArray(m.events) ? m.events.slice(-300).map(e => ({ t: n(e && e.t, 1e9), type: cut(e && e.type, 30), detail: cut(e && e.detail, 120) })) : [];
  return { awayCount: n(m.awayCount, 1e4), awayMs: n(m.awayMs, 1e9), pasteAttempts: n(m.pasteAttempts, 1e4), copyEvents: n(m.copyEvents, 1e4),
    reloads: n(m.reloads, 1e4), fsExits: n(m.fsExits, 1e4), fields, fastSteps, events };
}
/* Bir gönderimi puanlar ve saklanacak kaydı üretir. */
function gradeAndRecord({ examId, secret, student, answers, metrics, steps, startedAt, finishedAt, durationMin, autoFinished, userAgent }){
  const key = studentKey(student.ad, student.soyad, student.no);
  const Q = genQuestions(seedFor(examId, secret, key));
  const A = sanitizeAnswers(answers), M = sanitizeMetrics(metrics);
  const per = Q.map((q, i) => scoreQuestion(q, A[i]));
  const total = Math.round(per.reduce((a, p) => a + p.total, 0) * 10) / 10;
  const integ = analyzeIntegrity({ metrics: M, answers: A });
  const durMs = finishedAt - startedAt;
  if (durMs > (durationMin + 2) * 60000){
    const over = Math.round((durMs - durationMin * 60000) / 60000);
    integ.reasons.push(`+10 Süre aşımı: izin verilen ${durationMin} dk'nın ${over} dk üzerinde gönderildi (sunucu saatine göre)`);
    integ.score = Math.min(100, integ.score + 10);
    integ.level = integ.score >= 55 ? 'Yüksek' : integ.score >= 25 ? 'Orta' : 'Düşük';
  }
  const stp = Array.isArray(steps) ? steps : [];
  const result = { total, per: per.map(p => ({ total: p.total, parts: p.parts })) };
  const record = {
    examId, ad: student.ad, soyad: student.soyad, ogrenciNo: student.no || '',
    baslangic: new Date(startedAt).toISOString(), bitis: new Date(finishedAt).toISOString(),
    sureDk: Math.round(durMs / 600) / 100, otomatikBitti: !!autoFinished,
    otomatikPuan: total, hocaPuani: '',
    sorular: Q.map((q, i) => ({ no: i + 1, baslik: q.title, parametreler: q.params, dogruSonuc: q.answer, ekDogru: q.extraTruth,
      puan: per[i].total, puanDetay: per[i].parts.map(p => ({ kisim: p[0], puan: p[1], max: p[2], not: p[3] || '' })),
      cevaplar: A[i], tamamlananAdim: `${Math.max(0, Math.min(q.steps.length, Number(stp[i]) || 0))} / ${q.steps.length}` })),
    yzSupheSkoru: integ.score, yzSupheDuzeyi: integ.level, yzSupheNedenleri: integ.reasons,
    dürüstlük: { sekmeDegisikligi: M.awayCount, sekmeDisiSn: Math.round(M.awayMs / 1000), yapistirmaDenemesi: M.pasteAttempts,
      kopyalama: M.copyEvents, yenileme: M.reloads, hizliAdimlar: M.fastSteps, olaylar: M.events },
    tarayici: cut(userAgent, 300)
  };
  return { result, record };
}
function resultFromRecord(rec){
  return { total: rec.otomatikPuan, per: rec.sorular.map(q => ({ total: q.puan, parts: q.puanDetay.map(p => [p.kisim, p.puan, p.max, p.not]) })) };
}
function toCSV(records){
  const q = v => { const s = String(v == null ? '' : v); return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const head = ['Ad', 'Soyad', 'Öğrenci No', 'Otomatik Puan', 'Hoca Puanı', 'S1', 'S2', 'S3', 'S4', 'YZ Şüphe Skoru', 'Şüphe Düzeyi', 'Şüphe Nedenleri',
    'Sekme Değişikliği', 'Sekme Dışı (sn)', 'Yapıştırma Denemesi', 'Kopyalama', 'Yenileme', 'Süre (dk)', 'Başlangıç', 'Bitiş', 'Formüller ve Açıklamalar'];
  const rows = records.map(r => {
    const d = r['dürüstlük'] || {};
    const txt = (r.sorular || []).map(s => `S${s.no} Formül: ${s.cevaplar.formula || '-'} | Sonuç: ${s.cevaplar.final || '-'} | Ek: ${s.cevaplar.extra || '-'} | Açıklama: ${s.cevaplar.explain || '-'}`).join('\n');
    const sp = i => (r.sorular && r.sorular[i]) ? String(r.sorular[i].puan).replace('.', ',') : '';
    return [r.ad, r.soyad, r.ogrenciNo, String(r.otomatikPuan).replace('.', ','), '', sp(0), sp(1), sp(2), sp(3), r.yzSupheSkoru, r.yzSupheDuzeyi,
      (r.yzSupheNedenleri || []).join('\n'), d.sekmeDegisikligi, d.sekmeDisiSn, d.yapistirmaDenemesi, d.kopyalama, d.yenileme,
      String(r.sureDk).replace('.', ','), r.baslangic, r.bitis, txt].map(q).join(';');
  });
  return '\uFEFF' + [head.map(q).join(';'), ...rows].join('\r\n');
}

export { CONFIG, trLower, isInt, studentKey, validStudent, seedFor, genQuestions, publicQuestion, scoreQuestion, analyzeIntegrity,
  sanitizeAnswers, sanitizeMetrics, gradeAndRecord, resultFromRecord, toCSV };
