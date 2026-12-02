/* Sunucu tarafı ortak işlevler: ayarlar, Vercel Blob depolama, imza, HTTP yardımcıları. */
import crypto from 'node:crypto';
import { put, get, head, list, BlobNotFoundError } from '@vercel/blob';

export const SETTINGS = {
  examId: (process.env.EXAM_ID || 'DP-SINAV-1').trim(),
  durationMin: Math.max(5, Math.min(600, Number(process.env.DURATION_MIN) || 60)),
  showCorrect: process.env.SHOW_CORRECT === '1',
  teacherPassword: process.env.TEACHER_PASSWORD || '',
  // Soruların sayıları bu gizli değerle tohumlanır: kod herkese açık olsa bile cevaplar hesaplanamaz.
  secret: process.env.EXAM_SECRET || process.env.TEACHER_PASSWORD || '',
  googleScriptUrl: process.env.GOOGLE_SCRIPT_URL || ''
};

export function configError(){
  if (!SETTINGS.teacherPassword) return 'Sunucu ayarı eksik: TEACHER_PASSWORD ortam değişkeni tanımlı değil.';
  if (!SETTINGS.secret) return 'Sunucu ayarı eksik: EXAM_SECRET ortam değişkeni tanımlı değil.';
  return '';
}

/* ---------- Kimlik/dosya adları ---------- */
export function keyHash(key){
  return crypto.createHmac('sha256', SETTINGS.secret).update(`${SETTINGS.examId}|${key}`).digest('hex').slice(0, 24);
}
const ascii = s => String(s).toLocaleLowerCase('tr')
  .replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/i̇/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u')
  .replace(/[âà]/g, 'a').replace(/[îì]/g, 'i').replace(/[ûù]/g, 'u')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'ogrenci';
export function paths(student, key){
  const h = keyHash(key);
  const base = `dp-sinav/${ascii(SETTINGS.examId)}`;
  return {
    start: `${base}/baslangic/${h}.json`,
    submission: `${base}/cevaplar/${ascii(student.soyad)}_${ascii(student.ad)}_${h}.json`,
    submissionPrefix: `${base}/cevaplar/`
  };
}
export function submissionPrefix(){ return `dp-sinav/${ascii(SETTINGS.examId)}/cevaplar/`; }
export function signStart(key, startedAt){
  return crypto.createHmac('sha256', SETTINGS.secret).update(`start|${SETTINGS.examId}|${key}|${startedAt}`).digest('hex');
}
export function checkSig(key, startedAt, sig){
  const a = Buffer.from(signStart(key, startedAt)), b = Buffer.from(String(sig || ''));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
export function passwordOk(given){
  if (!SETTINGS.teacherPassword) return false;
  const h = s => crypto.createHash('sha256').update(String(s)).digest();
  return crypto.timingSafeEqual(h(given || ''), h(SETTINGS.teacherPassword));
}

/* ---------- Vercel Blob (özel/gizli dosyalar; mağaza "public" ise otomatik uyum) ---------- */
let ACCESS = process.env.BLOB_ACCESS === 'public' ? 'public' : 'private';
const accessProblem = e => !isBlobMissingSafe(e) && /access|private|public/i.test(String(e && (e.message || e)));
const isBlobMissingSafe = e => !!e && /requested blob does not exist/i.test(e.message || '');

// Gerçek SDK'da hata adı "Error", mesajı "Vercel Blob: The requested blob does not exist" olur.
const isBlobMissing = e => !!e && (e instanceof BlobNotFoundError || /requested blob does not exist/i.test(e.message || ''));
export async function exists(pathname){
  try { await head(pathname); return true; }
  catch (e){ if (isBlobMissing(e)) return false; throw e; }
}
/* Kurulum kontrolü için: depoya gerçekten ulaşılabiliyor mu? (olmayan bir dosyayı sorar, 1 basit işlem) */
export async function storageCheck(){
  try { await head('dp-sinav/_baglanti-testi.json'); return { ok: true }; }
  catch (e){ return isBlobMissing(e) ? { ok: true } : { ok: false, hata: String(e && e.message || e).slice(0, 200) }; }
}
export async function putJSON(pathname, obj){
  const body = JSON.stringify(obj, null, 2);
  const opts = () => ({ access: ACCESS, contentType: 'application/json; charset=utf-8', addRandomSuffix: false, allowOverwrite: false });
  try { return await put(pathname, body, opts()); }
  catch (e){
    if (!accessProblem(e)) throw e;
    ACCESS = ACCESS === 'private' ? 'public' : 'private';
    return await put(pathname, body, opts());
  }
}
export async function getJSON(pathname){
  let r;
  try { r = await get(pathname, { access: ACCESS }); }
  catch (e){
    if (!accessProblem(e)) throw e;
    ACCESS = ACCESS === 'private' ? 'public' : 'private';
    r = await get(pathname, { access: ACCESS });
  }
  if (!r || r.statusCode !== 200 || !r.stream) return null;
  const text = await new Response(r.stream).text();
  return JSON.parse(text);
}
export async function listAll(prefix){
  const out = []; let cursor;
  do {
    const res = await list({ prefix, cursor, limit: 1000 });
    out.push(...res.blobs);
    cursor = res.hasMore ? res.cursor : undefined;
  } while (cursor);
  return out;
}

/* ---------- İsteğe bağlı: Google Drive yedeği (Apps Script) ---------- */
export async function forwardToGoogle(record){
  if (!SETTINGS.googleScriptUrl) return 'kapalı';
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 5000);
    const r = await fetch(SETTINGS.googleScriptUrl, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(record), signal: ctl.signal, redirect: 'follow' });
    clearTimeout(t);
    return r.ok ? 'ok' : 'hata ' + r.status;
  } catch (e){ return 'hata'; }
}

/* ---------- HTTP yardımcıları ---------- */
export function send(res, status, obj){
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(obj));
}
export async function readBody(req){
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string'){ try { return JSON.parse(req.body); } catch { return null; } }
  const chunks = []; let size = 0;
  for await (const c of req){ size += c.length; if (size > 1_000_000) return null; chunks.push(c); }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch { return null; }
}
