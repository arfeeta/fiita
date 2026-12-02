import { ArrowRight, BarChart3, ClipboardCheck, Database, PhoneCall, ShieldCheck } from 'lucide-react';
import type { MemberProfile, SheetsStatus, StatsOverview } from '../types/assessment';

interface HeroLandingProps {
  member: MemberProfile | null;
  stats: StatsOverview | null;
  sheetsStatus: SheetsStatus | null;
  onStartAssessment: () => void;
  onOpenAuth: () => void;
  onOpenDashboard: () => void;
  onOpenSheetsModal: () => void;
}

export function HeroLanding({
  member,
  stats,
  sheetsStatus,
  onStartAssessment,
  onOpenAuth,
  onOpenDashboard,
  onOpenSheetsModal,
}: HeroLandingProps) {
  return (
    <div className="space-y-10">
      {/* Main Hero Section */}
      <section className="grid gap-8 rounded-2xl border border-slate-200 bg-white p-6 sm:p-10 lg:grid-cols-12 lg:items-center">
        <div className="space-y-5 lg:col-span-7">
          <p className="text-xs font-medium text-teal-700">
            แบบประเมินโรคซึมเศร้า 9 คำถาม (9Q) · อ้างอิงมาตรฐานสุขภาพจิต
          </p>

          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl [text-wrap:balance]">
            เช็กสุขภาพใจของคุณใน 2 นาที ด้วยแบบประเมิน 9Q ที่เข้าใจง่ายและเป็นความลับ
          </h1>

          <p className="max-w-2xl text-base leading-relaxed text-slate-600">
            สำรวจความรู้สึกในช่วง 2 สัปดาห์ที่ผ่านมา พร้อมคำนวณคะแนนอัตโนมัติ แปลผล 4 ระดับ
            และแสดงคำแนะนำการดูแลตนเองที่เหมาะสม
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={member ? onStartAssessment : onOpenAuth}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-3 text-sm font-semibold text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
            >
              {member ? 'เริ่มทำแบบประเมิน 9Q ทันที' : 'เข้าสู่ระบบ / สมัครสมาชิกเพื่อประเมิน'}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onOpenDashboard}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
            >
              <BarChart3 className="h-4 w-4 text-slate-500" aria-hidden="true" />
              ดูสถิติการประเมิน
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 text-xs text-slate-500">
            <span>ข้อมูลสมาชิกถูกจัดเก็บอย่างปลอดภัย</span>
            <span aria-hidden="true">·</span>
            <span>สายด่วนสุขภาพจิต 1323 ตลอด 24 ชั่วโมง</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onOpenSheetsModal}
              className="text-teal-700 hover:underline cursor-pointer"
            >
              {sheetsStatus?.connected ? 'ซิงค์ Google Sheets พร้อมใช้งาน' : 'ตั้งค่าเชื่อมต่อ Google Sheets'}
            </button>
          </div>
        </div>

        {/* Right visual summary card (4-level scoring guide) */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 sm:p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              เกณฑ์การแปลผลคะแนนรวม (เต็ม 27 คะแนน)
            </h2>
            <span className="font-mono-num text-xs text-slate-500">0–27</span>
          </div>

          <div className="divide-y divide-slate-200/80 text-sm">
            <div className="flex items-center justify-between py-2.5">
              <div className="flex items-center gap-2.5">
                <span aria-hidden="true">😊</span>
                <span className="text-slate-700">ไม่มีอาการ หรือน้อยมาก</span>
              </div>
              <span className="font-mono-num text-xs font-semibold text-emerald-700">
                &lt; 7 คะแนน
              </span>
            </div>

            <div className="flex items-center justify-between py-2.5">
              <div className="flex items-center gap-2.5">
                <span aria-hidden="true">🙂</span>
                <span className="text-slate-700">อาการระดับน้อย</span>
              </div>
              <span className="font-mono-num text-xs font-semibold text-amber-700">
                7 – 12 คะแนน
              </span>
            </div>

            <div className="flex items-center justify-between py-2.5">
              <div className="flex items-center gap-2.5">
                <span aria-hidden="true">😟</span>
                <span className="text-slate-700">อาการระดับปานกลาง</span>
              </div>
              <span className="font-mono-num text-xs font-semibold text-orange-700">
                13 – 18 คะแนน
              </span>
            </div>

            <div className="flex items-center justify-between py-2.5">
              <div className="flex items-center gap-2.5">
                <span aria-hidden="true">😢</span>
                <span className="text-slate-700">อาการระดับรุนแรง</span>
              </div>
              <span className="font-mono-num text-xs font-semibold text-red-700">
                ≥ 19 คะแนน
              </span>
            </div>
          </div>

          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
            <PhoneCall className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <p className="leading-relaxed">
              หากคะแนนรวมตั้งแต่ 13 คะแนนขึ้นไป หรือตอบข้อที่ 9 มากกว่า 0 ระบบจะแนะนำสายด่วนสุขภาพจิต 1323 ทันที
            </p>
          </div>
        </div>
      </section>

      {/* Live Overview Strip */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">สมาชิกที่ลงทะเบียน</p>
          <p className="font-mono-num mt-2 text-2xl font-bold text-slate-900">
            {stats ? stats.totalMembers.toLocaleString('th-TH') : '0'}
          </p>
          <p className="mt-1 text-xs text-slate-500">บัญชีผู้ใช้งานในระบบ (MEMBER)</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">จำนวนครั้งที่ประเมิน</p>
          <p className="font-mono-num mt-2 text-2xl font-bold text-slate-900">
            {stats ? stats.totalAssessments.toLocaleString('th-TH') : '0'}
          </p>
          <p className="mt-1 text-xs text-slate-500">บันทึกผลการประเมิน (ASSESSMENT_LOG)</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">คะแนนเฉลี่ยรวม 9Q</p>
          <p className="font-mono-num mt-2 text-2xl font-bold text-slate-900">
            {stats ? stats.averageScore.toFixed(1) : '0.0'}
            <span className="ml-1 text-sm font-normal text-slate-500">/ 27</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">ค่าเฉลี่ยจากการประเมินทั้งหมด</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">การเชื่อมต่อ Google Sheets</p>
          <p className="mt-2 text-base font-semibold text-slate-900">
            {sheetsStatus?.connected ? 'เชื่อมต่อแล้ว' : 'พร้อมตั้งค่า'}
          </p>
          <button
            type="button"
            onClick={onOpenSheetsModal}
            className="mt-1 text-xs font-medium text-teal-700 hover:underline cursor-pointer"
          >
            {sheetsStatus?.connected ? 'จัดการการซิงค์ข้อมูล' : 'ตั้งค่า Apps Script URL'}
          </button>
        </div>
      </section>

      {/* Core Capabilities Row */}
      <section className="grid gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <ClipboardCheck className="h-5 w-5 text-teal-700" aria-hidden="true" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">
            ประเมินและแปลผลทันที
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            ตรวจสอบความครบถ้วนทั้ง 9 ข้อก่อนส่ง คำนวณผลรวมอัตโนมัติ แสดงระดับอารมณ์ด้วย Emoji และคำแนะนำเฉพาะบุคคล
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <Database className="h-5 w-5 text-teal-700" aria-hidden="true" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">
            บันทึกข้อมูลลง Google Sheets
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            จัดเก็บตาราง MEMBER และ ASSESSMENT_LOG ตามโครงสร้างฐานข้อมูลเชิงสัมพันธ์ เชื่อมโยงด้วย Email
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <ShieldCheck className="h-5 w-5 text-teal-700" aria-hidden="true" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">
            ยืนยันตัวตนและรักษาความลับ
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            เข้าสู่ระบบด้วยอีเมลและวันเดือนปีเกิด 8 หลัก พร้อมปกปิดข้อมูลส่วนบุคคลเมื่อแสดงสถิติภาพรวม
          </p>
        </div>
      </section>
    </div>
  );
}
