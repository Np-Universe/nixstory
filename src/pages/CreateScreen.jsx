import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, Sparkles } from "lucide-react";
import { makeApi } from "../lib/nixApi";
import { useDark } from "../lib/theme";
import { useDraft } from "../lib/draft";
import { useRun } from "../lib/runContext";
import { ComicButton, ComicSticker, DarkToggle } from "../components/comic";
import { CARD } from "../lib/ui";

const PREMISE_MIN = 20;

const FORMATS = [
  { value: "novel", label: "NOVEL" },
  { value: "light_novel", label: "LIGHT NOVEL" },
];

export default function CreateScreen({ session }) {
  const navigate = useNavigate();
  const api = useMemo(() => makeApi(session), [session]);
  const { start } = useRun();
  const [dark, toggleDark] = useDark();
  // Draft: judul, premis, format, visibilitas tersimpan walau app ditutup.
  const [form, setForm, clearForm] = useDraft("create", { title: "", premise: "", format: "novel", isPublic: true });
  const { title, premise, format, isPublic } = form;
  const patch = (p) => setForm((f) => ({ ...f, ...p }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function generate(e) {
    e.preventDefault();
    const p = premise.trim();
    if (p.length < PREMISE_MIN) {
      setError(`Premis minimal ${PREMISE_MIN} karakter.`);
      return;
    }
    setError("");
    setBusy(true);

    let story;
    try {
      // Judul kosong: AI yang membuat dari premis. Gagal = pakai potongan premis.
      const finalTitle = title.trim() || (await api.storyTitle(p)) || p.slice(0, 60);
      story = await api.createStory({
        uid: session.user.id,
        title: finalTitle,
        premise: p,
        format,
        isPublic,
      });
    } catch (err) {
      setError(err.message);
      setBusy(false);
      return;
    }

    // Cerita sudah tersimpan: draft input tidak diperlukan lagi.
    clearForm();

    // Sampul dibuat dulu supaya langsung muncul. Gagal = tetap lanjut, sampul fallback tampil.
    await api.storyCover(story);

    // Bab pertama langsung ditulis AI. Kalau gagal, cerita tetap dibuka dan error ditampilkan di reader.
    try {
      await start(story, { mode: "next", landAt: 1 });
      navigate(`/stories/${story.id}/baca/1`);
    } catch (err) {
      navigate(`/stories/${story.id}`, { state: { startError: err.message } });
    }
  }

  const inputCls =
    "w-full rounded-xl border-2 border-comic-ink bg-comic-cream p-3 font-comic-ui text-xs font-medium text-comic-ink focus:outline-none dark:border-dark-fg dark:bg-dark-bg dark:text-dark-fg";

  return (
    <div className="halftone-subtle min-h-full space-y-5 p-4 pb-6 text-comic-ink dark:text-dark-fg">
      <header className="flex items-start justify-between pt-1">
        <div>
          <div className="inline-block -rotate-1 bg-comic-cyan px-3 py-1 text-comic-ink comic-border comic-shadow-sm">
            <span className="font-comic-title text-xl tracking-wider">AI STORY GENERATOR</span>
          </div>
          <p className="mt-1 font-comic-ui text-xs font-semibold opacity-75">
            Deskripsikan idemu, AI akan menuliskan novelnya!
          </p>
        </div>
        <DarkToggle dark={dark} onToggle={toggleDark} />
      </header>

      <form onSubmit={generate} className={`${CARD} relative mt-3 space-y-4 p-4 comic-shadow-lg`}>
        <ComicSticker>PROMPT TO NOVEL!</ComicSticker>

        <div>
          <label htmlFor="story-title" className="mb-1 block font-comic-title text-sm tracking-wider">
            JUDUL (OPSIONAL)
          </label>
          <input
            id="story-title"
            type="text"
            maxLength={120}
            value={title}
            onChange={(e) => patch({ title: e.target.value })}
            placeholder="Kosongkan, AI yang akan membuatkan judul"
            className={inputCls}
          />
        </div>

        <div>
          <label htmlFor="story-premise" className="mb-1 block font-comic-title text-sm tracking-wider">
            DESKRIPSIKAN CERITA YANG KAMU MAU
          </label>
          <textarea
            id="story-premise"
            rows={5}
            value={premise}
            onChange={(e) => patch({ premise: e.target.value })}
            placeholder="Contoh: Seorang tukang bakso keliling di Surabaya yang tidak sengaja menemukan jam saku peninggalan penjelajah waktu dari tahun 3050..."
            className={`${inputCls} resize-none leading-relaxed`}
          />
          <p className="mt-1 font-comic-ui text-[10px] font-bold opacity-60">Minimal {PREMISE_MIN} karakter.</p>
        </div>

        <div>
          <span className="mb-1.5 block font-comic-title text-sm tracking-wider">FORMAT</span>
          <div className="grid grid-cols-2 gap-2">
            {FORMATS.map((f) => (
              <button
                key={f.value}
                type="button"
                aria-pressed={format === f.value}
                onClick={() => patch({ format: f.value })}
                className={`comic-btn rounded-xl px-2.5 py-2 font-comic-title text-xs tracking-wider text-comic-ink ${
                  format === f.value ? "bg-comic-yellow" : "bg-white dark:bg-dark-bg dark:text-dark-fg"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="mb-1.5 block font-comic-title text-sm tracking-wider">VISIBILITAS</span>
          <div className="grid grid-cols-2 gap-2">
            {[
              { value: true, label: "PUBLIK" },
              { value: false, label: "PRIVAT" },
            ].map((v) => (
              <button
                key={v.label}
                type="button"
                aria-pressed={isPublic === v.value}
                onClick={() => patch({ isPublic: v.value })}
                className={`comic-btn rounded-xl px-2.5 py-2 font-comic-title text-xs tracking-wider text-comic-ink ${
                  isPublic === v.value ? "bg-comic-yellow" : "bg-white dark:bg-dark-bg dark:text-dark-fg"
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <p role="alert" className="bg-comic-red px-3 py-2 font-comic-ui text-xs font-bold text-white comic-border-2">
            {error}
          </p>
        )}

        <ComicButton
          type="submit"
          icon={busy ? Loader2 : Sparkles}
          spin={busy}
          disabled={busy}
          className="w-full rounded-xl bg-comic-red py-3 font-comic-title text-lg tracking-wider text-white disabled:opacity-70"
        >
          {busy ? "AI SEDANG MENULIS CERITA..." : "GENERATE CERITA DENGAN AI"}
        </ComicButton>
      </form>
    </div>
  );
}
