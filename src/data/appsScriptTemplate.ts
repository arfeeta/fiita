export const GOOGLE_APPS_SCRIPT_CODE = `/**
 * Google Apps Script สำหรับเชื่อมต่อเว็บแอปประเมินโรคซึมเศร้า 9Q (MindCare 9Q)
 * วิธีติดตั้ง:
 * 1. สร้าง Google Sheet ใหม่ -> เมนู ส่วนขยาย (Extensions) -> Apps Script
 * 2. ลบโค้ดเดิมทั้งหมด แล้ววางโค้ดนี้ลงไปและกดบันทึก
 * 3. กดปุ่ม "ทำให้ใช้งานได้" (Deploy) -> "การทำให้ใช้งานได้รายการใหม่" (New deployment)
 * 4. เลือกประเภทเป็น "เว็บแอป" (Web app)
 *    - ดำเนินการในฐานะ (Execute as): ฉัน (Me)
 *    - ผู้ที่มีสิทธิ์เข้าถึง (Who has access): ทุกคน (Anyone)
 * 5. คัดลอก URL เว็บแอป (ลงท้ายด้วย /exec) ไปวางในหน้าตั้งค่า Google Sheets ของเว็บแอป
 */

function getOrCreateSheets() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  var memberSheet = ss.getSheetByName('MEMBER');
  if (!memberSheet) {
    memberSheet = ss.insertSheet('MEMBER');
    memberSheet.appendRow([
      'member_id',
      'Email',
      'Prefix',
      'first_name',
      'last_name',
      'birth_date_masked',
      'created_at',
    ]);
    memberSheet.getRange(1, 1, 1, 7).setFontWeight('bold').setBackground('#0F766E').setFontColor('#FFFFFF');
  }

  var logSheet = ss.getSheetByName('ASSESSMENT_LOG');
  if (!logSheet) {
    logSheet = ss.insertSheet('ASSESSMENT_LOG');
    logSheet.appendRow([
      'log_id',
      'Email',
      'date_time',
      'q1',
      'q2',
      'q3',
      'q4',
      'q5',
      'q6',
      'q7',
      'q8',
      'q9',
      'total_score',
      'result_text',
    ]);
    logSheet.getRange(1, 1, 1, 14).setFontWeight('bold').setBackground('#0F766E').setFontColor('#FFFFFF');
  }

  return { memberSheet: memberSheet, logSheet: logSheet };
}

function doPost(e) {
  try {
    var payload = JSON.parse(e.postData.contents || '{}');
    var sheets = getOrCreateSheets();
    var action = payload.action;

    if (action === 'test') {
      return ContentService.createTextOutput(
        JSON.stringify({ ok: true, message: 'เชื่อมต่อ MEMBER และ ASSESSMENT_LOG สำเร็จ' })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    if (action === 'appendMember' && payload.data) {
      var m = payload.data;
      sheets.memberSheet.appendRow([
        m.member_id || '',
        m.Email || '',
        m.Prefix || '',
        m.first_name || '',
        m.last_name || '',
        m.birth_date_masked || '',
        m.created_at || '',
      ]);
    } else if (action === 'appendAssessment' && payload.data) {
      var a = payload.data;
      sheets.logSheet.appendRow([
        a.log_id || '',
        a.Email || '',
        a.date_time || '',
        a.q1,
        a.q2,
        a.q3,
        a.q4,
        a.q5,
        a.q6,
        a.q7,
        a.q8,
        a.q9,
        a.total_score,
        a.result_text || '',
      ]);
    } else if (action === 'syncAll') {
      var existingMemberIds = {};
      var memberValues = sheets.memberSheet.getDataRange().getValues();
      for (var i = 1; i < memberValues.length; i++) {
        existingMemberIds[String(memberValues[i][1]).toLowerCase()] = true;
      }
      var members = payload.members || [];
      members.forEach(function (m) {
        if (!existingMemberIds[String(m.Email).toLowerCase()]) {
          sheets.memberSheet.appendRow([
            m.member_id || '',
            m.Email || '',
            m.Prefix || '',
            m.first_name || '',
            m.last_name || '',
            m.birth_date_masked || '',
            m.created_at || '',
          ]);
        }
      });

      var existingLogIds = {};
      var logValues = sheets.logSheet.getDataRange().getValues();
      for (var j = 1; j < logValues.length; j++) {
        existingLogIds[String(logValues[j][0])] = true;
      }
      var assessments = payload.assessments || [];
      assessments.forEach(function (a) {
        if (!existingLogIds[String(a.log_id)]) {
          sheets.logSheet.appendRow([
            a.log_id || '',
            a.Email || '',
            a.date_time || '',
            a.q1,
            a.q2,
            a.q3,
            a.q4,
            a.q5,
            a.q6,
            a.q7,
            a.q8,
            a.q9,
            a.total_score,
            a.result_text || '',
          ]);
        }
      });
    }

    return ContentService.createTextOutput(
      JSON.stringify({ ok: true })
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: err.message })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}
`;
