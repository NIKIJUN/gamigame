// ─── Sesi login ───────────────────────────────────────────────────────────────
// Dipakai halaman yang memanggil endpoint ber-token. Muat sebelum skrip halaman.
// Kalau token tidak ada atau ditolak server (401), sesi dihapus dan halaman
// diarahkan ke /login.

function redirectToLogin() {
  localStorage.removeItem("gamigame_token");
  localStorage.removeItem("gamigame_user");
  window.location.replace("/login");
}

// Panggil di awal skrip halaman. Mengembalikan token, atau null setelah mengarahkan.
// Token juga diperiksa ke server sekali, supaya halaman yang saat dimuat hanya
// memanggil endpoint publik tetap kembali ke /login kalau tokennya ditolak.
function requireSessionToken() {
  const token = localStorage.getItem("gamigame_token");
  if (!token) {
    redirectToLogin();
    return null;
  }

  fetch("/api/auth/me", { headers: { Authorization: `Bearer ${token}` } })
    .then((response) => {
      if (response.status === 401) redirectToLogin();
    })
    .catch(() => {
      // Gangguan jaringan bukan berarti token ditolak; biarkan halaman tetap terbuka
    });

  return token;
}

// Panggil pada setiap balasan fetch ke endpoint ber-token.
function handleUnauthorized(response) {
  if (response.status === 401) {
    redirectToLogin();
    throw new Error("Sesi berakhir. Silakan login ulang.");
  }
}
