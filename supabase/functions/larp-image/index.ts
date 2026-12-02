// LARP Image — generate karakter profil photo via Gemini (gemini-2.5-flash-image),
// dengan fallback otomatis ke Pollinations image (gratis, tanpa API key).
// Upload ke bucket public character-avatars, simpan public URL ke
// characters.profile_image_url. Path per karakter {id}.png (regenerate = overwrite).
// Fallback dipicu pada SEMUA kegagalan Gemini (429/quota/network/safety-block/5xx)
// supaya karakter 18+ pun tidak kena blokir.
// @ts-nocheck
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const GEMINI_KEY = Deno.env.get("GEMINI_API_KEY") || "";
const GEMINI_MODEL = Deno.env.get("GEMINI_IMAGE_MODEL") || "gemini-2.5-flash-image";
const BUCKET = "character-avatars";

// ===== Pollinations image fallback (gratis, tanpa key) =====
const P_BASE = Deno.env.get("POLLINATIONS_IMAGE_BASE") || "https://image.pollinations.ai";
const P_MODEL = Deno.env.get("POLLINATIONS_IMAGE_MODEL") || "flux";
const P_W = Deno.env.get("POLLINATIONS_IMAGE_W") || "1024";
const P_H = Deno.env.get("POLLINATIONS_IMAGE_H") || "1024";

const ART_STYLE =
  "anime/manga art style, semi-realistic proportions, soft cel-shading, " +
  "detailed expressive eyes with sharp highlights, detailed hair strands with gradient shading, " +
  "warm soft color palette, clean linework, portrait framing, soft dramatic lighting";

function buildImagePrompt({ name = "", story = "", personality = "", dos_donts = "", mode = "avatar" }) {
  const framing =
    mode === "scene"
      ? "Requirements: cinema-style scene view of the described moment, character(s) in action/expression per description, expressive and emotional, composed like an anime/manga scene cut, no text, no watermark, high quality digital art."
      : "Requirements: single character only, head-and-shoulders portrait, face clearly visible and centered, square avatar framing, no text, no watermark, high quality digital art.";
  return [
    mode === "scene" ? "Anime scene illustration of a story moment." : "Character portrait avatar.",
    `Character name: ${String(name || "").trim() || "(unknown)"}`,
    `Appearance-relevant details from backstory: ${String(story || "").trim() || "(none given — invent from personality)"}`,
    `Personality/traits: ${String(personality || "").trim() || "(none given)"}`,
    `Behavior rules: ${String(dos_donts || "").trim() || "(none given)"}`,
    `Style: ${ART_STYLE}`,
    framing,
  ].join("\n");
}

function base64ToBytes(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function jsonError(status, message, extra = {}) {
  return new Response(JSON.stringify({ error: message, ...extra }), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

// GET image bytes dari Pollinations. `safe=false` supaya tidak kena blokir
// filter bawaan untuk pengaturan karakter dewasa.
async function callPollinationsImage(prompt) {
  const seed = Deno.env.get("POLLINATIONS_IMAGE_SEED") || String(Math.floor(Math.random() * 1e9));
  const url =
    `${P_BASE}/prompt/${encodeURIComponent(prompt)}?width=${P_W}&height=${P_H}` +
    `&nologo=true&model=${encodeURIComponent(P_MODEL)}&safe=false&seed=${seed}`;
  const res = await fetch(url);
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Pollinations image HTTP ${res.status}: ${errText.slice(0, 300)}`);
  }
  const contentType = res.headers.get("content-type") || "image/jpeg";
  if (!contentType.startsWith("image/")) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Pollinations tidak mengembalikan gambar (${contentType}): ${errText.slice(0, 200)}`);
  }
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.length === 0) throw new Error("Pollinations mengembalikan gambar kosong.");
  return { bytes, contentType };
}

