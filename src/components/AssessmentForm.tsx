import { AlertCircle, CheckCircle2, RotateCcw } from 'lucide-react';
import { motion, MotionConfig } from 'motion/react';
import { useState } from 'react';
import { QUESTIONS_9Q, SCORE_OPTIONS } from '../data/questions9q';
import type { AssessmentLog, AssessmentScores, MemberProfile } from '../types/assessment';
import { submitAssessment } from '../utils/api';

interface AssessmentFormProps {
  member: MemberProfile;
  onComplete: (assessment: AssessmentLog) => void;
}

type DraftAnswers = Partial<Record<keyof AssessmentScores, number>>;

const OPTION_3D_THEMES: Record<
  0 | 1 | 2 | 3,
  {
    idle: string;
    selected: string;
    subtextIdle: string;
    subtextSelected: string;
    ringFocus: string;
  }
> = {
  0: {
    idle: 'border-sky-300 bg-gradient-to-b from-sky-50 to-sky-100/90 text-sky-950 shadow-[0_5px_0_#7dd3fc,0_8px_14px_-6px_rgba(14,165,233,0.28)] hover:from-sky-100 hover:to-sky-200/80',
    selected:
      'border-blue-600 bg-gradient-to-b from-sky-400 to-blue-600 text-white shadow-[0_6px_0_#1d4ed8,0_14px_22px_-6px_rgba(37,99,235,0.45)] ring-2 ring-inset ring-white/40',
    subtextIdle: 'text-sky-800/80',
    subtextSelected: 'text-sky-50',
    ringFocus: 'focus-visible:ring-sky-500',
  },
  1: {
    idle: 'border-amber-300 bg-gradient-to-b from-yellow-50 to-amber-100/90 text-amber-950 shadow-[0_5px_0_#fcd34d,0_8px_14px_-6px_rgba(245,158,11,0.28)] hover:from-yellow-100 hover:to-amber-200/80',
    selected:
      'border-amber-600 bg-gradient-to-b from-yellow-300 to-amber-400 text-slate-950 shadow-[0_6px_0_#d97706,0_14px_22px_-6px_rgba(217,119,6,0.42)] ring-2 ring-inset ring-white/60',
    subtextIdle: 'text-amber-900/75',
    subtextSelected: 'text-amber-950/90',
    ringFocus: 'focus-visible:ring-amber-500',
  },
  2: {
    idle: 'border-pink-300 bg-gradient-to-b from-pink-50 to-pink-100/90 text-pink-950 shadow-[0_5px_0_#f9a8d4,0_8px_14px_-6px_rgba(236,72,153,0.28)] hover:from-pink-100 hover:to-pink-200/80',
    selected:
      'border-rose-600 bg-gradient-to-b from-pink-400 to-rose-500 text-white shadow-[0_6px_0_#be123c,0_14px_22px_-6px_rgba(225,29,72,0.45)] ring-2 ring-inset ring-white/40',
    subtextIdle: 'text-pink-900/75',
    subtextSelected: 'text-pink-50',
    ringFocus: 'focus-visible:ring-pink-500',
  },
  3: {
    idle: 'border-purple-300 bg-gradient-to-b from-purple-50 to-purple-100/90 text-purple-950 shadow-[0_5px_0_#d8b4fe,0_8px_14px_-6px_rgba(147,51,234,0.28)] hover:from-purple-100 hover:to-purple-200/80',
    selected:
      'border-violet-700 bg-gradient-to-b from-purple-500 to-violet-600 text-white shadow-[0_6px_0_#5b21b6,0_14px_22px_-6px_rgba(109,40,217,0.45)] ring-2 ring-inset ring-white/40',
    subtextIdle: 'text-purple-900/75',
    subtextSelected: 'text-purple-50',
    ringFocus: 'focus-visible:ring-purple-500',
  },
};

