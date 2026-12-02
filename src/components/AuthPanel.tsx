import { AlertCircle, CheckCircle2, Lock, Mail, UserPlus } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import type { MemberProfile } from '../types/assessment';
import { loginMember, registerMember, setAuthToken } from '../utils/api';

interface AuthPanelProps {
  onSuccess: (member: MemberProfile, message: string) => void;
  onCancel?: () => void;
}

const PREFIX_OPTIONS = ['นาย', 'นาง', 'นางสาว', 'อื่นๆ'];

export function AuthPanel({ onSuccess, onCancel }: AuthPanelProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [prefix, setPrefix] = useState('นางสาว');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const validateClientFields = (): string | null => {
    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      return 'กรุณากรอกอีเมลให้ถูกต้อง (เช่น fiita@gmail.com)';
    }
    if (mode === 'register') {
      if (!prefix.trim()) return 'กรุณาเลือกคำนำหน้าชื่อ';
      if (!firstName.trim()) return 'กรุณากรอกชื่อ (ไม่ระบุคำนำหน้า)';
      if (!lastName.trim()) return 'กรุณากรอกนามสกุล';
    }
    if (!/^\d{8}$/.test(birthDate.trim())) {
      return 'วันเดือนปีเกิด (รหัสผ่าน) ต้องเป็นตัวเลข 8 หลักรูปแบบ ววดดปปปป (เช่น 29102534)';
    }
    return null;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const validationError = validateClientFields();
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await loginMember({
          Email: email.trim(),
          birth_date: birthDate.trim(),
        });
        setAuthToken(res.token);
        onSuccess(
          res.member,
          `ยินดีต้อนรับ ${res.member.Prefix}${res.member.first_name} ${res.member.last_name}`
        );
      } else {
        const res = await registerMember({
          Email: email.trim(),
          Prefix: prefix.trim(),
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          birth_date: birthDate.trim(),
        });
        setAuthToken(res.token);
        const sheetNote = res.syncedToSheets
          ? ' และบันทึกข้อมูลสมาชิกไปยัง Google Sheets แล้ว'
          : '';
        onSuccess(res.member, `สมัครสมาชิกสำเร็จ${sheetNote}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถดำเนินการได้ กรุณาลองใหม่อีกครั้ง');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
      <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            {mode === 'login' ? 'เข้าสู่ระบบสมาชิก' : 'สมัครสมาชิกใหม่'}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            ใช้อีเมลและวันเดือนปีเกิด 8 หลัก (ววดดปปปป) เพื่อยืนยันตัวตนและเรียกดูประวัติ
          </p>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            กลับหน้าหลัก
          </button>
        )}
      </div>

      {/* Mode Switcher */}
      <div className="mt-5 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
        <button
          type="button"
          onClick={() => {
            setMode('login');
            setError(null);
          }}
          className={`rounded-md py-2 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
            mode === 'login'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          เข้าสู่ระบบ
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('register');
            setError(null);
          }}
          className={`rounded-md py-2 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
            mode === 'register'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          สมัครสมาชิกใหม่
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
        <div>
          <label htmlFor="auth-email" className="block text-sm font-medium text-slate-700">
            อีเมล (Email) <span className="text-red-600">*</span>
          </label>
          <div className="relative mt-1.5">
            <Mail
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="example@gmail.com"
              className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>
        </div>

        {mode === 'register' && (
          <>
            <div>
              <label htmlFor="auth-prefix" className="block text-sm font-medium text-slate-700">
                คำนำหน้า (Prefix) <span className="text-red-600">*</span>
              </label>
              <select
                id="auth-prefix"
                value={prefix}
                onChange={(e) => setPrefix(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              >
                {PREFIX_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="auth-firstname" className="block text-sm font-medium text-slate-700">
                  ชื่อ (ภาษาไทย) <span className="text-red-600">*</span>
                </label>
                <input
                  id="auth-firstname"
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="เช่น กนิษฐิกา"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>

              <div>
                <label htmlFor="auth-lastname" className="block text-sm font-medium text-slate-700">
                  นามสกุล (ภาษาไทย) <span className="text-red-600">*</span>
                </label>
                <input
                  id="auth-lastname"
                  type="text"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="เช่น สิทธิยะ"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>
            </div>
          </>
        )}

        <div>
          <label htmlFor="auth-birthdate" className="block text-sm font-medium text-slate-700">
            วันเดือนปีเกิด 8 หลัก (ใช้เป็นรหัสผ่าน) <span className="text-red-600">*</span>
          </label>
          <div className="relative mt-1.5">
            <Lock
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="auth-birthdate"
              type="password"
              inputMode="numeric"
              maxLength={8}
              required
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value.replace(/\D/g, '').slice(0, 8))}
              placeholder="ววดดปปปป เช่น 29102534"
              className="font-mono-num w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            ตัวอย่าง: เกิดวันที่ 29 ตุลาคม 2534 ให้กรอก <span className="font-mono-num font-medium text-slate-700">29102534</span>
          </p>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
        >
          {mode === 'login' ? (
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          ) : (
            <UserPlus className="h-4 w-4" aria-hidden="true" />
          )}
          {loading
            ? 'กำลังตรวจสอบข้อมูล...'
            : mode === 'login'
              ? 'เข้าสู่ระบบ'
              : 'ยืนยันการสมัครสมาชิก'}
        </button>
      </form>
    </div>
  );
}
