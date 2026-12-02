/**
 * Dinamik Programlama Sınavı — Google Drive kayıt servisi
 * Bu kod, Google E-Tablonuza bağlı bir Apps Script projesinde çalışır.
 * Her gönderim: (1) "Cevaplar" sayfasına bir satır ekler, (2) Drive'da klasöre ayrı bir JSON dosyası kaydeder.
 * "Hoca Puanı" sütunu boş gelir; siz doldurursunuz.
 */
const SHEET_NAME = 'Cevaplar';
const FOLDER_NAME = 'DP Sınavı - Öğrenci Cevapları';
const HEADERS = ['Zaman', 'Sınav', 'Ad', 'Soyad', 'Öğrenci No', 'Otomatik Puan', 'Hoca Puanı',
  'S1', 'S2', 'S3', 'S4', 'YZ Şüphe Skoru', 'Şüphe Düzeyi', 'Şüphe Nedenleri',
  'Sekme Değişikliği', 'Sekme Dışı (sn)', 'Yapıştırma Denemesi', 'Kopyalama', 'Yenileme', 'Süre (dk)',
  'Tekrar Gönderim?', 'Formüller ve Açıklamalar', 'JSON Dosyası'];

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const d = JSON.parse(e.postData.contents);
    const sheet = getSheet_();
    const folder = getFolder_();

    // Aynı öğrenci daha önce gönderdi mi?
    const key = (d.ad + ' ' + d.soyad + ' ' + d.ogrenciNo).toLocaleLowerCase('tr');
    const rows = sheet.getDataRange().getValues();
    const repeat = rows.some((r, i) => i > 0 && r[1] === d.examId &&
      (r[2] + ' ' + r[3] + ' ' + r[4]).toLocaleLowerCase('tr') === key);

    const fileName = `${d.examId}_${d.soyad}_${d.ad}_${d.ogrenciNo || ''}_${new Date().toISOString()}.json`;
    const file = folder.createFile(fileName, JSON.stringify(d, null, 2), 'application/json');

    const texts = (d.sorular || []).map(q =>
      `S${q.no} Formül: ${q.cevaplar.formula || '-'}\nS${q.no} Sonuç: ${q.cevaplar.final || '-'} | Ek: ${q.cevaplar.extra || '-'}\nS${q.no} Açıklama: ${q.cevaplar.explain || '-'}`
    ).join('\n\n');
    const dr = d['dürüstlük'] || {};
    const q = i => (d.sorular && d.sorular[i]) ? d.sorular[i].puan : '';

    sheet.appendRow([new Date(), d.examId, d.ad, d.soyad, d.ogrenciNo, d.otomatikPuan, '',
      q(0), q(1), q(2), q(3), d.yzSupheSkoru, d.yzSupheDuzeyi, (d.yzSupheNedenleri || []).join('\n'),
      dr.sekmeDegisikligi, dr.sekmeDisiSn, dr.yapistirmaDenemesi, dr.kopyalama, dr.yenileme, d.sureDk,
      repeat ? 'EVET' : '', texts, file.getUrl()]);

    // Şüphe düzeyine göre renklendir
    const last = sheet.getLastRow();
    const color = d.yzSupheDuzeyi === 'Yüksek' ? '#fde8e6' : d.yzSupheDuzeyi === 'Orta' ? '#fff3dc' : null;
    if (color) sheet.getRange(last, 12, 1, 3).setBackground(color);

    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.release();
  }
}

function doGet() {
  return json_({ ok: true, service: 'DP Sınavı kayıt servisi çalışıyor' });
}

/** Kurulumdan sonra bir kez çalıştırın: sayfayı ve klasörü oluşturur, izinleri ister. */
function setup() {
  getSheet_();
  getFolder_();
}

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(HEADERS);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold').setBackground('#e7eaff');
    sh.getRange('G:G').setBackground('#fffdf0'); // Hoca Puanı sütunu
    sh.setColumnWidth(14, 320);
    sh.setColumnWidth(22, 420);
  }
  return sh;
}

function getFolder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('FOLDER_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  const it = DriveApp.getFoldersByName(FOLDER_NAME);
  const folder = it.hasNext() ? it.next() : DriveApp.createFolder(FOLDER_NAME);
  props.setProperty('FOLDER_ID', folder.getId());
  return folder;
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
