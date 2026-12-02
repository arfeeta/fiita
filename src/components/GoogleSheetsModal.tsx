import { AlertCircle, Check, CheckCircle2, Copy, RefreshCw, X } from 'lucide-react';
import { useState } from 'react';
import { GOOGLE_APPS_SCRIPT_CODE } from '../data/appsScriptTemplate';
import type { MemberProfile, SheetsStatus } from '../types/assessment';
import { saveSheetsWebhook, syncAllToSheets } from '../utils/api';

interface GoogleSheetsModalProps {
  open: boolean;
  onClose: () => void;
  status: SheetsStatus | null;
  member: MemberProfile | null;
  onStatusUpdated: (status: SheetsStatus) => void;
  onRequireAuth: () => void;
}

export function GoogleSheetsModal({
  open,
  onClose,
  status,
  member,
  onStatusUpdated,
  onRequireAuth,
}: GoogleSheetsModalProps) {
  const [webhookInput, setWebhookInput] = useState('');
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_CODE);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('ไม่สามารถคัดลอกอัตโนมัติได้ กรุณาคัดลอกโค้ดจากกล่องด้านล่างด้วยตนเอง');
    }
  };

  const handleSaveWebhook = async () => {
    if (!member) {
      onClose();
      onRequireAuth();
      return;
    }
    setError(null);
    setSuccessMsg(null);
    setSaving(true);
    try {
      const res = await saveSheetsWebhook(webhookInput.trim());
      let finalStatus = res.status;
      let msg = res.message || 'เชื่อมต่อ Google Sheets สำเร็จ';
      try {
        const syncRes = await syncAllToSheets();
        finalStatus = syncRes.status;
        msg = `${msg} · ${syncRes.message}`;
      } catch {
        // Initial test passed; subsequent sync can be retried
      }
      onStatusUpdated(finalStatus);
      setSuccessMsg(msg);
      setWebhookInput('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถบันทึกการเชื่อมต่อได้');
    } finally {
      setSaving(false);
    }
  };

  const handleDisconnect = async () => {
    if (!member) return;
    setError(null);
    setSuccessMsg(null);
    setSaving(true);
    try {
      const res = await saveSheetsWebhook(null);
      onStatusUpdated(res.status);
      setSuccessMsg('ยกเลิกการเชื่อมต่อ URL แล้ว');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถยกเลิกได้');
    } finally {
      setSaving(false);
    }
  };

  const handleSyncAll = async () => {
    if (!member) {
      onClose();
      onRequireAuth();
      return;
    }
    setError(null);
    setSuccessMsg(null);
    setSyncing(true);
    try {
      const res = await syncAllToSheets();
      onStatusUpdated(res.status);
      setSuccessMsg(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถซิงค์ข้อมูลได้');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sheets-modal-title"
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 id="sheets-modal-title" className="font-display text-lg font-bold text-slate-900">
              เชื่อมต่อฐานข้อมูล Google Sheets (MEMBER & ASSESSMENT_LOG)
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              บันทึกข้อมูลสมาชิกใหม่และผลการประเมิน 9Q ลง Google Sheet ของคุณโดยอัตโนมัติ
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างตั้งค่า"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-5">
          {/* Current Status Box */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-slate-700">
                สถานะ:{' '}
                <span className={status?.connected ? 'text-emerald-700 font-semibold' : 'text-slate-900 font-semibold'}>
                  {status?.mode === 'service_account'
                    ? 'เชื่อมต่อ Google Sheets API แล้ว'
                    : status?.connected
                      ? 'เชื่อมต่อ Google Sheets (Apps Script) แล้ว'
                      : 'ยังไม่ได้เชื่อมต่อ Google Sheets'}
                </span>
              </span>
              {status?.webhookUrlMasked && (
                <span className="font-mono-num text-xs text-slate-500">{status.webhookUrlMasked}</span>
              )}
              {status?.spreadsheetIdMasked && (
                <span className="font-mono-num text-xs text-slate-500">Sheet ID: {status.spreadsheetIdMasked}</span>
              )}
            </div>
            {status?.lastSyncMessage && (
              <p className="mt-1.5 text-xs text-slate-600">
                อัปเดตล่าสุด: {status.lastSyncMessage} {status.lastSyncAt ? `(${status.lastSyncAt})` : ''}
              </p>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Setup Guide */}
          <div className="space-y-2.5 text-xs text-slate-700">
            <p className="text-sm font-semibold text-slate-900">ขั้นตอนการเชื่อมต่อ Google Sheet จริง (ทำครั้งเดียว)</p>
            <ol className="list-decimal space-y-1.5 pl-5 leading-relaxed">
              <li>เปิด Google Sheet ของคุณ แล้วไปที่เมนู <span className="font-semibold">ส่วนขยาย (Extensions) &gt; Apps Script</span></li>
              <li>กดปุ่มคัดลอกโค้ดด้านล่าง แล้วนำไปวางทับโค้ดเดิมใน Apps Script จากนั้นกดบันทึก</li>
              <li>กด <span className="font-semibold">ทำให้ใช้งานได้ (Deploy) &gt; รายการใหม่ &gt; เว็บแอป (Web app)</span> โดยตั้งสิทธิ์ผู้เข้าถึงเป็น <span className="font-semibold">ทุกคน (Anyone)</span></li>
              <li>นำ Web App URL ที่ลงท้ายด้วย <span className="font-mono-num">/exec</span> มาวางในช่องด้านล่างแล้วกดเชื่อมต่อ</li>
            </ol>

            <div className="relative mt-2">
              <div className="flex items-center justify-between rounded-t-lg border border-b-0 border-slate-200 bg-slate-100 px-3 py-2">
                <span className="font-mono-num text-[11px] font-medium text-slate-700">Code.gs (Apps Script)</span>
                <button
                  type="button"
                  onClick={handleCopyScript}
                  className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                  {copied ? 'คัดลอกแล้ว' : 'คัดลอกโค้ด'}
                </button>
              </div>
              <pre className="font-mono-num max-h-40 overflow-auto rounded-b-lg border border-slate-200 bg-slate-900 p-3 text-[11px] leading-relaxed text-slate-100">
                {GOOGLE_APPS_SCRIPT_CODE}
              </pre>
            </div>
          </div>

          {/* Webhook Input */}
          <div className="space-y-2.5 border-t border-slate-100 pt-4">
            <label htmlFor="sheets-webhook-input" className="block text-sm font-medium text-slate-800">
              Google Apps Script Web App URL
            </label>
            {!member && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                <span>กรุณาเข้าสู่ระบบสมาชิกก่อนบันทึกการเชื่อมต่อหรือซิงค์ข้อมูล</span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRequireAuth();
                  }}
                  className="rounded-md bg-amber-700 px-3 py-1 font-semibold text-white hover:bg-amber-800 cursor-pointer"
                >
                  เข้าสู่ระบบทันที
                </button>
              </div>
            )}
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id="sheets-webhook-input"
                type="url"
                value={webhookInput}
                onChange={(e) => setWebhookInput(e.target.value)}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="font-mono-num flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
              <button
                type="button"
                onClick={handleSaveWebhook}
                disabled={saving || !webhookInput.trim()}
                className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                {saving ? 'กำลังเชื่อมต่อและซิงค์...' : 'บันทึกและซิงค์ทันที'}
              </button>
            </div>

            {status?.connected && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleSyncAll}
                  disabled={syncing}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100 cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                  {syncing ? 'กำลังซิงค์...' : 'ซิงค์ประวัติของคุณทั้งหมดขึ้น Google Sheets'}
                </button>

                {!status.hasEnvWebhook && (
                  <button
                    type="button"
                    onClick={handleDisconnect}
                    disabled={saving}
                    className="text-xs font-medium text-red-600 hover:underline cursor-pointer"
                  >
                    ยกเลิกการเชื่อมต่อ URL
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
