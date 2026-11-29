export const dynamic = "force-dynamic";

const messages: Record<string, string> = {
  wrong: "That passcode wasn't right. Try again.",
  notset:
    "No passcode has been set yet. Add APP_PASSCODE in Vercel → Settings → Environment Variables, then redeploy.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const notSet = !process.env.APP_PASSCODE;
  const message = notSet ? messages.notset : error ? messages[error] : undefined;

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <form
        method="POST"
        action="/api/login"
        className="w-full max-w-sm space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-6"
      >
        <h1 className="text-xl font-semibold">Pre-Market Brief</h1>
        <p className="text-sm text-slate-400">Private research tool. Enter your passcode.</p>
        <input
          name="passcode"
          type="password"
          autoComplete="current-password"
          autoFocus
          required
          disabled={notSet}
          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-4 py-3 text-lg outline-none focus:border-emerald-500"
          placeholder="Passcode"
        />
        {message && <p className="text-sm text-amber-400">{message}</p>}
        <button
          type="submit"
          disabled={notSet}
          className="w-full rounded-lg bg-emerald-600 py-3 font-medium text-white active:bg-emerald-700 disabled:opacity-40"
        >
          Unlock
        </button>
      </form>
    </main>
  );
}
