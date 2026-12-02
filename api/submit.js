/* POST /api/submit — cevapları sunucuda puanlar ve öğrenci başına bir JSON dosyası olarak Vercel Blob'a kaydeder. */
import { studentKey, validStudent, gradeAndRecord, resultFromRecord } from './_lib/core.js';
import { SETTINGS, configError, paths, checkSig, exists, putJSON, getJSON, forwardToGoogle, send, readBody } from './_lib/server.js';

export default async function handler(req, res){
  if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'Yalnızca POST.' });
  const cfg = configError(); if (cfg) return send(res, 500, { ok: false, error: cfg });
  const body = await readBody(req);
  if (!body) return send(res, 400, { ok: false, error: 'Geçersiz istek.' });
  const student = validStudent(body.student);
  if (!student) return send(res, 400, { ok: false, error: 'Ad ve soyad geçersiz.' });
  const key = studentKey(student.ad, student.soyad, student.no);
  const startedAt = Number(body.startedAt);
  if (!Number.isFinite(startedAt) || !checkSig(key, startedAt, body.sig)) return send(res, 403, { ok: false, error: 'Oturum doğrulanamadı. Sınavı aynı ad-soyad ile yeniden açın.' });
  const P = paths(student, key);
  try {
    if (await exists(P.submission)){
      const rec = await getJSON(P.submission);
      return send(res, 200, { ok: true, duplicate: true, result: rec ? resultFromRecord(rec) : null });
    }
    const finishedAt = Date.now();
    const { result, record } = gradeAndRecord({
      examId: SETTINGS.examId, secret: SETTINGS.secret, student, answers: body.answers, metrics: body.metrics, steps: body.steps,
      startedAt, finishedAt, durationMin: SETTINGS.durationMin, autoFinished: body.autoFinished, userAgent: req.headers['user-agent']
    });
    try { await putJSON(P.submission, record); }
    catch (e){
      if (await exists(P.submission)){ const rec = await getJSON(P.submission); return send(res, 200, { ok: true, duplicate: true, result: rec ? resultFromRecord(rec) : null }); }
      throw e;
    }
    await forwardToGoogle(record);
    const out = { ok: true, result };
    if (SETTINGS.showCorrect) out.correct = record.sorular.map(s => ({ dogruSonuc: s.dogruSonuc, ek: s.ekDogru }));
    return send(res, 200, out);
  } catch (e){
    console.error('submit', e);
    return send(res, 500, { ok: false, error: 'Cevaplar kaydedilemedi. Lütfen “Tekrar gönder”e basın.', detay: String(e && e.message || e).slice(0, 160) });
  }
}
