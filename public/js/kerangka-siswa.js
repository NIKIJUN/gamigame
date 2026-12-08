// ─── kerangka-siswa.js ────────────────────────────────────────────────────────
// Kerangka bersama halaman siswa: sesi, data pengguna di kartu pengguna,
// tombol keluar, dan pembantu umum. Muat setelah session.js dan sebelum skrip
// halaman. Nama-nama di bawah (student, token, firstName, apiGet, createEl, ...)
// dipakai langsung oleh skrip halaman.

// ─── Sesi & data user ─────────────────────────────────────────────────────────
const token = requireSessionToken();
let student = {};

try { student = JSON.parse(localStorage.getItem("gamigame_user")) || {}; } catch (e) {}

// Token ada tetapi data pengguna tidak: sesi tidak lengkap, kembali ke /login
if (token && !student.id) redirectToLogin();

const displayName = (student.full_name || student.username || "").trim() || "Siswa";
const nameParts   = displayName.split(/\s+/);
const firstName   = nameParts[0];
const initials    = nameParts.length > 1
  ? nameParts[0].charAt(0) + nameParts[nameParts.length - 1].charAt(0)
  : nameParts[0].charAt(0);

document.getElementById("studentNameTop").textContent  = displayName;
document.getElementById("studentInitials").textContent = initials.toUpperCase();

// Kelas hanya ditampilkan kalau datanya ada; tidak ada nilai pengganti.
function renderRole(studentClass) {
  document.getElementById("studentRole").textContent = studentClass ? `Siswa · ${studentClass}` : "Siswa";
}
renderRole(student.class);

// ─── Logout (sidebar desktop & bilah atas mobile) ─────────────────────────────
document.querySelectorAll(".tombol-keluar").forEach((button) => {
  button.addEventListener("click", () => {
    localStorage.removeItem("gamigame_token");
    localStorage.removeItem("gamigame_user");
    window.location.href = "/login";
  });
});

// ─── Pembantu ─────────────────────────────────────────────────────────────────
const $ = (id) => document.getElementById(id);

async function apiGet(path) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  const response = await fetch(path, { headers });
  handleUnauthorized(response);
  const result = await response.json().catch(() => ({}));

  if (!response.ok || result.success === false) {
    throw new Error(result.message || "Terjadi kesalahan saat menghubungi server.");
  }

  return result.data || {};
}

function createEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined && text !== null) el.textContent = text;
  return el;
}

const idOf = (value) => (value && typeof value === "object" ? String(value._id) : String(value));

const capitalize = (text) => (text ? text.charAt(0).toUpperCase() + text.slice(1) : "");

// ─── Kelas dari server ────────────────────────────────────────────────────────
// Data login lama di localStorage belum membawa class; /api/auth/me selalu terbaru.
async function loadProfile() {
  if (!token) return;

  try {
    const data = await apiGet("/api/auth/me");
    renderRole(data.user?.class);
  } catch (error) {
    // Tetap memakai data dari localStorage
  }
}

loadProfile();
