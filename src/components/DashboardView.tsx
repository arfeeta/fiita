import { AlertTriangle, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { AssessmentLog, MemberProfile, StatsOverview } from '../types/assessment';
import { fetchMyAssessments, fetchStatsOverview } from '../utils/api';

interface DashboardViewProps {
  member: MemberProfile | null;
  onStartAssessment: () => void;
  onOpenAuth: () => void;
}

export function DashboardView({
  member,
  onStartAssessment,
  onOpenAuth,
}: DashboardViewProps) {
  const [stats, setStats] = useState<StatsOverview | null>(null);
  const [myLogs, setMyLogs] = useState<AssessmentLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const statsRes = await fetchStatsOverview();
      setStats(statsRes.stats);
      if (member) {
        const myRes = await fetchMyAssessments();
        setMyLogs(myRes.assessments);
      } else {
        setMyLogs([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลสถิติได้');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [member?.Email]);

  const personalChartPoints = [...myLogs].reverse().slice(-10);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            แดชบอร์ดสถิติการเข้าประเมิน 9Q
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            แสดงสถิติภาพรวมแบบไม่ระบุตัวตนเพื่อรักษาความลับข้อมูลสุขภาพของผู้ใช้งาน
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadData()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          รีเฟรชข้อมูล
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* 4 KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">จำนวนครั้งที่ประเมินทั้งหมด</p>
          <p className="font-mono-num mt-2 text-3xl font-bold text-slate-900">
            {stats ? stats.totalAssessments.toLocaleString('th-TH') : '0'}
          </p>
          <p className="mt-1 text-xs text-slate-500">ครั้ง</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">สมาชิกทั้งหมดในระบบ</p>
          <p className="font-mono-num mt-2 text-3xl font-bold text-slate-900">
            {stats ? stats.totalMembers.toLocaleString('th-TH') : '0'}
          </p>
          <p className="mt-1 text-xs text-slate-500">คน</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">คะแนนเฉลี่ย 9Q</p>
          <p className="font-mono-num mt-2 text-3xl font-bold text-slate-900">
            {stats ? stats.averageScore.toFixed(1) : '0.0'}
            <span className="ml-1 text-sm font-normal text-slate-500">/ 27</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">คะแนนเฉลี่ยต่อครั้ง</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">กลุ่มเฝ้าระวัง (สายด่วน 1323)</p>
          <p className="font-mono-num mt-2 text-3xl font-bold text-orange-700">
            {stats ? stats.atRiskCount.toLocaleString('th-TH') : '0'}
            <span className="ml-1.5 text-sm font-medium text-slate-500">
              ({stats ? stats.atRiskPercentage.toFixed(1) : '0.0'}%)
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-500">คะแนน ≥ 13 หรือข้อ 9 &gt; 0</p>
        </div>
      </div>

      {/* Main Charts Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Severity Distribution */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-6">
          <h2 className="text-base font-bold text-slate-900">
            สัดส่วนผลการประเมินแยกตาม 4 ระดับ
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            จำแนกตามเกณฑ์คะแนนรวม 9Q (0–27 คะแนน)
          </p>

          {!stats || stats.totalAssessments === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-slate-200 p-8 text-center">
              <p className="text-sm font-medium text-slate-700">ยังไม่มีข้อมูลสถิติการประเมิน</p>
              <p className="mt-1 text-xs text-slate-500">
                กราฟสัดส่วนจะแสดงอัตโนมัติเมื่อมีการส่งแบบประเมินครั้งแรก
              </p>
            </div>
          ) : (
            <div className="mt-6 space-y-4">
              {stats.levelDistribution.map((item) => (
                <div key={item.level} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs sm:text-sm">
                    <span className="font-medium text-slate-800">
                      {item.label}{' '}
                      <span className="font-mono-num text-xs text-slate-500">({item.range})</span>
                    </span>
                    <span className="font-mono-num font-semibold text-slate-900">
                      {item.count} ครั้ง ({item.percentage.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.max(item.percentage, item.count > 0 ? 3 : 0)}%`,
                        backgroundColor: item.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Symptom Average by Question Q1-Q9 */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-6">
          <h2 className="text-base font-bold text-slate-900">
            คะแนนเฉลี่ยรายข้อคำถาม (Q1–Q9)
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            ช่วงคะแนน 0.00–3.00 เพื่อดูแนวโน้มอาการที่พบบ่อย
          </p>

          {!stats || stats.totalAssessments === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-slate-200 p-8 text-center">
              <p className="text-sm font-medium text-slate-700">ยังไม่มีข้อมูลรายข้อ</p>
              <p className="mt-1 text-xs text-slate-500">
                เริ่มทำแบบประเมินเพื่อวิเคราะห์ค่าเฉลี่ยรายข้อคำถาม
              </p>
            </div>
          ) : (
            <div className="mt-5 space-y-2.5">
              {stats.questionAverages.map((q) => {
                const widthPct = Math.min(100, Math.round((q.average / 3) * 100));
                return (
                  <div key={q.key} className="grid grid-cols-12 items-center gap-3 text-xs">
                    <span className="col-span-5 truncate text-slate-700" title={q.shortTitle}>
                      <span className="font-mono-num mr-1 font-semibold text-slate-900">
                        Q{q.index}
                      </span>
                      {q.shortTitle}
                    </span>
                    <div className="col-span-5 h-2.5 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-teal-600"
                        style={{ width: `${Math.max(widthPct, q.average > 0 ? 4 : 0)}%` }}
                      />
                    </div>
                    <span className="font-mono-num col-span-2 text-right font-semibold text-slate-900">
                      {q.average.toFixed(2)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Personal Trend Chart */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              แนวโน้มคะแนนสุขภาพจิตส่วนตัวของคุณ
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              แสดงผลการประเมินล่าสุดสูงสุด 10 ครั้งของผู้ใช้งานที่เข้าสู่ระบบ
            </p>
          </div>
          {member ? (
            <button
              type="button"
              onClick={onStartAssessment}
              className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer self-start sm:self-auto"
            >
              ประเมินเพิ่มเติม
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer self-start sm:self-auto"
            >
              เข้าสู่ระบบเพื่อดูแนวโน้มส่วนตัว
            </button>
          )}
        </div>

        {!member ? (
          <div className="mt-5 rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
            กรุณาเข้าสู่ระบบเพื่อแสดงกราฟแนวโน้มคะแนนรายบุคคลของคุณ
          </div>
        ) : personalChartPoints.length === 0 ? (
          <div className="mt-5 rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
            คุณยังไม่มีประวัติการทำแบบประเมิน กด &ldquo;ประเมินเพิ่มเติม&rdquo; เพื่อเริ่มบันทึกผลครั้งแรก
          </div>
        ) : (
          <div className="mt-6 overflow-x-auto">
            <div className="min-w-[520px]">
              <svg viewBox="0 0 640 200" className="h-48 w-full" role="img" aria-label="กราฟแนวโน้มคะแนน 9Q">
                {/* Horizontal gridlines */}
                {[0, 7, 13, 19, 27].map((val) => {
                  const y = 170 - (val / 27) * 140;
                  return (
                    <g key={val}>
                      <line x1="40" y1={y} x2="610" y2={y} stroke="#E2E8F0" strokeDasharray="3 3" />
                      <text x="8" y={y + 4} fontSize="10" fill="#64748B" className="font-mono-num">
                        {val}
                      </text>
                    </g>
                  );
                })}

                {/* Connecting polyline */}
                {personalChartPoints.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="#0F766E"
                    strokeWidth="2.5"
                    points={personalChartPoints
                      .map((pt, idx) => {
                        const x =
                          personalChartPoints.length === 1
                            ? 325
                            : 60 + (idx / (personalChartPoints.length - 1)) * 530;
                        const y = 170 - (pt.total_score / 27) * 140;
                        return `${x},${y}`;
                      })
                      .join(' ')}
                  />
                )}

                {/* Points */}
                {personalChartPoints.map((pt, idx) => {
                  const x =
                    personalChartPoints.length === 1
                      ? 325
                      : 60 + (idx / (personalChartPoints.length - 1)) * 530;
                  const y = 170 - (pt.total_score / 27) * 140;
                  return (
                    <g key={pt.log_id}>
                      <circle cx={x} cy={y} r="5" fill="#0F766E" stroke="#FFFFFF" strokeWidth="2" />
                      <text
                        x={x}
                        y={y - 10}
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight="600"
                        fill="#0F172A"
                        className="font-mono-num"
                      >
                        {pt.total_score}
                      </text>
                      <text
                        x={x}
                        y="192"
                        textAnchor="middle"
                        fontSize="10"
                        fill="#64748B"
                        className="font-mono-num"
                      >
                        #{idx + 1}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
