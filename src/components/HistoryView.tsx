import { AlertCircle, CheckCircle2, Download, Eye, PhoneCall, RefreshCw, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { QUESTIONS_9Q, SCORE_OPTIONS, interpret9Q } from '../data/questions9q';
import type { AssessmentLog, MemberProfile, SeverityLevel, SheetsStatus } from '../types/assessment';
import { downloadAssessmentCsv, fetchMyAssessments, syncAllToSheets } from '../utils/api';

interface HistoryViewProps {
  member: MemberProfile;
  sheetsConnected: boolean;
  onOpenSheetsModal: () => void;
  onSheetsSynced: (status: SheetsStatus) => void;
  onStartAssessment: () => void;
}

export function HistoryView({
  member,
  sheetsConnected,
  onOpenSheetsModal,
  onSheetsSynced,
  onStartAssessment,
}: HistoryViewProps) {
  const [records, setRecords] = useState<AssessmentLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [syncSuccess, setSyncSuccess] = useState<string | null>(null);
  const [searchEmail, setSearchEmail] = useState(member.Email);
  const [levelFilter, setLevelFilter] = useState<'all' | SeverityLevel>('all');
  const [selectedLog, setSelectedLog] = useState<AssessmentLog | null>(null);
  const [exporting, setExporting] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const loadRecords = async (emailQuery?: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchMyAssessments(emailQuery);
      setRecords(res.assessments);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถโหลดประวัติการประเมินได้');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadRecords();
  }, [member.Email]);

  const handleSearchEmail = () => {
    const trimmed = searchEmail.trim();
    if (!trimmed) {
      void loadRecords();
      return;
    }
    void loadRecords(trimmed);
  };

  const handleExportCsv = async () => {
    setExporting(true);
    setError(null);
    try {
      await downloadAssessmentCsv();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถส่งออกไฟล์ CSV ได้');
    } finally {
      setExporting(false);
    }
  };

  const handleSyncSheets = async () => {
    if (!sheetsConnected) {
      onOpenSheetsModal();
      return;
    }
    setSyncing(true);
    setError(null);
    setSyncSuccess(null);
    try {
      const res = await syncAllToSheets();
      onSheetsSynced(res.status);
      setSyncSuccess(res.message);
      await loadRecords();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถซิงค์ข้อมูลขึ้น Google Sheets ได้');
    } finally {
      setSyncing(false);
    }
  };

  const filteredRecords = records.filter((item) =>
    levelFilter === 'all' ? true : item.severity_level === levelFilter
  );

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900">
              ประวัติการประเมินรายบุคคล
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              บัญชีผู้ใช้งาน: {member.Prefix}
              {member.first_name} {member.last_name} · {member.Email}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleSyncSheets}
              disabled={syncing}
              className="inline-flex items-center gap-2 rounded-lg border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100 disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} aria-hidden="true" />
              {sheetsConnected
                ? syncing
                  ? 'กำลังซิงค์...'
                  : 'ซิงค์เข้า Google Sheets'
                : 'ตั้งค่าซิงค์ Google Sheets'}
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={exporting || records.length === 0}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              {exporting ? 'กำลังดาวน์โหลด...' : 'ส่งออก CSV'}
            </button>
            <button
              type="button"
              onClick={onStartAssessment}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer whitespace-nowrap"
            >
              ทำแบบประเมินใหม่
            </button>
          </div>
        </div>

        {syncSuccess && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <span>{syncSuccess}</span>
          </div>
        )}

        {/* Email Verification Lookup & Severity Filter */}
        <div className="mt-5 flex flex-col gap-3 border-t border-slate-100 pt-4 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-1 items-center gap-2 max-w-md">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="email"
                value={searchEmail}
                onChange={(e) => setSearchEmail(e.target.value)}
                aria-label="ค้นหาประวัติด้วยอีเมลของคุณ"
                placeholder="ยืนยันอีเมลเพื่อค้นหาประวัติ"
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>
            <button
              type="button"
              onClick={handleSearchEmail}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
            >
              เรียกดูประวัติ
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(
              [
                { id: 'all', label: 'ทั้งหมด' },
                { id: 'minimal', label: 'ปกติ' },
                { id: 'mild', label: 'น้อย' },
                { id: 'moderate', label: 'ปานกลาง' },
                { id: 'severe', label: 'รุนแรง' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setLevelFilter(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  levelFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Records Table / States */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        {loading ? (
          <div className="divide-y divide-slate-100 p-6 space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-10 animate-pulse rounded bg-slate-100" />
            ))}
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-base font-semibold text-slate-900">
              ยังไม่มีประวัติการทำแบบประเมินในรายการที่เลือก
            </p>
            <p className="mt-1 text-sm text-slate-500">
              เมื่อคุณทำแบบประเมินโรคซึมเศร้า 9Q เสร็จสิ้น ผลคะแนนและคำแนะนำจะถูกบันทึกไว้ที่นี่
            </p>
            <button
              type="button"
              onClick={onStartAssessment}
              className="mt-4 inline-flex items-center rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 cursor-pointer"
            >
              เริ่มทำแบบประเมินครั้งแรก
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">รหัส (log_id)</th>
                  <th className="px-4 py-3">วันเวลาที่ประเมิน</th>
                  <th className="px-4 py-3 text-right">คะแนนรวม</th>
                  <th className="px-4 py-3">ผลการแปลระดับอาการ</th>
                  <th className="px-4 py-3 text-right">รายละเอียด</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRecords.map((log) => {
                  const info = interpret9Q(log.total_score, log.q9);
                  return (
                    <tr key={log.log_id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="font-mono-num px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                        {log.log_id}
                      </td>
                      <td className="font-mono-num px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                        {log.date_time}
                      </td>
                      <td className="font-mono-num px-4 py-3 text-right font-bold text-slate-900 whitespace-nowrap">
                        {log.total_score} / 27
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span aria-hidden="true">{info.emoji}</span>
                          <span className={`font-medium ${info.badgeColorClass}`}>
                            {log.result_text}
                          </span>
                          {log.needs_hotline && (
                            <span className="text-xs font-medium text-red-600 whitespace-nowrap">
                              · แนะนำสายด่วน 1323
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedLog(log)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          ดูรายข้อ
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Itemized Detail Modal */}
      {selectedLog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="log-detail-title"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2 id="log-detail-title" className="font-display text-lg font-bold text-slate-900">
                  รายละเอียดผลการประเมิน {selectedLog.log_id}
                </h2>
                <p className="font-mono-num mt-0.5 text-xs text-slate-500">
                  {selectedLog.date_time} · คะแนนรวม {selectedLog.total_score} / 27
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                aria-label="ปิดหน้าต่าง"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {(() => {
              const info = interpret9Q(selectedLog.total_score, selectedLog.q9);
              return (
                <div className="mt-4 space-y-4">
                  <div className={`rounded-xl border p-4 ${info.surfaceClass}`}>
                    <p className="text-sm font-bold text-slate-900">
                      <span className="mr-2" aria-hidden="true">{info.emoji}</span>
                      {selectedLog.result_text}
                    </p>
                    <p className="mt-1 text-xs text-slate-700">{info.summary}</p>
                  </div>

                  {info.needsHotline1323 && (
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-900">
                      <span>{info.hotlineReason}</span>
                      <a
                        href="tel:1323"
                        className="inline-flex items-center gap-1 rounded-md bg-red-600 px-3 py-1.5 font-semibold text-white whitespace-nowrap shrink-0"
                      >
                        <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
                        โทร 1323
                      </a>
                    </div>
                  )}

                  <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                    {QUESTIONS_9Q.map((q) => {
                      const val = selectedLog[q.key];
                      const optionLabel = SCORE_OPTIONS.find((o) => o.value === val)?.label || '';
                      return (
                        <div key={q.key} className="flex items-start justify-between gap-4 px-4 py-2.5 text-xs sm:text-sm">
                          <span className="text-slate-700">
                            <span className="font-mono-num mr-1.5 font-semibold text-slate-900">
                              {q.number}.
                            </span>
                            {q.text}
                          </span>
                          <span className="font-mono-num shrink-0 font-semibold text-slate-900">
                            {val} ({optionLabel})
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
