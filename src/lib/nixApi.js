// Client NixStory: REST + edge function ke Supabase nixo-store, schema `nixstory`.
// Auth custom (username + password) lewat edge function `auth`, JWT HS256 dari server.

export const SUPA_URL = import.meta.env.VITE_SUPABASE_URL;
export const SUPA_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

const SESSION_KEY = "nix_session";

export function loadSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
  } catch {
    return null;
  }
}

export function saveSession(s) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(s));
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

export class ApiError extends Error {}

function parseJson(text) {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function call(url, init = {}) {
  const res = await fetch(url, init);
  const text = await res.text();
  const data = parseJson(text);
  if (res.status === 401 && init.headers?.Authorization) {
    // Token ditolak (kedaluwarsa). Minta login ulang.
    throw new ApiError("Sesi habis. Keluar lalu masuk lagi.");
  }
  if (res.status >= 400) {
    throw new ApiError(data?.error || data?.message || `Gagal (HTTP ${res.status})`);
  }
  return data;
}

// Header untuk PostgREST (schema `nixstory`). Edge function tidak boleh menerima
// Content-Profile: CORS function tidak mengizinkannya, dan function sudah pakai schema sendiri.
function headers(token, extra = {}) {
  return {
    apikey: SUPA_KEY,
    "Content-Type": "application/json",
    "Accept-Profile": "nixstory",
    "Content-Profile": "nixstory",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
}

function fnHeaders(token) {
  return {
    apikey: SUPA_KEY,
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

// Kolom publik cerita. `premise` sengaja tidak ada: prompt hanya lewat rpc (pemilik/admin).
const STORY_COLS = "id,user_id,title,format,summary,is_adult,is_public,is_hidden,season,season_of,previous_season_id,season_group_id,season_number,legacy_summary,novel_style,world_state,batch_goal,created_at,cover_url";

export function makeApi(session) {
  const token = session?.token;
  const rest = (path) => `${SUPA_URL}/rest/v1/${path}`;
  const select = (q) => call(rest(q), { headers: headers(token) });
  const rpc = (fn, args) =>
    call(rest(`rpc/${fn}`), { method: "POST", headers: headers(token), body: JSON.stringify(args) });

  return {
    auth: (action, username, password) =>
      call(`${SUPA_URL}/functions/v1/auth/${action}`, {
        method: "POST",
        headers: fnHeaders(null),
        body: JSON.stringify({ username, password }),
      }),

    stories: ({ scope, format, uid, limit = 100 }) => {
      const f = [
        `select=${STORY_COLS}`,
        "order=created_at.desc",
        `limit=${limit}`,
        scope === "mine" ? `user_id=eq.${uid}` : scope === "all" ? null : "is_public=eq.true",
        format ? `format=eq.${format}` : null,
      ].filter(Boolean);
      return select(`stories?${f.join("&")}`);
    },

    storyById: async (id) => (await select(`stories?id=eq.${id}&select=${STORY_COLS}`))[0] ?? null,

    // Premis (prompt) hanya untuk pemilik dan admin. Orang lain dapat null.
    storyPrompt: (id) => rpc("story_prompt", { p_story_id: id }),

    createStory: async ({ uid, title, premise, format, isPublic }) => {
      const data = await call(rest(`stories?select=${STORY_COLS}`), {
        method: "POST",
        headers: headers(token, { Prefer: "return=representation" }),
        body: JSON.stringify({ user_id: uid, title, premise, format, is_public: isPublic }),
      });
      return data[0];
    },

    updateStory: (id, patch) =>
      call(rest(`stories?id=eq.${id}`), {
        method: "PATCH",
        headers: headers(token, { Prefer: "return=minimal" }),
        body: JSON.stringify(patch),
      }),

    deleteStory: (id) => call(rest(`stories?id=eq.${id}`), { method: "DELETE", headers: headers(token) }),

    // Batalkan generasi yang sedang berjalan (RPC cancel_run, hanya pemilik/admin).
    cancelRun: (runId) => rpc("cancel_run", { p_run_id: runId }),

    // Hapus bab terakhir. Ringkasan dan world_state kembali ke snapshot bab itu (RPC delete_last_page).
    deleteLastPage: (storyId) => rpc("delete_last_page", { p_story_id: storyId }),

    pagesOf: (storyId) => select(`story_pages?story_id=eq.${storyId}&select=page_no,content,chapter_title&order=page_no`),

    // Cover AI. Gagal = null, sampul fallback tetap tampil.
    storyCover: async (story) => {
      try {
        const premise = (await rpc("story_prompt", { p_story_id: story.id })) ?? "";
        const data = await call(`${SUPA_URL}/functions/v1/nixstory-ai`, {
          method: "POST",
          headers: fnHeaders(token),
          body: JSON.stringify({
            request_type: "story_cover",
            story_id: story.id,
            title: story.title,
            premise,
            format: story.format,
          }),
        });
        return data?.cover_url ?? null;
      } catch {
        return null;
      }
    },

    // Judul cerita dari premis (dipakai saat judul kosong). Gagal = kosong, pemanggil pakai fallback.
    storyTitle: async (premise) => {
      try {
        const data = await call(`${SUPA_URL}/functions/v1/nixstory-ai`, {
          method: "POST",
          headers: fnHeaders(token),
          body: JSON.stringify({ request_type: "story_title", messages: [{ role: "user", content: premise }] }),
        });
        return String(data?.title || "").trim();
      } catch {
        return "";
      }
    },

    // Generasi halaman dijalankan edge function `nixstory-ai`. Hasilnya ditulis ke story_pages.
    // mode: "next" (halaman berikutnya), "revise" (tulis ulang pageNo), dengan arahan opsional.
    startRun: async (story, { uuid, mode = "next", pageNo = null, direction = null, selection = null, content = null }) => {
      const pages = await select(`story_pages?story_id=eq.${story.id}&select=page_no,content&order=page_no`);
      const premise = (await rpc("story_prompt", { p_story_id: story.id })) ?? "";
      const targetPageNo = ["revise", "revise_span", "manual"].includes(mode) && pageNo ? pageNo : pages.length + 1;
      await call(`${SUPA_URL}/functions/v1/nixstory-ai`, {
        method: "POST",
        headers: fnHeaders(token),
        body: JSON.stringify({
          request_type: "story_run",
          run_id: uuid,
          story_id: story.id,
          mode,
          premise,
          summary: story.summary,
          world_state: story.world_state,
          legacy_summary: story.legacy_summary,
          format: "novel",
          novel_style: story.format === "light_novel" ? "light_novel" : "standard",
          is_adult: false,
          pages,
          direction: direction || null,
          selection: selection || null,
          content: content ?? null,
          target_page_no: targetPageNo,
          total_pages: 1,
        }),
      });
      return uuid;
    },

    runStatus: async (runId) =>
      (await select(`story_runs?id=eq.${runId}&select=status,error,current_page,progress,created_at`))[0] ?? null,

    profileNames: async () => {
      const rows = await select("profiles?select=id,username&limit=1000");
      return Object.fromEntries(rows.map((r) => [r.id, r.username]));
    },

    adminPrompts: () => select("prompt_logs?select=*&order=created_at.desc&limit=200"),

    // ── Admin panel (web) ──
    adminUsers: () => select("profiles?select=id,username,role,created_at&order=created_at.desc&limit=1000"),

    adminRuns: () =>
      select("story_runs?select=id,story_id,status,current_page,progress,created_at&order=created_at.desc&limit=100"),

    adminResetPassword: (userId, password) =>
      call(`${SUPA_URL}/functions/v1/nixstory-admin/reset-password`, {
        method: "POST",
        headers: fnHeaders(token),
        body: JSON.stringify({ user_id: userId, password }),
      }),

    adminDeleteUser: (userId) =>
      call(`${SUPA_URL}/functions/v1/nixstory-admin/delete-user`, {
        method: "POST",
        headers: fnHeaders(token),
        body: JSON.stringify({ user_id: userId }),
      }),
  };
}
