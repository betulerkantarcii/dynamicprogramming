/* GET /api/health — kurulum kontrolü (gizli bilgi göstermez). */
import { SETTINGS, send, storageCheck } from './_lib/server.js';

export default async function handler(req, res){
  const blob = !!(process.env.BLOB_READ_WRITE_TOKEN || (process.env.VERCEL_OIDC_TOKEN && process.env.BLOB_STORE_ID) || process.env.BLOB_STORE_ID);
  const depo = blob ? await storageCheck() : { ok: false, hata: 'Blob deposu bu projeye bağlı değil (BLOB_READ_WRITE_TOKEN yok).' };
  return send(res, 200, {
    ok: blob && depo.ok && !!SETTINGS.teacherPassword && !!process.env.EXAM_SECRET,
    depoErisimi: depo.ok, depoHatasi: depo.hata || '',
    sinav: SETTINGS.examId, sureDk: SETTINGS.durationMin,
    blobBagli: blob, ogretmenSifresiTanimli: !!SETTINGS.teacherPassword, sinavGizliAnahtariTanimli: !!process.env.EXAM_SECRET,
    googleYedegi: !!SETTINGS.googleScriptUrl
  });
}