export function AssessmentForm({ member, onComplete }: AssessmentFormProps) {
  const [answers, setAnswers] = useState<DraftAnswers>({});
  const [missingKeys, setMissingKeys] = useState<(keyof AssessmentScores)[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const answeredCount = QUESTIONS_9Q.filter((q) => typeof answers[q.key] === 'number').length;
  const progressPercent = Math.round((answeredCount / QUESTIONS_9Q.length) * 100);

  const handleSelect = (key: keyof AssessmentScores, value: number) => {
    setAnswers((prev) => ({ ...prev, [key]: value }));
    setMissingKeys((prev) => prev.filter((k) => k !== key));
    if (error) setError(null);
  };

  const handleReset = () => {
    setAnswers({});
    setMissingKeys([]);
    setError(null);
  };

  const handleSubmit = async () => {
    const missing = QUESTIONS_9Q.filter((q) => typeof answers[q.key] !== 'number').map((q) => q.key);
    if (missing.length > 0) {
      setMissingKeys(missing);
      setError(`กรุณาตอบแบบประเมินให้ครบทั้ง 9 ข้อ (ยังขาดอีก ${missing.length} ข้อ)`);
      const firstMissingEl = document.getElementById(`question-${missing[0]}`);
      firstMissingEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const payload: AssessmentScores = {
        q1: answers.q1!,
        q2: answers.q2!,
        q3: answers.q3!,
        q4: answers.q4!,
        q5: answers.q5!,
        q6: answers.q6!,
        q7: answers.q7!,
        q8: answers.q8!,
        q9: answers.q9!,
      };
      const res = await submitAssessment(payload);
      onComplete(res.assessment);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถบันทึกแบบประเมินได้ กรุณาลองใหม่');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="mx-auto max-w-3xl space-y-6">
        {/* Header & Progress Bar */}
        <div className="rounded-2xl border-2 border-violet-300 bg-white p-6 shadow-[0_6px_20px_-6px_rgba(139,92,246,0.22)]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900">
                แบบประเมินโรคซึมเศร้า (9Q)
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                ผู้ทำแบบประเมิน: {member.Prefix}
                {member.first_name} {member.last_name} · {member.Email}
              </p>
            </div>
            <div className="text-left sm:text-right">
              <span className="font-mono-num text-sm font-semibold text-teal-700">
                ตอบแล้ว {answeredCount} / 9 ข้อ
              </span>
              <p className="text-xs text-slate-500">เลือกคำตอบที่ตรงกับความรู้สึกในช่วง 2 สัปดาห์ที่ผ่านมา</p>
            </div>
          </div>

          <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
            <div
              className="h-full rounded-full bg-teal-600 transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {/* 9 Questions List */}
        <div className="space-y-5">
          {QUESTIONS_9Q.map((q) => {
            const selectedValue = answers[q.key];
            const isMissing = missingKeys.includes(q.key);
            const selectedFrameClass =
              selectedValue === 0
                ? 'border-sky-400 shadow-[0_6px_20px_-6px_rgba(14,165,233,0.28)]'
                : selectedValue === 1
                  ? 'border-amber-400 shadow-[0_6px_20px_-6px_rgba(245,158,11,0.28)]'
                  : selectedValue === 2
                    ? 'border-pink-400 shadow-[0_6px_20px_-6px_rgba(236,72,153,0.28)]'
                    : selectedValue === 3
                      ? 'border-purple-400 shadow-[0_6px_20px_-6px_rgba(147,51,234,0.28)]'
                      : 'border-violet-300 shadow-[0_6px_18px_-6px_rgba(139,92,246,0.2)]';
            return (
              <fieldset
                key={q.key}
                id={`question-${q.key}`}
                className={`rounded-2xl border-2 bg-white p-5 sm:p-6 transition-colors ${
                  isMissing
                    ? 'border-red-500 bg-red-50/30 shadow-[0_6px_18px_-6px_rgba(239,68,68,0.22)]'
                    : selectedFrameClass
                }`}
              >
                <legend className="sr-only">
                  ข้อที่ {q.number} {q.text}
                </legend>

                <div className="flex items-start justify-between gap-3">
                  <p className="text-base font-medium leading-relaxed text-slate-900">
                    <span className="font-mono-num mr-2 inline-block font-bold text-teal-700">
                      {q.number}.
                    </span>
                    {q.text}
                  </p>
                  {isMissing && (
                    <span className="shrink-0 text-xs font-medium text-red-600">
                      กรุณาเลือกคำตอบ
                    </span>
                  )}
                </div>

                <div className="mt-5 grid gap-3.5 pb-1.5 sm:grid-cols-2 lg:grid-cols-4">
                  {SCORE_OPTIONS.map((opt) => {
                    const isSelected = selectedValue === opt.value;
                    const theme = OPTION_3D_THEMES[opt.value];
                    return (
                      <motion.button
                        key={opt.value}
                        type="button"
                        onClick={() => handleSelect(q.key, opt.value)}
                        aria-pressed={isSelected}
                        initial={false}
                        animate={
                          isSelected
                            ? { y: -5, scale: 1.04 }
                            : { y: 0, scale: 1 }
                        }
                        whileHover={{ y: -4, scale: 1.03 }}
                        whileTap={{ y: 3, scale: 0.96 }}
                        transition={{
                          type: 'spring',
                          stiffness: 460,
                          damping: 18,
                          mass: 0.7,
                        }}
                        className={`relative flex flex-col items-start rounded-2xl border-2 px-4 py-3.5 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${theme.ringFocus} ${
                          isSelected ? theme.selected : theme.idle
                        }`}
                      >
                        <span className="text-sm font-bold tracking-tight">{opt.label}</span>
                        <span
                          className={`font-mono-num mt-0.5 text-xs font-medium ${
                            isSelected ? theme.subtextSelected : theme.subtextIdle
                          }`}
                        >
                          {opt.description}
                        </span>
                      </motion.button>
                    );
                  })}
                </div>
              </fieldset>
            );
          })}
        </div>

      {/* Submit Actions */}
      <div className="flex flex-col-reverse gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={handleReset}
          disabled={submitting}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          ล้างคำตอบทั้งหมด
        </button>

        <button
          type="button"
          onClick={handleSubmit}
          disabled={submitting}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-6 py-3 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
        >
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          {submitting ? 'กำลังคำนวณและบันทึกผล...' : 'ส่งแบบประเมินและดูผลลัพธ์'}
        </button>
      </div>
      </div>
    </MotionConfig>
  );
}
