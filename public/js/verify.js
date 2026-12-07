const params = new URLSearchParams(window.location.search);
const token = params.get("token");
// Diisi register.js setelah pendaftaran berhasil: /verify?email=...
const emailFromUrl = (params.get("email") || "").trim();

function showState(id) {
  ["stateLoading", "stateSuccess", "stateError", "stateNoToken"].forEach((s) => {
    document.getElementById(s).classList.toggle("hidden", s !== id);
  });
}

async function resendVerification(emailInputId, alertId, btnId) {
  const email = document.getElementById(emailInputId).value.trim();
  const alertEl = document.getElementById(alertId);
  const btn = document.getElementById(btnId);

  alertEl.className = "resend-alert hidden";

  if (!email) {
    alertEl.className = "resend-alert danger";
    alertEl.textContent = "Masukkan emailmu terlebih dahulu.";
    return;
  }

  const label = btn.textContent;
  btn.disabled = true;
  btn.textContent = "Mengirim...";

  try {
    const res = await fetch("/api/auth/resend-verification", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const result = await res.json();

    alertEl.className = result.success ? "resend-alert success" : "resend-alert danger";
    alertEl.textContent = result.message;
  } catch {
    alertEl.className = "resend-alert danger";
    alertEl.textContent = "Tidak dapat terhubung ke server.";
  } finally {
    btn.disabled = false;
    btn.textContent = label;
  }
}

// Wire up resend buttons
document.getElementById("resendBtn").addEventListener("click", () =>
  resendVerification("resendEmail", "resendAlert", "resendBtn")
);
document.getElementById("resendBtn2").addEventListener("click", () =>
  resendVerification("resendEmail2", "resendAlert2", "resendBtn2")
);

// Surel yang diketahui dari ?email=: tampilkan sebagai teks (bukan HTML),
// isi kolom kirim ulang, dan sembunyikan kolom isian di keadaan "Cek surelmu".
if (emailFromUrl) {
  document.getElementById("sentToText").textContent =
    `Tautan verifikasi sudah dikirim ke ${emailFromUrl}. Buka tautan itu untuk mengaktifkan akunmu, lalu masuk.`;
  document.getElementById("resendEmail2").value = emailFromUrl;
  document.getElementById("resendEmail").value = emailFromUrl;
  document.getElementById("resendEmail2Field").classList.add("hidden");
}

// Main flow
if (!token) {
  showState("stateNoToken");
} else {
  showState("stateLoading");

  fetch(`/api/auth/verify/${token}`)
    .then((res) => res.json())
    .then((result) => {
      if (result.success) {
        showState("stateSuccess");
      } else {
        document.getElementById("errorMsg").textContent = result.message;
        showState("stateError");
      }
    })
    .catch(() => {
      document.getElementById("errorMsg").textContent =
        "Tidak dapat terhubung ke server. Coba lagi nanti.";
      showState("stateError");
    });
}
