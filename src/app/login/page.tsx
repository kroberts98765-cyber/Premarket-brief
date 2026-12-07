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
        className="w-full max-w-sm space-y-5 rounded-3xl bg-white/[0.045] p-7 ring-1 ring-white/10 backdrop-blur-xl"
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
          className="w-full rounded-full bg-black/30 px-5 py-3 text-lg outline-none ring-1 ring-white/10 focus:ring-accent-400"
          placeholder="Passcode"
        />
        {message && <p className="text-sm text-copper-300">{message}</p>}
        <button
          type="submit"
          disabled={notSet}
          className="w-full rounded-full bg-gradient-to-br from-accent-500 to-accent-800 py-3 font-medium text-white active:opacity-80 disabled:opacity-40"
        >
          Unlock
        </button>
      </form>
    </main>
  );
}
