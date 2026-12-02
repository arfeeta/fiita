interface FooterProps {
  onOpenSheetsModal: () => void;
  sheetsConnected: boolean;
}

export function Footer({ onOpenSheetsModal, sheetsConnected }: FooterProps) {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="space-y-1">
          <p className="font-medium text-slate-800">
            พัฒนาโดย 047 อาฟีตา ดีซอย 001 กนิษฐิกา สิทธิยะ
          </p>
          <p className="text-xs text-slate-500">
            ระบบคัดกรองโรคซึมเศร้า 9Q · อ้างอิงแบบประเมินกรมสุขภาพจิต / มหาวิทยาลัยขอนแก่น · สายด่วนสุขภาพจิต 1323
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs">
          <button
            type="button"
            onClick={onOpenSheetsModal}
            className="font-medium text-teal-700 hover:text-teal-900 underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 rounded"
          >
            {sheetsConnected ? 'ตั้งค่า Google Sheets (เชื่อมต่อแล้ว)' : 'เชื่อมต่อฐานข้อมูล Google Sheets'}
          </button>
        </div>
      </div>
    </footer>
  );
}
