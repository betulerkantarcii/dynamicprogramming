/* GET /api/export?format=json|csv — (öğretmen) tüm öğrenci cevaplarını tek dosya olarak indirir.
   Yetki: "Authorization: Bearer <TEACHER_PASSWORD>" başlığı. */
import { toCSV } from './_lib/core.js';
import { SETTINGS, configError, passwordOk, listAll, getJSON, send, submissionPrefix } from './_lib/server.js';

const attempts = new Map(); // basit kaba kuvvet freni (sunucu örneği başına)

export default async function handler(req, res){
  if (req.method !== 'GET') return send(res, 405, { ok: false, error: 'Yalnızca GET.' });
  const cfg = configError(); if (cfg) return send(res, 500, { ok: false, error: cfg });
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x';
  const a = attempts.get(ip) || { n: 0, until: 0 };
  if (Date.now() < a.until) return send(res, 429, { ok: false, error: 'Çok fazla hatalı deneme. Bir dakika bekleyin.' });
  const auth = String(req.headers['authorization'] || '');
  const pass = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!passwordOk(pass)){
    a.n++; if (a.n >= 5){ a.until = Date.now() + 60000; a.n = 0; } attempts.set(ip, a);
    return send(res, 401, { ok: false, error: 'Şifre hatalı.' });
  }
  attempts.delete(ip);
  try {
    const prefix = submissionPrefix();
    const blobs = await listAll(prefix);
    const records = [];
    for (let i = 0; i < blobs.length; i += 8){
      const part = await Promise.all(blobs.slice(i, i + 8).map(b => getJSON(b.pathname).catch(() => null)));
      records.push(...part.filter(Boolean));
    }
    records.sort((x, y) => (x.soyad + ' ' + x.ad).localeCompare(y.soyad + ' ' + y.ad, 'tr'));
    const url = new URL(req.url, 'http://x');
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    if (url.searchParams.get('format') === 'csv'){
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="dp-sinav-${stamp}.csv"`);
      res.setHeader('Cache-Control', 'no-store');
      return res.end(toCSV(records));
    }
    return send(res, 200, { ok: true, examId: SETTINGS.examId, count: records.length, records });
  } catch (e){
    console.error('export', e);
    return send(res, 500, { ok: false, error: 'Kayıtlar okunamadı: ' + String(e && e.message || e).slice(0, 200) });
  }
}
