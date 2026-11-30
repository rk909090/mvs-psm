import { Logo } from "@/components/ui";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden px-4 py-10">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          background:
            "radial-gradient(60rem 30rem at 15% -10%, var(--primary-soft), transparent 60%), radial-gradient(40rem 24rem at 110% 110%, var(--band-3), transparent 60%)",
        }}
      />
      <div className="relative w-full max-w-[400px]">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        {children}
        <p className="mt-8 text-center text-xs text-muted">Management Values Survey · Human Plus Indonesia</p>
      </div>
    </main>
  );
}
