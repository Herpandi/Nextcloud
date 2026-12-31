import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": Deno.env.get("APP_ORIGIN") || "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

function safeName(name: string) {
  const cleaned = name.replace(/[\\/\\\\]/g, "_").replace(/[\\u0000-\\u001f]/g, "").trim();
  if (!cleaned || cleaned === "." || cleaned === ".." || cleaned.length > 180) throw new Error("Nama file tidak valid.");
  return cleaned;
}
function ncHeaders(extra: Record<string,string> = {}) {
  const user = Deno.env.get("NEXTCLOUD_USERNAME")!;
  const pass = Deno.env.get("NEXTCLOUD_APP_PASSWORD")!;
  return { Authorization: `Basic ${btoa(`${user}:${pass}`)}`, ...extra };
}
function ncBase() {
  const base = Deno.env.get("NEXTCLOUD_URL")!.replace(/\/+$/, "");
  return `${base}/remote.php/dav/files/${encodeURIComponent(Deno.env.get("NEXTCLOUD_USERNAME")!)}`;
}
async function ncRequest(path: string, init: RequestInit = {}) {
  return fetch(`${ncBase()}/${path.split("/").map(encodeURIComponent).join("/")}`, {
    ...init, headers: ncHeaders(init.headers as Record<string,string> || {})
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const auth = req.headers.get("Authorization") || "";
    if (!auth.startsWith("Bearer ")) return json({ error: "Token autentikasi tidak ditemukan." }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const userClient = createClient(supabaseUrl, anon, { global: { headers: { Authorization: auth } } });
    const { data: { user }, error: userError } = await userClient.auth.getUser();
    if (userError || !user) return json({ error: "Sesi tidak valid." }, 401);

    const admin = createClient(supabaseUrl, serviceKey);
    const body = await req.json();
    const action = body.action;

    if (action === "upload") {
      const name = safeName(String(body.name || ""));
      const base64 = String(body.fileBase64 || "");
      if (!base64 || base64.length > 12_000_000) return json({ error: "File kosong atau melebihi batas demo 9 MB." }, 413);
      const binary = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
      const path = `${user.id}/${crypto.randomUUID()}-${name}`;
      const response = await ncRequest(path, {
        method: "PUT",
        headers: { "Content-Type": String(body.contentType || "application/octet-stream") },
        body: binary
      });
      if (!response.ok && response.status !== 201 && response.status !== 204)
        return json({ error: `Nextcloud gagal menerima file (HTTP ${response.status}).` }, 502);

      const { error } = await admin.from("cloud_files").insert({
        owner_id: user.id, name, storage_path: path, size_bytes: binary.byteLength,
        content_type: String(body.contentType || "application/octet-stream")
      });
      if (error) {
        await ncRequest(path, { method: "DELETE" });
        throw error;
      }
      return json({ success: true });
    }

    const id = String(body.id || "");
    if (!id) return json({ error: "ID file tidak ditemukan." }, 400);
    const { data: file, error: lookupError } = await admin.from("cloud_files")
      .select("*").eq("id", id).eq("owner_id", user.id).single();
    if (lookupError || !file) return json({ error: "File tidak ditemukan atau bukan milik akun Anda." }, 404);

    if (action === "delete") {
      const response = await ncRequest(file.storage_path, { method: "DELETE" });
      if (!response.ok && response.status !== 404) return json({ error: `Gagal menghapus file dari Nextcloud (HTTP ${response.status}).` }, 502);
      const { error } = await admin.from("cloud_files").delete().eq("id", id).eq("owner_id", user.id);
      if (error) throw error;
      return json({ success: true });
    }

    if (action === "share") {
      const endpoint = `${Deno.env.get("NEXTCLOUD_URL")!.replace(/\\/+$/, "")}/ocs/v2.php/apps/files_sharing/api/v1/shares`;
      const form = new URLSearchParams({ path: `/${file.storage_path}`, shareType: "3", permissions: "1" });
      const response = await fetch(endpoint, {
        method: "POST",
        headers: ncHeaders({ "OCS-APIRequest": "true", "Accept": "application/json", "Content-Type": "application/x-www-form-urlencoded" }),
        body: form
      });
      const payload = await response.json();
      const share = payload?.ocs?.data;
      if (!response.ok || !share?.url) return json({ error: "Nextcloud gagal membuat tautan berbagi. Periksa pengaturan sharing pada Nextcloud." }, 502);
      return json({ success: true, url: share.url });
    }
    return json({ error: "Aksi tidak dikenal." }, 400);
  } catch (err) {
    console.error(err);
    return json({ error: err instanceof Error ? err.message : "Terjadi kesalahan server." }, 500);
  }
});