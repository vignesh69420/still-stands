import { Checker } from "@/components/checker";

/** Decided by the server, so a rehearsal can never pass for the real thing. */
const REHEARSAL = process.env.REHEARSAL === "1" || Boolean(process.env.PRODUCK_BASE_URL);
const REPO = "https://github.com/vignesh69420/still-stands";

export default function Page() {
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only rounded-md bg-foreground px-3 py-2 text-sm text-background focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-20">
        Skip to the check
      </a>
      {REHEARSAL && <p className="bg-split px-4 py-1.5 text-center text-sm font-medium text-background">Rehearsal: the services and the AI are stand-ins, so nothing here is real.</p>}
      <header className="border-b">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-4">
          {/* A plain link, so it also clears the check on the page. */}
          <a href="/" className="flex items-center gap-2.5 rounded-md font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
            <svg viewBox="0 0 16 16" className="size-4" aria-hidden="true" fill="currentColor">
              <path d="M1 2h14v4H1zM3 7h3v7H3zM10 7h3v7h-3z" />
            </svg>
            Still Stands
          </a>
          <a href={REPO} className="rounded-md text-sm text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50">
            Source on GitHub
          </a>
        </div>
      </header>
      <main id="main" className="flex-1">
        <Checker />
      </main>
    </div>
  );
}
