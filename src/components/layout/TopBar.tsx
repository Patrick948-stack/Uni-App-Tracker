import { Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchStore } from "@/store/useSearchStore";
import { useUIStore } from "@/store/useUIStore";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { Button } from "@/components/ui/Button";
import { lock, saveLabel, useSaveState } from "@/lib/workspace";
import { Brand } from "@/screens/Workspace";

export function TopBar() {
  const query = useSearchStore((s) => s.query);
  const setQuery = useSearchStore((s) => s.setQuery);
  const setCommandPaletteOpen = useUIStore((s) => s.setCommandPaletteOpen);
  const [local, setLocal] = useState(query);
  const status = useSaveState(saveLabel);

  useEffect(() => {
    const t = setTimeout(() => setQuery(local), 120);
    return () => clearTimeout(t);
  }, [local, setQuery]);

  return (
    <header className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3.5 border-b border-[color-mix(in_srgb,var(--glass-border)_70%,transparent)] bg-[color-mix(in_srgb,var(--glass-bg)_70%,transparent)] px-4 py-3.5 backdrop-blur-xl">
      <Brand />
      <span className="hidden min-[370px]:block text-xs text-[var(--muted)]">{status}</span>
      <div className="contents sm:flex sm:flex-1 items-center justify-end gap-2.5">
        <div className="relative order-last sm:order-none flex min-w-0 basis-full sm:flex-1 sm:max-w-[420px] items-center">
          <label className="sr-only" htmlFor="globalSearch">
            Search
          </label>
          <input
            id="globalSearch"
            type="search"
            placeholder="Search schools, tasks, essays…"
            value={local}
            onChange={(e) => setLocal(e.target.value)}
            className="w-full min-w-0 rounded-[14px] border border-[var(--field-border)] bg-[var(--field-bg)] py-2.5 pl-3.5 pr-9 outline-none focus:border-[color-mix(in_srgb,var(--field-focus)_65%,white)] focus:shadow-[0_0_0_4px_color-mix(in_srgb,var(--field-focus)_35%,transparent)]"
          />
          {local && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setLocal("")}
              className="absolute right-2 grid h-7 w-7 place-items-center rounded-xl opacity-80 hover:opacity-100"
            >
              <X size={15} />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="hidden items-center gap-2 rounded-[14px] border border-[var(--field-border)] bg-[var(--field-bg)] px-3.5 py-2.5 text-[0.85rem] text-[var(--tiny)] transition-shadow hover:shadow-[var(--shadow)] lg:flex"
        >
          <Search size={15} />
          <span>Quick actions</span>
          <kbd className="ml-1 rounded-md border border-[var(--glass-border)] bg-[color-mix(in_srgb,var(--glass-bg-2)_80%,transparent)] px-1.5 py-0.5 font-mono text-[0.72rem]">
            ⌘K
          </kbd>
        </button>

        <ThemeToggle compact />

        <Button onClick={lock}>Sign out</Button>
      </div>
    </header>
  );
}
