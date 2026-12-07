import SystemPanel from "@/components/SystemPanel";

export const dynamic = "force-dynamic";

export default function SystemPage() {
  return (
    <>
      <div className="px-1 pt-1">
        <h2 className="font-display text-2xl font-medium tracking-tight text-white">Setup & status</h2>
        <p className="mt-0.5 text-sm text-slate-400">Database, your plan, the list of tracked tickers, and what your free data keys can do.</p>
      </div>
      <SystemPanel />
    </>
  );
}
