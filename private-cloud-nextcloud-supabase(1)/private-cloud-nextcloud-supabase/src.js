import { createClient } from "@supabase/supabase-js";
import "./style.css";

const cfg = window.APP_CONFIG || {};

const supabaseUrl =
  import.meta.env.VITE_SUPABASE_URL || cfg.SUPABASE_URL || "";

const supabaseKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  cfg.SUPABASE_ANON_KEY ||
  "";

const configured = Boolean(
  supabaseUrl &&
  supabaseKey &&
  !supabaseUrl.includes("PROJECT-REF") &&
  !supabaseKey.includes("SUPABASE_ANON_KEY")
);

const supabase = configured
  ? createClient(supabaseUrl, supabaseKey)
  : null;
let mode = "login";
let currentUser = null;

const $ = (id) => document.getElementById(id);
const authView = $("auth-view"), dashboardView = $("dashboard-view");
const showMessage = (el, msg, error=false) => { el.textContent = msg; el.className = `message ${msg ? (error ? "error" : "success") : ""}`; };
const formatSize = (n=0) => n < 1024 ? `${n} B` : n < 1048576 ? `${(n/1024).toFixed(1)} KB` : `${(n/1048576).toFixed(1)} MB`;
const escapeHtml = (s="") => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

function setMode(next) {
  mode = next;
  document.querySelectorAll(".tab").forEach(b => b.classList.toggle("active", b.dataset.tab === mode));
  $("auth-title").textContent = mode === "login" ? "Selamat datang kembali" : "Buat akun CloudSpace";
  $("auth-subtitle").textContent = mode === "login" ? "Masuk untuk membuka ruang penyimpanan Anda." : "Daftar untuk membuat ruang penyimpanan pribadi.";
  $("auth-submit").textContent = mode === "login" ? "Masuk ke CloudSpace" : "Buat akun";
  $("password").autocomplete = mode === "login" ? "current-password" : "new-password";
  showMessage($("auth-message"), "");
}
document.querySelectorAll(".tab").forEach(b => b.addEventListener("click", () => setMode(b.dataset.tab)));

function showDashboard(user) {
  currentUser = user;
  authView.classList.add("hidden"); dashboardView.classList.remove("hidden");
  $("user-area").classList.remove("hidden"); $("user-email").textContent = user.email || "Pengguna";
  loadFiles();
}
function showAuth() {
  currentUser = null;
  dashboardView.classList.add("hidden"); authView.classList.remove("hidden");
  $("user-area").classList.add("hidden");
}
async function invoke(action, extra={}) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error("Sesi login berakhir. Silakan masuk kembali.");
  const { data, error } = await supabase.functions.invoke("nextcloud-files", {
    body: { action, ...extra },
    headers: { Authorization: `Bearer ${session.access_token}` }
  });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return data;
}

$("auth-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!configured) return showMessage($("auth-message"), "Konfigurasi Supabase belum diisi. Ikuti README.md.", true);
  const email = $("email").value.trim(), password = $("password").value;
  $("auth-submit").disabled = true;
  try {
    if (mode === "login") {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      showDashboard(data.user);
    } else {
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) throw error;
      if (data.session) showDashboard(data.user);
      else showMessage($("auth-message"), "Pendaftaran berhasil. Periksa email untuk konfirmasi, lalu masuk.");
    }
  } catch (err) { showMessage($("auth-message"), err.message || "Autentikasi gagal.", true); }
  finally { $("auth-submit").disabled = false; }
});

$("logout-btn").addEventListener("click", async () => { if (supabase) await supabase.auth.signOut(); showAuth(); });
$("upload-btn").addEventListener("click", () => $("file-input").click());
$("file-input").addEventListener("change", async (e) => {
  const files = [...e.target.files]; if (!files.length) return;
  $("upload-btn").disabled = true;
  for (const file of files) {
    try {
      showMessage($("app-message"), `Mengunggah ${file.name}…`);
      await invoke("upload", { name: file.name, contentType: file.type || "application/octet-stream", fileBase64: await toBase64(file) });
    } catch (err) { showMessage($("app-message"), `Gagal mengunggah ${file.name}: ${err.message}`, true); }
  }
  e.target.value = ""; $("upload-btn").disabled = false; await loadFiles();
});
function toBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = reject; reader.readAsDataURL(file);
  });
}
async function loadFiles() {
  if (!supabase || !currentUser) return;
  $("files-body").innerHTML = '<tr><td colspan="4" class="empty">Memuat file…</td></tr>';
  try {
    const { data, error } = await supabase.from("cloud_files").select("id,name,size_bytes,content_type,created_at").order("created_at", { ascending: false });
    if (error) throw error;
    $("file-count").textContent = `${data.length} file`;
    if (!data.length) { $("files-body").innerHTML = '<tr><td colspan="4" class="empty">Belum ada file. Unggah file pertama Anda.</td></tr>'; return; }
    $("files-body").innerHTML = data.map(f => `<tr>
      <td><span class="file-symbol">▤</span><strong>${escapeHtml(f.name)}</strong></td>
      <td>${formatSize(f.size_bytes)}</td>
      <td>${new Date(f.created_at).toLocaleString("id-ID")}</td>
      <td class="actions"><button class="text-btn" data-action="share" data-id="${f.id}">Bagikan</button><button class="text-btn danger" data-action="delete" data-id="${f.id}">Hapus</button></td>
    </tr>`).join("");
    $("files-body").querySelectorAll("button").forEach(btn => btn.addEventListener("click", () => fileAction(btn.dataset.action, btn.dataset.id)));
  } catch (err) { $("files-body").innerHTML = `<tr><td colspan="4" class="empty">Tidak dapat memuat file: ${escapeHtml(err.message)}</td></tr>`; }
}
async function fileAction(action, id) {
  try {
    if (action === "delete" && !confirm("Hapus file ini dari Nextcloud?")) return;
    const result = await invoke(action, { id });
    if (action === "share") {
      const url = result.url;
      if (!url) throw new Error("Nextcloud tidak mengembalikan tautan berbagi.");
      try { await navigator.clipboard.writeText(url); } catch {}
      showMessage($("app-message"), `Tautan berbagi: ${url}`);
      window.prompt("Salin tautan berbagi Nextcloud:", url);
    } else { showMessage($("app-message"), "File berhasil dihapus."); await loadFiles(); }
  } catch (err) { showMessage($("app-message"), err.message, true); }
}
$("refresh-btn").addEventListener("click", loadFiles);

if (!configured) showMessage($("auth-message"), "Atur public/config.js menggunakan nilai Supabase Anda sebelum menjalankan aplikasi.", true);
else {
  supabase.auth.getSession().then(({ data }) => data.session ? showDashboard(data.session.user) : showAuth());
  supabase.auth.onAuthStateChange((_event, session) => session ? showDashboard(session.user) : showAuth());
}
