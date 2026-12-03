import { NavLink } from "react-router-dom";
import { Home, PenTool, BookMarked, User } from "lucide-react";
import WritingFloat from "./WritingFloat";

const TABS = [
  { to: "/", label: "BERANDA", Icon: Home, end: true },
  { to: "/create", label: "BIKIN", Icon: PenTool },
  { to: "/library", label: "RAK BUKU", Icon: BookMarked },
  { to: "/profile", label: "PROFIL", Icon: User },
];

// Shell 4 tab. Nav bawah sama dengan prototype: border 3px ink, aktif = kotak kuning.
export default function ComicShell({ children }) {
  return (
    <div className="flex h-dvh flex-col bg-comic-cream text-comic-ink dark:bg-dark-bg dark:text-dark-fg">
      <main className="min-h-0 flex-1 overflow-y-auto">{children}</main>
      <WritingFloat />
      <nav className="flex h-[74px] shrink-0 items-center justify-around border-t-[3px] border-comic-ink bg-white px-2 pb-[env(safe-area-inset-bottom)] dark:border-dark-fg dark:bg-dark-card">
        {TABS.map(({ to, label, Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center justify-center rounded-xl py-1.5 transition-all ${
                isActive ? "text-comic-ink dark:text-dark-fg" : "opacity-60"
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`rounded-lg p-1 ${
                    isActive ? "-translate-y-0.5 border-2 border-comic-ink bg-comic-yellow shadow-comic-sm" : ""
                  }`}
                >
                  <Icon className="h-5 w-5" strokeWidth={2.5} aria-hidden="true" />
                </span>
                <span className="mt-0.5 font-comic-title text-xs tracking-wider">{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
