import { BarChart3, CheckCircle2, History, PhoneCall, RefreshCw, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { QUESTIONS_9Q, interpret9Q } from '../data/questions9q';
import type { AssessmentLog, SheetsStatus } from '../types/assessment';
import { syncAllToSheets } from '../utils/api';

interface ResultViewProps {
  assessment: AssessmentLog;
  sheetsConnected: boolean;
  onOpenSheetsModal: () => void;
  onSheetsSynced: (status: SheetsStatus) => void;
  onRetake: () => void;
  onViewHistory: () => void;
  onViewDashboard: () => void;
}

export function ResultView({
  assessment,
  sheetsConnected,
  onOpenSheetsModal,
  onSheetsSynced,
  onRetake,
  onViewHistory,
  onViewDashboard,
}: ResultViewProps) {
  const [syncing, setSyncing] = useState(false);
  const [syncedNow, setSyncedNow] = useState(Boolean(assessment.synced_to_sheets));
  const [syncError, setSyncError] = useState<string | null>(null);

  const result = interpret9Q(assessment.total_score, assessment.q9);
  const progressRatio = Math.min(1, Math.max(0, assessment.total_score / 27));
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progressRatio);

  const handleManualSync = async () => {
    if (!sheetsConnected) {
      onOpenSheetsModal();
      return;
    }
    setSyncing(true);
    setSyncError(null);
    try {
      const res = await syncAllToSheets();
      setSyncedNow(true);
      onSheetsSynced(res.status);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'ซิงค์ไม่สำเร็จ');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Mandatory 1323 Hotline Banner when score >= 13 or q9 > 0 */}
      {result.needsHotline1323 && (
        <section
          role="alert"
          className="rounded-2xl border border-red-300 bg-red-50 p-6 text-red-950"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3">
              <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-red-600" aria-hidden="true" />
              <div className="space-y-1.5">
                <h2 className="text-base font-bold text-red-900">
                  คำแนะนำเร่งด่วน: ควรขอรับคำปรึกษาจากผู้เชี่ยวชาญ
                </h2>
                {result.hotlineReason && (
                  <p className="text-sm text-red-800">{result.hotlineReason}</p>
                )}
                <p className="text-sm leading-relaxed text-red-900">
                  คุณไม่จำเป็นต้องเผชิญกับความรู้สึกนี้เพียงลำพัง สามารถโทรปรึกษานักจิตวิทยาและผู้เชี่ยวชาญได้ฟรีตลอด 24 ชั่วโมง
                </p>
              </div>
            </div>

            <a
              href="tel:1323"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 px-5 py-3 text-sm font-bold text-white hover:bg-red-700 transition-colors whitespace-nowrap shrink-0"
            >
              <PhoneCall className="h-4 w-4" aria-hidden="true" />
              สายด่วนสุขภาพจิต 1323
            </a>
          </div>
        </section>
      )}

      {/* Primary Visual Score & Emoji Result Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 text-xs text-slate-500">
          <span>
            รหัสอ้างอิง:{' '}
            <span className="font-mono-num font-medium text-slate-700">{assessment.log_id}</span>
            <span aria-hidden="true"> · </span>
            <span className="font-mono-num">บันทึกเมื่อ {assessment.date_time}</span>
          </span>

          {syncedNow ? (
            <span className="font-medium text-emerald-700">ซิงค์เข้า Google Sheets แล้ว</span>
          ) : (
            <button
              type="button"
              onClick={handleManualSync}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 rounded-md border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800 hover:bg-teal-100 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`h-3 w-3 ${syncing ? 'animate-spin' : ''}`} aria-hidden="true" />
              {sheetsConnected
                ? syncing
                  ? 'กำลังซิงค์...'
                  : 'ซิงค์เข้า Google Sheets'
                : 'เชื่อมต่อเพื่อซิงค์ Google Sheets'}
            </button>
          )}
        </div>

        {syncError && (
          <p className="mt-3 text-xs text-red-700">{syncError}</p>
        )}

        <div className="mt-6 grid gap-8 md:grid-cols-12 md:items-center">
          {/* SVG Visual Score Gauge */}
          <div className="flex flex-col items-center justify-center md:col-span-5">
            <div className="relative flex h-40 w-40 items-center justify-center">
              <svg className="h-40 w-40 -rotate-90" viewBox="0 0 140 140" aria-hidden="true">
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke="#E2E8F0"
                  strokeWidth="12"
                />
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke={result.accentHex}
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-3xl" role="img" aria-label={result.shortLabel}>
                  {result.emoji}
                </span>
                <span className="font-mono-num mt-1 text-2xl font-bold text-slate-900">
                  {assessment.total_score}
                  <span className="text-sm font-normal text-slate-500"> / 27</span>
                </span>
              </div>
            </div>
          </div>

          {/* Interpretation Summary */}
          <div className="space-y-3 md:col-span-7">
            <p className={`text-sm font-semibold ${result.badgeColorClass}`}>
              ผลการประเมิน · {result.shortLabel}
            </p>
            <h1 className="font-display text-2xl font-bold text-slate-900 [text-wrap:balance]">
              {result.resultText}
            </h1>
            <p className="text-sm leading-relaxed text-slate-600">{result.summary}</p>

            {/* 4-level visual bar indicator */}
            <div className="pt-2">
              <div className="grid grid-cols-4 gap-1.5 text-center text-[11px]">
                <div
                  className={`rounded py-1 font-medium ${
                    result.level === 'minimal'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  &lt; 7 ปกติ
                </div>
                <div
                  className={`rounded py-1 font-medium ${
                    result.level === 'mild'
                      ? 'bg-amber-600 text-white'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  7–12 น้อย
                </div>
                <div
                  className={`rounded py-1 font-medium ${
                    result.level === 'moderate'
                      ? 'bg-orange-600 text-white'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  13–18 ปานกลาง
                </div>
                <div
                  className={`rounded py-1 font-medium ${
                    result.level === 'severe'
                      ? 'bg-red-600 text-white'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  ≥ 19 รุนแรง
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Recommendations Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <h2 className="text-base font-bold text-slate-900">
          คำแนะนำในการดูแลสุขภาพจิตตามผลการประเมิน
        </h2>
        <ul className="mt-4 space-y-3">
          {result.recommendations.map((rec, idx) => (
            <li key={idx} className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-700">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" aria-hidden="true" />
              <span>{rec}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Itemized Score Breakdown */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <h2 className="text-base font-bold text-slate-900">รายละเอียดคะแนนรายข้อ (Q1–Q9)</h2>
        <div className="mt-4 divide-y divide-slate-100">
          {QUESTIONS_9Q.map((q) => {
            const score = assessment[q.key];
            return (
              <div key={q.key} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                <span className="text-slate-700">
                  <span className="font-mono-num mr-2 font-semibold text-slate-900">{q.number}.</span>
                  {q.shortTitle}
                </span>
                <span className="font-mono-num shrink-0 font-semibold text-slate-900">
                  {score} / 3
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Next Step Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onRetake}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          ทำแบบประเมินอีกครั้ง
        </button>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onViewHistory}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <History className="h-4 w-4" aria-hidden="true" />
            ดูประวัติการประเมินของฉัน
          </button>

          <button
            type="button"
            onClick={onViewDashboard}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 cursor-pointer"
          >
            <BarChart3 className="h-4 w-4" aria-hidden="true" />
            ดูแดชบอร์ดสถิติ
          </button>
        </div>
      </div>
    </div>
  );
}
