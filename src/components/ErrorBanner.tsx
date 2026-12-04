import { AlertCircle, RefreshCw } from "lucide-react";
import type { AppData } from "../types";
import { tr } from "../lib/i18n";

export default function ErrorBanner({ data }: { data: AppData }) {
  if (!data.error) return null;
  return (
    <div role="alert" className="mb-5 flex items-start gap-3 rounded-[12px] border border-danger/30 bg-danger/[0.07] p-3.5">
      <AlertCircle className="mt-0.5 shrink-0 text-danger" size={16} strokeWidth={1.8} />
      <div className="min-w-0 flex-1">
        <p className="text-[12.5px] leading-relaxed text-text-primary">{data.error}</p>
        <button type="button" className="mt-1 inline-flex items-center gap-1.5 text-[11.5px] text-accent-hover hover:underline" onClick={data.refresh}>
          <RefreshCw size={11} /> {tr("Try again", "تلاش دوباره")}
        </button>
      </div>
    </div>
  );
}
