import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { BookOpen, LayoutDashboard, LogOut, PanelLeftClose, PanelLeftOpen, ScrollText, Users } from "lucide-react";
import { DarkToggle } from "./comic";
import { useDark } from "../lib/theme";

const ITEMS = [
  { to: "/admin", label: "RINGKASAN", Icon: LayoutDashboard, end: true },
  { to: "/admin/users", label: "PENGGUNA", Icon: Users },
  { to: "/admin/stories", label: "CERITA", Icon: BookOpen },
  { to: "/admin/logs", label: "LOG PROMPT", Icon: ScrollText },
];

const SIDEBAR_KEY = "nix_admin_sidebar";

export const ADMIN_CARD_BASE = "rounded-2xl bg-white comic-border comic-shadow dark:bg-dark-card dark:text-dark-fg";
export const ADMIN_CARD = `${ADMIN_CARD_BASE} p-4`;

export function AdminStat({ label, value, tone = "" }) {
  return (
    <div className={`${ADMIN_CARD_BASE} p-3`}>
      <p className="font-comic-ui text-[10px] font-bold uppercase tracking-wider opacity-70">{label}</p>
      <p className={`mt-1 font-comic-title text-3xl leading-none ${tone}`}>{value}</p>
    </div>
  );
}

export function AdminPageTitle({ children, sub }) {
  return (
    <div className="mb-4">
      <h1 className="font-comic-title text-3xl tracking-wider">{children}</h1>
      {sub && <p className="mt-0.5 font-comic-ui text-xs font-semibold opacity-70">{sub}</p>}
    </div>
  );
}

export function AdminBadge({ children, tone = "bg-comic-cyan text-comic-ink" }) {
  return (
    <span className={`inline-block rounded px-1.5 py-0.5 font-comic-title text-[10px] tracking-wider comic-border-2 ${tone}`}>
      {children}
    </span>
  );
}

function pageTitle(pathname) {
  if (pathname === "/admin") return "RINGKASAN";
  if (pathname.startsWith("/admin/users/")) return "DETAIL PENGGUNA";
  if (pathname.startsWith("/admin/users")) return "PENGGUNA";
  if (pathname.startsWith("/admin/stories")) return "CERITA";
  if (pathname.startsWith("/admin/logs")) return "LOG PROMPT";
  return "PANEL ADMIN";
}

export default function AdminShell({ session, onLogout }) {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(SIDEBAR_KEY) === "1");
  const [dark, toggleDark] = useDark();
  const { pathname } = useLocation();

  useEffect(() => {
    localStorage.setItem(SIDEBAR_KEY, collapsed ? "1" : "0");
  }, [collapsed]);

  const initial = session.user.username.slice(0, 2).toUpperCase();

  return (
    <div className="halftone-subtle flex h-dvh overflow-hidden bg-comic-cream text-comic-ink dark:bg-dark-bg dark:text-dark-fg">
      <aside
        className={`flex shrink-0 flex-col border-r-[3px] border-comic-ink bg-white transition-[width] duration-150 dark:border-dark-fg dark:bg-dark-card ${
          collapsed ? "w-[76px]" : "w-64"
        }`}
      >
        <div className={`flex h-16 shrink-0 items-center border-b-[3px] border-comic-ink dark:border-dark-fg ${collapsed ? "justify-center px-2" : "gap-2 px-3"}`}>
          {!collapsed && (
            <Link to="/admin" className="flex min-w-0 items-center gap-2" title="NixStory Admin">
              <span className="-rotate-2 shrink-0 bg-comic-red px-2 py-0.5 font-comic-title text-lg tracking-wider text-comic-yellow comic-border-2">
                NIX
              </span>
              <span className="truncate font-comic-title text-xl tracking-wider">ADMIN</span>
            </Link>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? "Buka sidebar" : "Ciutkan sidebar"}
            title={collapsed ? "Buka sidebar" : "Ciutkan sidebar"}
            className={`comic-btn shrink-0 rounded-lg bg-comic-yellow p-1.5 text-comic-ink ${collapsed ? "" : "ml-auto"}`}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
            )}
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-2">
          {ITEMS.map(({ to, label, Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              title={label}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 font-comic-title text-sm tracking-wider transition-colors comic-border-2 ${
                  isActive ? "bg-comic-yellow text-comic-ink comic-shadow-sm" : "border-transparent opacity-75 hover:opacity-100"
                } ${collapsed ? "justify-center px-0" : ""}`
              }
            >
              <Icon className="h-5 w-5 shrink-0" strokeWidth={2.5} aria-hidden="true" />
              {!collapsed && <span>{label}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="shrink-0 border-t-[3px] border-comic-ink p-2 dark:border-dark-fg">
          <div className={`flex items-center gap-2 ${collapsed ? "flex-col" : ""}`}>
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-comic-cyan font-comic-title text-sm text-comic-ink comic-border-2"
              title={session.user.username}
            >
              {initial}
            </span>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate font-comic-title text-sm leading-tight">@{session.user.username}</p>
                <p className="font-comic-ui text-[10px] font-bold opacity-60">ADMIN</p>
              </div>
            )}
            <button
              type="button"
              onClick={onLogout}
              aria-label="Keluar akun"
              title="Keluar akun"
              className="comic-btn shrink-0 rounded-lg bg-comic-red p-1.5 text-white"
            >
              <LogOut className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b-[3px] border-comic-ink bg-white px-4 dark:border-dark-fg dark:bg-dark-card">
          <h2 className="truncate font-comic-title text-xl tracking-wider">{pageTitle(pathname)}</h2>
          <div className="flex shrink-0 items-center gap-2">
            <DarkToggle dark={dark} onToggle={toggleDark} />
            <Link
              to="/"
              className="comic-btn inline-flex items-center rounded-lg bg-comic-cyan px-3 py-1.5 font-comic-title text-xs tracking-wider text-comic-ink"
            >
              <span>LIHAT APP</span>
            </Link>
          </div>
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}