/* POST /api/start — öğrencinin sorularını (cevaplar OLMADAN) verir, başlangıç zamanını sunucuda kaydeder. */
import { genQuestions, publicQuestion, studentKey, validStudent, seedFor, resultFromRecord } from './_lib/core.js';
import { SETTINGS, configError, paths, signStart, exists, putJSON, getJSON, send, readBody } from './_lib/server.js';

export default async function handler(req, res){
  if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'Yalnızca POST.' });
  const cfg = configError(); if (cfg) return send(res, 500, { ok: false, error: cfg });
  const body = await readBody(req);
  const student = validStudent(body && body.student);
  if (!student) return send(res, 400, { ok: false, error: 'Ad ve soyad geçersiz.' });
  const key = studentKey(student.ad, student.soyad, student.no);
  const P = paths(student, key);
  try {
    // Daha önce gönderdiyse: sonucu göster, sınavı yeniden açma
    if (await exists(P.submission)){
      const rec = await getJSON(P.submission);
      return send(res, 200, { ok: true, status: 'finished', examId: SETTINGS.examId, student,
        result: rec ? resultFromRecord(rec) : null, startedAt: rec ? Date.parse(rec.baslangic) : null, finishedAt: rec ? Date.parse(rec.bitis) : null });
    }
    // Başlangıç zamanı: ilk girişte kaydedilir, sonraki girişlerde aynı kalır (süre sunucuya göre işler)
    let startedAt = null, status = 'new';
    if (await exists(P.start)){
      const s = await getJSON(P.start); startedAt = s && s.startedAt; status = 'resume';
    }
    if (!startedAt){
      startedAt = Date.now();
      try { await putJSON(P.start, { startedAt, student, ua: String(req.headers['user-agent'] || '').slice(0, 200) }); }
      catch (e){ // aynı anda iki istek: diğerinin kaydını kullan
        const s = await getJSON(P.start).catch(() => null);
        if (s && s.startedAt){ startedAt = s.startedAt; status = 'resume'; } else throw e;
      }
    }
    const Q = genQuestions(seedFor(SETTINGS.examId, SETTINGS.secret, key)).map(publicQuestion);
    return send(res, 200, { ok: true, status, examId: SETTINGS.examId, durationMin: SETTINGS.durationMin, student,
      startedAt, serverNow: Date.now(), sig: signStart(key, startedAt), questions: Q });
  } catch (e){
    console.error('start', e);
    return send(res, 500, { ok: false, error: 'Sunucu depolamasına ulaşılamadı. Biraz sonra tekrar deneyin.', detay: String(e && e.message || e).slice(0, 160) });
  }
}
