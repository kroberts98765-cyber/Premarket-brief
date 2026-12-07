import SystemPanel from "@/components/SystemPanel";
import { APP, APP_FULL_NAME } from "@/config/app";

export const dynamic = "force-dynamic";

export default function SystemPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 pb-16 pt-[max(1rem,env(safe-area-inset-top))]">
      <a href="/" className="text-sm text-wine-300">
        ← Back to {APP_FULL_NAME}
      </a>
      <h1 className="mt-3 font-display text-2xl font-semibold tracking-tight">Setup & status</h1>
      <p className="mt-1 text-sm text-slate-400">Database, your plan, the list of tracked tickers, and what your free data keys can do.</p>
      <SystemPanel />
      <p className="mt-10 text-center text-xs text-slate-500">{APP.footer}</p>
    </div>
  );
}
