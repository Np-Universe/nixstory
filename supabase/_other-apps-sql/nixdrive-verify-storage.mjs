// NixDrive storage health check.
// Jalankan: node supabase/nixdrive-verify-storage.mjs
// Cek ini hanya perlu anon key — memastikan bucket 'nixdrive' sudah dibuat
// di Supabase (via supabase/supabase_nixdrive.sql) dan public-read berfungsi.

import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const envPath = join(root, ".env");
const bucket = "nixdrive";

function loadEnv() {
  const out = {};
  if (!existsSync(envPath)) return out;
  for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
    if (!line || line.trim().startsWith("#")) continue;
    const i = line.indexOf("=");
    if (i === -1) continue;
    out[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return out;
}

const env = loadEnv();
const url = env.VITE_SUPABASE_URL;
const anonKey = env.VITE_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  console.error("❌ VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY tidak ditemukan di .env");
  process.exit(1);
}

const supabase = createClient(url, anonKey);

async function main() {
  // List objek di folder root bucket — butuh bucket ada + policy SELECT (public read).
  const { data, error } = await supabase.storage.from(bucket).list("", { limit: 1, offset: 0 });

  if (error) {
    console.error(`❌ Bucket "storage/${bucket}" belum siap.`);
    console.error(`   Pesan dari Supabase: ${error.message}`);
    console.error(
      "   Jalankan dulu isi supabase/supabase_nixdrive.sql di Supabase SQL Editor, lalu jalankan script ini lagi."
    );
    process.exit(1);
  }

  console.log(`✅ Bucket "storage/${bucket}" aktif dan bisa dibaca publik (anon key).`);
  console.log(`   Isi folder root saat ini: ${data.length} file.`);

  const { data: pub } = supabase.storage.from(bucket).getPublicUrl("__probe__");
  console.log(`   Contoh URL publik: ${pub.publicUrl}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});