type Props = { report: string };

export default function ReportCard({ report }: Props) {
  return (
    <div className="rounded-[1.85rem] border border-emerald-300/30 bg-[linear-gradient(145deg,rgba(7,17,27,0.94),rgba(16,185,129,0.08))] p-5 shadow-[0_18px_70px_rgba(2,8,23,0.34)]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm uppercase tracking-[0.18em] text-emerald-300">Balance check result</p>
          <p className="mt-2 text-sm text-slate-300">
            Informational summary based on the uploaded media and answers.
          </p>
        </div>
      </div>
      <pre className="mt-5 whitespace-pre-wrap text-sm leading-7 text-slate-100">{report}</pre>
    </div>
  );
}
