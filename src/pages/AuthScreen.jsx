import { useState } from "react";
import { Eye, EyeOff, Lock, LogIn, User, UserPlus, Zap } from "lucide-react";
import { ApiError, makeApi } from "../lib/nixApi";
import { useDark } from "../lib/theme";
import { useDraft } from "../lib/draft";
import { ComicButton, ComicSticker, DarkToggle } from "../components/comic";

const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
const PASSWORD_MIN = 8;

export default function AuthScreen({ onLogin }) {
  const [mode, setMode] = useState("login");
  // Username diingat; password tidak pernah disimpan.
  const [username, setUsername] = useDraft("auth-username", "");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dark, toggleDark] = useDark();
  const isLogin = mode === "login";

  async function submit(e) {
    e.preventDefault();
    const name = username.trim().toLowerCase();
    if (!USERNAME_RE.test(name)) {
      setError("Username 3-20 karakter: huruf kecil, angka, atau _.");
      return;
    }
    if (!isLogin && password.length < PASSWORD_MIN) {
      setError(`Password minimal ${PASSWORD_MIN} karakter.`);
      return;
    }
    setError("");
    setBusy(true);
    try {
      const session = await makeApi(null).auth(isLogin ? "login" : "register", name, password);
      onLogin(session);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal terhubung ke server.");
      setBusy(false);
    }
  }

  function switchMode() {
    setMode(isLogin ? "register" : "login");
    setError("");
  }

  const inputCls =
    "w-full rounded-xl border-2 border-comic-ink bg-comic-cream px-9 py-2.5 font-comic-ui text-xs font-semibold text-comic-ink focus:outline-none dark:border-dark-fg dark:bg-dark-bg dark:text-dark-fg";

  return (
    <div className="halftone-subtle flex min-h-dvh flex-col justify-between bg-comic-cream p-5 pb-8 text-comic-ink dark:bg-dark-bg dark:text-dark-fg">
      <div className="flex items-center justify-between pt-1">
        <span className="-rotate-2 bg-comic-cyan px-2.5 py-0.5 font-comic-title text-xs tracking-wider text-comic-ink comic-border-2">
          EDISI PEMBACA & KREATOR
        </span>
        <DarkToggle dark={dark} onToggle={toggleDark} />
      </div>

      <div className="my-auto space-y-5 py-4">
        <div className="space-y-2 text-center">
          <div className="inline-block -rotate-2 bg-comic-red px-5 py-2 comic-border comic-shadow-lg">
            <span className="font-comic-title text-4xl tracking-widest text-comic-yellow drop-shadow-[2px_2px_0px_#111]">
              NIXSTORY
            </span>
          </div>
          <p className="font-comic-ui text-xs font-bold opacity-80">
            {isLogin ? "Masuk ke dunia novel AI bergaya komik!" : "Gabung dan mulai baca & bikin cerita AI!"}
          </p>
        </div>

        <div className="relative mt-4 rounded-2xl bg-white p-5 comic-border comic-shadow-lg dark:bg-dark-card">
          <ComicSticker className={isLogin ? "bg-comic-yellow" : "bg-comic-cyan"} position="-top-3.5 right-4">
            {isLogin ? "SELAMAT DATANG!" : "AKUN BARU!"}
          </ComicSticker>

          <h1 className="mb-4 font-comic-title text-2xl tracking-wider">
            {isLogin ? "MASUK KE AKUN" : "BIKIN AKUN BARU"}
          </h1>

          <form onSubmit={submit} className="space-y-4">
            <div>
              <label htmlFor="auth-username" className="mb-1 block font-comic-title text-sm tracking-wider">
                USERNAME
              </label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-60" aria-hidden="true" />
                <input
                  id="auth-username"
                  type="text"
                  required
                  autoComplete="username"
                  autoCapitalize="none"
                  placeholder="Masukkan username kamu..."
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label htmlFor="auth-password" className="mb-1 block font-comic-title text-sm tracking-wider">
                PASSWORD
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-60" aria-hidden="true" />
                <input
                  id="auth-password"
                  type={showPw ? "text" : "password"}
                  required
                  autoComplete={isLogin ? "current-password" : "new-password"}
                  placeholder="Masukkan password..."
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`${inputCls} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label={showPw ? "Sembunyikan password" : "Lihat password"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 opacity-65 hover:opacity-100"
                >
                  {showPw ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                </button>
              </div>
            </div>

            {error && (
              <p role="alert" className="bg-comic-red px-3 py-2 font-comic-ui text-xs font-bold text-white comic-border-2">
                {error}
              </p>
            )}

            <ComicButton
              type="submit"
              icon={Zap}
              disabled={busy}
              className={`mt-2 w-full rounded-xl py-3 font-comic-title text-lg tracking-wider text-comic-ink disabled:opacity-60 ${
                isLogin ? "bg-comic-yellow" : "bg-comic-cyan"
              }`}
            >
              {busy ? "MEMPROSES..." : isLogin ? "MASUK SEKARANG" : "DAFTAR & MASUK"}
            </ComicButton>
          </form>

          <div className="mt-5 space-y-2 border-t-2 border-dashed border-current/20 pt-4 text-center">
            <p className="font-comic-ui text-xs font-semibold opacity-80">
              {isLogin ? "Belum punya akun NixStory?" : "Sudah punya akun NixStory?"}
            </p>
            <ComicButton
              onClick={switchMode}
              icon={isLogin ? UserPlus : LogIn}
              className="rounded-xl bg-comic-red px-4 py-1.5 font-comic-title text-sm tracking-wider text-white"
            >
              {isLogin ? "BIKIN AKUN BARU" : "KEMBALI KE LOGIN"}
            </ComicButton>
          </div>
        </div>
      </div>
    </div>
  );
}