async function persistImage(supabase, supabaseUrl, id, bytes, contentType, mode = "avatar") {
  const fileName = mode === "scene" ? `${String(id)}-${Date.now()}.png` : `${String(id)}.png`;
  const blob = new Blob([bytes], { type: contentType });
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(fileName, blob, { contentType, upsert: true });
  if (error) throw new Error("Upload storage gagal: " + error.message);

  const publicUrl = `${supabaseUrl}/storage/v1/object/public/${BUCKET}/${fileName}`;

  // Hanya mode avatar yang menulis ke tabel characters. Scene & story tidak.
  if (mode === "avatar") {
    const { error: updateError } = await supabase
      .from("characters")
      .update({ profile_image_url: publicUrl })
      .eq("id", id);
    if (updateError) {
      throw new Error("Gambar jadi tapi gagal simpan URL: " + updateError.message);
    }
  }
  return publicUrl;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonError(500, "SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY tidak tersedia di env function.");
  }
  if (!GEMINI_KEY) {
    console.warn("[larp-image] GEMINI_API_KEY belum di-set — langsung fallback ke Pollinations.");
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return jsonError(400, "Invalid JSON body");
  }

  const { id, name, story = "", personality = "", dos_donts = "", mode = "avatar" } = body;
  if (!id) {
    return jsonError(400, "id karakter wajib diisi.");
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });

  // 1. Pastikan bucket public ada (auto-create tanpa langkah dashboard).
  try {
    const { data: bucket, error } = await supabase.storage.getBucket(BUCKET);
    if (error || !bucket) {
      const { error: createErr } = await supabase.storage.createBucket(BUCKET, { public: true });
      if (createErr) {
        const { error: updateErr } = await supabase.storage.updateBucket(BUCKET, { public: true });
        if (updateErr) {
          return jsonError(500, "Gagal memastikan bucket storage.", { detail: updateErr?.message });
        }
      }
    } else if (!bucket.public) {
      await supabase.storage.updateBucket(BUCKET, { public: true });
    }
  } catch (err) {
    return jsonError(500, "Error akses storage bucket.", { detail: String(err?.message || err) });
  }

  // 2. Resolusi data karakter: body (dari manual generate) atau DB (dari chat scene).
  let charName = name;
  let charStory = story;
  let charPersonality = personality;
  let charDosDonts = dos_donts;
  if (!charName) {
    const { data: row, error: rowErr } = await supabase
      .from("characters")
      .select("character_name, story, personality, dos_donts")
      .eq("id", id)
      .maybeSingle();
    if (rowErr || !row) {
      return jsonError(404, "Karakter tidak ditemukan: " + (rowErr?.message || "id tidak cocok"));
    }
    charName = row.character_name;
    charStory = row.story || "";
    charPersonality = row.personality || "";
    charDosDonts = row.dos_donts || "";
  }
  if (!String(charName || "").trim()) {
    return jsonError(400, "Nama karakter kosong.");
  }

  const prompt = buildImagePrompt({ name: charName, story: charStory, personality: charPersonality, dos_donts: charDosDonts, mode });

  // 2a. Coba Gemini dulu.
  let image = null;
  let gemError = null;
  try {
    const gemRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
      }
    );
    if (!gemRes.ok) {
      const errText = await gemRes.text().catch(() => "");
      gemError = `Gemini HTTP ${gemRes.status}: ${errText.slice(0, 300)}`;
    } else {
      const gemJson = await gemRes.json().catch(() => null);
      const parts = gemJson?.candidates?.[0]?.content?.parts || [];
      const inline = parts.find((p) => p?.inlineData)?.inlineData || null;
      if (inline?.data && inline?.mimeType) {
        image = { bytes: base64ToBytes(inline.data), contentType: inline.mimeType };
      } else {
        gemError = "Gemini tidak mengembalikan gambar (inlineData kosong).";
      }
    }
  } catch (err) {
    gemError = `Gemini network error: ${String(err?.message || err)}`;
  }

  // 2b. Fallback Pollinations kalau Gemini gagal (apa pun penyebabnya).
  if (!image) {
    console.warn("[larp-image] Gemini gagal, fallback ke Pollinations image. " + gemError);
    try {
      image = await callPollinationsImage(prompt);
    } catch (fbErr) {
      return jsonError(502, `Pembuatan gambar gagal. Gemini ${gemError}; fallback Pollinations juga gagal: ${String(fbErr?.message || fbErr)}`);
    }
  }

  // 3-4. Upload + simpan URL (avatar) / kembalikan URL (scene).
  try {
    const publicUrl = await persistImage(supabase, supabaseUrl, id, image.bytes, image.contentType, mode);
    return new Response(JSON.stringify({ ok: true, url: publicUrl }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return jsonError(500, String(err?.message || err));
  }
});