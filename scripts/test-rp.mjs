// Test nyata RP chat LARP (end-to-end ke Supabase + edge function).
// Jalankan: npm run test:rp   (butuh D:\larp\.env terisi)
//
// Yang diuji:
//   1. Tabel LARP ada & app_settings.ollama_model terisi (backend hidup).
//   2. BALASAN TETAP DISIMPAN walau client memutus stream di tengah
//      (mensimulasikan app ditutup/di-kill) — inti fitur "jalan di background".
//   3. Stream normal: balasan tersimpan dengan id yang dikirim client.
//
// Skrip ini membuat satu karakter sementara lalu menghapusnya kembali
// (cascade menghapus pesannya).

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function loadEnv() {
  const text = readFileSync(join(root, ".env"), "utf8");
  const env = {};
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
    if (m) env[m[1]] = m[2].replace(/^['"]|['"]$/g, "");
  }
  return env;
}

const env = loadEnv();
const URL_BASE = env.VITE_SUPABASE_URL;
const ANON = env.VITE_SUPABASE_ANON_KEY;
if (!URL_BASE || !ANON) {
  console.error("VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY kosong di .env");
  process.exit(1);
}
const CHAT = `${URL_BASE}/functions/v1/larp-chat`;

const authHeaders = () => ({
  "Content-Type": "application/json",
  apikey: ANON,
  Authorization: `Bearer ${ANON}`,
});

let passed = 0;
let failed = 0;
function check(name, ok, detail = "") {
  if (ok) {
    passed++;
    console.log(`  PASS  ${name}`);
  } else {
    failed++;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

async function rest(path, opts = {}) {
  const res = await fetch(`${URL_BASE}/rest/v1/${path}`, {
    ...opts,
    headers: { ...authHeaders(), ...(opts.headers || {}) },
  });
  const body = await res.text();
  let json = null;
  try {
    json = body ? JSON.parse(body) : null;
  } catch {
    /* keep text */
  }
  if (!res.ok) {
    throw new Error(`REST ${path} HTTP ${res.status}: ${body.slice(0, 300)}`);
  }
  return json;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function pollForAssistantMessage(id, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const rows = await rest(`messages?id=eq.${id}&select=id,message_text,action_text`);
    if (rows && rows.length > 0) return rows[0];
    await sleep(2500);
  }
  return null;
}

// Baca SSE sampai callback bilang berhenti. Return { sawDone }.
async function readStream(response, onDelta, shouldStop) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let event = "";
  let sawDone = false;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        const t = line.trim();
        if (!t) {
          event = "";
          continue;
        }
        if (t.startsWith("event:")) {
          event = t.slice(6).trim();
          continue;
        }
        if (!t.startsWith("data:")) continue;
        const parsed = JSON.parse(t.slice(5).trim() || "null");
        if (event === "content_delta") onDelta?.(parsed?.text || "");
        if (event === "done") sawDone = true;
      }
      if (shouldStop?.()) break;
    }
  } catch (err) {
    if (err?.name !== "AbortError") throw err;
  } finally {
    try {
      await reader.cancel();
    } catch {
      /* ignore */
    }
  }
  return { sawDone };
}

async function main() {
  console.log(`Backend: ${URL_BASE}`);
  console.log("\n[1] Backend & tabel");
  let settings = [];
  try {
    settings = await rest("app_settings?select=key,value&order=key.asc");
  } catch (e) {
    check("app_settings terbaca", false, e.message);
  }
  check("app_settings terbaca", Array.isArray(settings));
  const model = settings.find((s) => s.key === "ollama_model");
  check("model obrolan terpasang (ollama_model)", Boolean(model?.value), model ? "" : "belum di-set");

  console.log("\n[2] Buat karakter sementara");
  const created = await rest("characters", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({
      character_name: "Uji Otomatis",
      user_fictional_name: "Penguji",
      story: "Karakter sementara untuk pengujian otomatis.",
      personality: "Ringkas, cepat menjawab.",
      dos_donts: "",
    }),
  });
  const charId = created[0].id;
  check("karakter sementara dibuat", Boolean(charId), charId);
  console.log(`      id=${charId}`);

  const basePrompt =
    "Kamu adalah Uji Otomatis. Balas SINGKAT (maks 2 baris) dengan format persis:\n" +
    "[ACTION]\naksi singkat\n[/ACTION]\n[MESSAGE]\ndialog singkat\n[/MESSAGE]";

  try {
    console.log("\n[3] Background: client putus di tengah, balasan tetap disimpan");
    const bgId = crypto.randomUUID();
    const ac = new AbortController();
    const res = await fetch(CHAT, {
      method: "POST",
      headers: authHeaders(),
      signal: ac.signal,
      body: JSON.stringify({
        request_type: "chat",
        stream: true,
        systemPrompt: basePrompt,
        messages: [{ role: "user", content: "[MESSAGE]\nHalo, siapa kamu?\n[/MESSAGE]" }],
        character_id: charId,
        character_name: "Uji Otomatis",
        user_fictional_name: "Penguji",
        assistant_message_id: bgId,
      }),
    });
    check("larp-chat merespons", res.ok, `HTTP ${res.status}`);
    let deltas = 0;
    await readStream(res, () => {
      deltas++;
      if (deltas === 1) ac.abort(); // putuskan koneksi seperti app ditutup
    });
    console.log(`      stream diputus setelah ${deltas} delta`);
    const saved = await pollForAssistantMessage(bgId, 150000);
    check(
      "balasan tersimpan server walau client putus",
      Boolean(saved && (saved.message_text || saved.action_text)),
      saved ? "row kosong" : "tidak ada row dalam 150s",
    );
    if (saved) {
      console.log(`      message_text: ${JSON.stringify((saved.message_text || "").slice(0, 80))}`);
      console.log(`      action_text : ${JSON.stringify((saved.action_text || "").slice(0, 80))}`);
    }

    console.log("\n[4] Stream normal sampai selesai");
    const fullId = crypto.randomUUID();
    const res2 = await fetch(CHAT, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({
        request_type: "chat",
        stream: true,
        systemPrompt: basePrompt,
        messages: [{ role: "user", content: "[MESSAGE]\nSebut satu warna.\n[/MESSAGE]" }],
        character_id: charId,
        character_name: "Uji Otomatis",
        user_fictional_name: "Penguji",
        assistant_message_id: fullId,
      }),
    });
    check("larp-chat merespons (2)", res2.ok, `HTTP ${res2.status}`);
    const { sawDone } = await readStream(res2);
    check("event 'done' diterima", sawDone);
    const saved2 = await pollForAssistantMessage(fullId, 60000);
    check(
      "balasan normal tersimpan dengan id yang dikirim client",
      Boolean(saved2 && (saved2.message_text || saved2.action_text)),
      saved2 ? "row kosong" : "tidak ada row",
    );
  } finally {
    console.log("\n[5] Bersih-bersih");
    try {
      await rest(`characters?id=eq.${charId}`, { method: "DELETE" });
      check("karakter sementara dihapus", true);
    } catch (e) {
      check("karakter sementara dihapus", false, e.message);
    }
  }

  console.log(`\nHasil: ${passed} lulus, ${failed} gagal`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error("Test error:", e);
  process.exit(1);
});
