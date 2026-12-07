import Wordmark from "@/components/Wordmark";
import { APP, APP_FULL_NAME } from "@/config/app";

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
        className="glass-panel w-full max-w-sm space-y-5 rounded-3xl p-7"
      >
        <h1 aria-label={APP_FULL_NAME}>
          <Wordmark size="lg" />
        </h1>
        <p className="text-sm text-slate-400">Private research tool. Enter your passcode.</p>
        <input
          name="passcode"
          type="password"
          autoComplete="current-password"
          autoFocus
          required
          disabled={notSet}
          className="glass-pill w-full rounded-full px-5 py-3 text-lg outline-none placeholder:text-slate-500 focus:ring-2 focus:ring-accent-400/60"
          placeholder="Passcode"
        />
        {message && <p className="text-sm text-copper-300">{message}</p>}
        <button
          type="submit"
          disabled={notSet}
          className="glass-button w-full rounded-full py-3 font-medium text-white transition active:scale-[0.99] active:opacity-90 disabled:opacity-40"
        >
          Unlock
        </button>
      </form>
    </main>
  );
}
