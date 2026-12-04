import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Eye, EyeOff, KeyRound, Trash2 } from "lucide-react";
import { makeApi } from "../../lib/nixApi";
import { useQuery } from "../../lib/useQuery";
import { ADMIN_CARD, AdminBadge, AdminStat } from "../../components/AdminShell";
import { ComicButton, StoryCover } from "../../components/comic";
import { FORMAT_LABEL, fmtDate } from "../../lib/ui";

const PASSWORD_MIN = 8;
const INPUT =
  "w-full rounded-xl border-2 border-comic-ink bg-comic-cream px-3 py-2 font-comic-ui text-sm font-semibold text-comic-ink focus:outline-none dark:border-dark-fg dark:bg-dark-bg dark:text-dark-fg";

export default function AdminUserDetail({ session }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const api = useMemo(() => makeApi(session), [session]);
  const users = useQuery(() => api.adminUsers(), [api]);
  const stories = useQuery(() => api.stories({ scope: "mine", uid: id, limit: 1000 }), [api, id]);

  const user = (users.data ?? []).find((u) => u.id === id) ?? null;
  const list = stories.data ?? [];
  const isSelf = session.user.id === id;

  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busyStory, setBusyStory] = useState(null);

  const publicCount = list.filter((s) => s.is_public).length;
  const adultCount = list.filter((s) => s.is_adult).length;

  async function resetPassword(e) {
    e.preventDefault();
    setMsg("");
    setErr("");
    if (pw.length < PASSWORD_MIN) {
      setErr(`Password minimal ${PASSWORD_MIN} karakter.`);
      return;
    }
    if (pw !== pw2) {
      setErr("Konfirmasi password tidak sama.");
      return;
    }
    setBusy(true);
    try {
      await api.adminResetPassword(id, pw);
      setPw("");
      setPw2("");
      setMsg("Password berhasil diganti. Beri tahu pengguna password barunya.");
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  }

  async function removeUser() {
    if (!window.confirm(`Hapus akun @${user?.username}? Semua cerita dan bab miliknya ikut terhapus permanen.`)) return;
    setBusy(true);
    setErr("");
    try {
      await api.adminDeleteUser(id);
      navigate("/admin/users");
    } catch (e2) {
      setErr(e2.message);
      setBusy(false);
    }
  }

  async function storyAction(s, fn) {
    setBusyStory(s.id);
    setErr("");
    try {
      await fn();
      stories.reload();
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusyStory(null);
    }
  }

  const toggleHidden = (s) => storyAction(s, () => api.updateStory(s.id, { is_hidden: !s.is_hidden }));
  const removeStory = (s) => {
    if (!window.confirm(`Hapus "${s.title}" milik @${user?.username}? Tidak bisa dibatalkan.`)) return;
    storyAction(s, () => api.deleteStory(s.id));
  };

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <Link to="/admin/users" className="inline-flex items-center gap-1.5 font-comic-ui text-xs font-bold underline">
        <ArrowLeft className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
        Kembali ke daftar pengguna
      </Link>

      {users.loading && <p className="font-comic-ui text-sm font-bold opacity-70">Memuat pengguna...</p>}
      {!users.loading && !user && (
        <p role="alert" className="bg-comic-red px-3 py-2 font-comic-ui text-xs font-bold text-white comic-border-2">
          Pengguna tidak ditemukan.
        </p>
      )}

      {user && (
        <>
          <section className={`${ADMIN_CARD} flex flex-wrap items-center gap-4`}>
            <span className="flex h-16 w-16 shrink-0 -rotate-2 items-center justify-center rounded-2xl bg-comic-cyan font-comic-title text-2xl text-comic-ink comic-border-2">
              {user.username.slice(0, 2).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate font-comic-title text-2xl tracking-wider">@{user.username}</h1>
                {user.role === "admin" ? <AdminBadge tone="bg-comic-red text-white">ADMIN</AdminBadge> : <AdminBadge tone="bg-slate-300 text-comic-ink">USER</AdminBadge>}
                {isSelf && <AdminBadge tone="bg-comic-yellow text-comic-ink">AKUN KAMU</AdminBadge>}
              </div>
              <p className="font-comic-ui text-xs font-bold opacity-65">Bergabung {fmtDate(user.created_at)}</p>
            </div>
          </section>

          <div className="grid grid-cols-3 gap-3">
            <AdminStat label="Cerita" value={list.length} />
            <AdminStat label="Publik" value={publicCount} tone="text-emerald-600 dark:text-emerald-400" />
            <AdminStat label="18+" value={adultCount} tone="text-comic-red dark:text-dark-red" />
          </div>

          {err && (
            <p role="alert" className="bg-comic-red px-3 py-2 font-comic-ui text-xs font-bold text-white comic-border-2">
              {err}
            </p>
          )}
          {msg && (
            <p role="status" className="bg-emerald-400 px-3 py-2 font-comic-ui text-xs font-bold text-comic-ink comic-border-2">
              {msg}
            </p>
          )}

          <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
            <section className="space-y-3">
              <h2 className="font-comic-title text-lg tracking-wider">KOLEKSI NOVEL ({list.length})</h2>
              {stories.loading && <p className="font-comic-ui text-sm font-bold opacity-70">Memuat cerita...</p>}
              {!stories.loading && list.length === 0 && (
                <p className={`${ADMIN_CARD} font-comic-ui text-sm opacity-70`}>Pengguna ini belum punya cerita.</p>
              )}
              {list.map((s) => (
                <div key={s.id} className={`${ADMIN_CARD} flex items-start gap-3`}>
                  <Link to={`/stories/${s.id}`} className="shrink-0">
                    <StoryCover
                      title={s.title}
                      format={s.format}
                      coverUrl={s.cover_url}
                      isAdult={s.is_adult}
                      className="h-20 w-14 rounded-lg comic-border-2"
                    />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1">
                      <AdminBadge tone={s.is_public ? "bg-emerald-400 text-comic-ink" : "bg-slate-300 text-comic-ink"}>{s.is_public ? "PUBLIK" : "PRIVAT"}</AdminBadge>
                      {s.is_hidden && <AdminBadge tone="bg-comic-red text-white">DISEMBUNYIKAN</AdminBadge>}
                      {s.is_adult && <AdminBadge tone="bg-comic-red text-white">18+</AdminBadge>}
                    </div>
                    <Link to={`/stories/${s.id}`} className="mt-1 block truncate font-comic-title text-base leading-tight hover:underline">
                      {s.title}
                    </Link>
                    <p className="font-comic-ui text-[10px] font-bold opacity-60">
                      {FORMAT_LABEL[s.format]} · {fmtDate(s.created_at)}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <ComicButton
                        onClick={() => toggleHidden(s)}
                        disabled={busyStory === s.id}
                        icon={s.is_hidden ? Eye : EyeOff}
                        className="rounded-lg bg-white px-2 py-1 font-comic-ui text-[10px] font-bold text-comic-ink dark:bg-dark-bg dark:text-dark-fg"
                      >
                        {s.is_hidden ? "TAMPILKAN" : "SEMBUNYIKAN"}
                      </ComicButton>
                      <ComicButton
                        onClick={() => removeStory(s)}
                        disabled={busyStory === s.id}
                        icon={Trash2}
                        className="rounded-lg bg-comic-red px-2 py-1 font-comic-ui text-[10px] font-bold text-white"
                      >
                        HAPUS
                      </ComicButton>
                    </div>
                  </div>
                </div>
              ))}
            </section>

            <aside className="space-y-4">
              <section className={`${ADMIN_CARD} space-y-3`}>
                <h2 className="flex items-center gap-1.5 font-comic-title text-lg tracking-wider">
                  <KeyRound className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
                  GANTI PASSWORD
                </h2>
                <form onSubmit={resetPassword} className="space-y-2">
                  <label htmlFor="new-password" className="block font-comic-ui text-[11px] font-bold">
                    PASSWORD BARU
                  </label>
                  <input
                    id="new-password"
                    type="password"
                    autoComplete="new-password"
                    value={pw}
                    onChange={(e) => setPw(e.target.value)}
                    placeholder="Minimal 8 karakter"
                    className={INPUT}
                  />
                  <label htmlFor="confirm-password" className="block font-comic-ui text-[11px] font-bold">
                    ULANGI PASSWORD
                  </label>
                  <input
                    id="confirm-password"
                    type="password"
                    autoComplete="new-password"
                    value={pw2}
                    onChange={(e) => setPw2(e.target.value)}
                    placeholder="Ketik ulang"
                    className={INPUT}
                  />
                  <ComicButton
                    type="submit"
                    icon={KeyRound}
                    disabled={busy}
                    className="w-full rounded-xl bg-comic-yellow px-3 py-2 font-comic-title text-sm tracking-wider text-comic-ink"
                  >
                    SIMPAN PASSWORD
                  </ComicButton>
                </form>
              </section>

              <section className={`${ADMIN_CARD} space-y-2`}>
                <h2 className="font-comic-title text-lg tracking-wider text-comic-red dark:text-dark-red">ZONA BAHAYA</h2>
                <p className="font-comic-ui text-xs font-semibold opacity-75">
                  Menghapus akun juga menghapus semua cerita, bab, dan log milik pengguna ini. Tidak bisa dibatalkan.
                </p>
                <ComicButton
                  onClick={removeUser}
                  disabled={busy || isSelf}
                  icon={Trash2}
                  className="w-full rounded-xl bg-comic-red px-3 py-2 font-comic-title text-sm tracking-wider text-white disabled:opacity-60"
                >
                  {isSelf ? "TIDAK BISA HAPUS DIRI" : "HAPUS PENGGUNA"}
                </ComicButton>
              </section>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}