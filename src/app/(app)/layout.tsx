import AppShell from "@/components/AppShell";
import BriefProvider from "@/components/BriefProvider";

/** Every signed-in page shares this frame and one copy of the briefing data. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <BriefProvider>
      <AppShell>{children}</AppShell>
    </BriefProvider>
  );
}
