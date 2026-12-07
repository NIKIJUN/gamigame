const loginForm = document.getElementById("loginForm");
const alertBox = document.getElementById("alertBox");
const unverifiedBox = document.getElementById("unverifiedBox");
const unverifiedEmail = document.getElementById("unverifiedEmail");
const resendVerificationBtn = document.getElementById("resendVerificationBtn");
const loginBtn = document.getElementById("loginBtn");
const btnText = document.getElementById("btnText");
const btnLoader = document.getElementById("btnLoader");
const togglePassword = document.getElementById("togglePassword");
const passwordInput = document.getElementById("password");

// Forgot password modal elements
const forgotModal = document.getElementById("forgotModal");
const forgotModalCloseX = document.getElementById("forgotModalCloseX");
const forgotModalCancel = document.getElementById("forgotModalCancel");
const forgotPasswordLink = document.getElementById("forgotPasswordLink");
const forgotSubmitBtn = document.getElementById("forgotSubmitBtn");
const forgotBtnText = document.getElementById("forgotBtnText");
const forgotBtnLoader = document.getElementById("forgotBtnLoader");
const forgotEmail = document.getElementById("forgotEmail");
const forgotAlertBox = document.getElementById("forgotAlertBox");

// ── Akun belum diverifikasi ──────────────────────────────────────────────────
let unverifiedAddress = "";

function showUnverified(email) {
  unverifiedAddress = email;
  unverifiedEmail.textContent = email; // sebagai teks, bukan HTML
  unverifiedBox.classList.remove("hidden");
}

function hideUnverified() {
  unverifiedBox.classList.add("hidden");
}

resendVerificationBtn.addEventListener("click", async () => {
  resendVerificationBtn.disabled = true;
  resendVerificationBtn.textContent = "Mengirim...";
  await sendResendRequest(unverifiedAddress);
  resendVerificationBtn.disabled = false;
  resendVerificationBtn.textContent = "Kirim Ulang Verifikasi";
});

// Halaman tujuan setelah masuk, berdasarkan peran akun (enum role di src/models/User.js).
const DASHBOARD_BY_ROLE = {
  student: "/dashboard-student",
  teacher: "/dashboard-teacher",
  principal: "/dashboard-principal",
};

togglePassword.addEventListener("click", () => {
  passwordInput.type = passwordInput.type === "password" ? "text" : "password";
});

function showAlert(type, html) {
  alertBox.className = `alert-box ${type}`;
  alertBox.innerHTML = html;
}

function hideAlert() {
  alertBox.className = "alert-box hidden";
  alertBox.innerHTML = "";
}

function setLoading(loading) {
  loginBtn.disabled = loading;
  btnText.textContent = loading ? "Memproses..." : "Masuk";
  btnLoader.classList.toggle("hidden", !loading);
}

async function sendResendRequest(email) {
  try {
    const res = await fetch("/api/auth/resend-verification", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const result = await res.json();
    showAlert(result.success ? "success" : "danger", result.message);
  } catch {
    showAlert("danger", "Tidak dapat terhubung ke server.");
  }
}

// ── Forgot Password Modal ────────────────────────────────────────────────────

function openForgotModal() {
  forgotEmail.value = document.getElementById("email").value.trim();
  forgotAlertBox.className = "alert-box hidden";
  forgotAlertBox.innerHTML = "";
  forgotSubmitBtn.style.display = "";
  setForgotLoading(false);
  forgotModal.classList.remove("hidden");
  forgotEmail.focus();
}

function closeForgotModal() {
  forgotModal.classList.add("hidden");
}

function setForgotLoading(loading) {
  forgotSubmitBtn.disabled = loading;
  forgotBtnText.textContent = loading ? "Mengirim..." : "Kirim Link Reset";
  forgotBtnLoader.classList.toggle("hidden", !loading);
}

function showForgotAlert(type, message) {
  forgotAlertBox.className = `alert-box ${type}`;
  forgotAlertBox.textContent = message;
}

forgotPasswordLink.addEventListener("click", (e) => {
  e.preventDefault();
  openForgotModal();
});

forgotModalCloseX.addEventListener("click", closeForgotModal);
forgotModalCancel.addEventListener("click", closeForgotModal);

forgotModal.addEventListener("click", (e) => {
  if (e.target === forgotModal) closeForgotModal();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !forgotModal.classList.contains("hidden")) closeForgotModal();
});

forgotSubmitBtn.addEventListener("click", async () => {
  const email = forgotEmail.value.trim();

  if (!email) {
    showForgotAlert("danger", "Masukkan email kamu terlebih dahulu.");
    return;
  }

  setForgotLoading(true);
  forgotAlertBox.className = "alert-box hidden";

  try {
    const res = await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const result = await res.json();

    if (result.success) {
      showForgotAlert("success", result.message);
      forgotSubmitBtn.style.display = "none";
    } else if (result.code === "EMAIL_NOT_VERIFIED") {
      forgotAlertBox.className = "alert-box danger";
      forgotAlertBox.innerHTML = `${result.message} <button type="button" id="resendFromForgot" class="tombol-sekunder tombol-penuh">Kirim Ulang Verifikasi</button>`;
      document.getElementById("resendFromForgot").addEventListener("click", async () => {
        try {
          const r = await fetch("/api/auth/resend-verification", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email }),
          });
          const data = await r.json();
          showForgotAlert(data.success ? "success" : "danger", data.message);
        } catch {
          showForgotAlert("danger", "Tidak dapat terhubung ke server.");
        }
      });
    } else {
      showForgotAlert("danger", result.message || "Terjadi kesalahan. Coba lagi.");
    }
  } catch {
    showForgotAlert("danger", "Tidak dapat terhubung ke server.");
  } finally {
    setForgotLoading(false);
  }
});

// ─────────────────────────────────────────────────────────────────────────────

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  hideAlert();
  hideUnverified();

  const email = document.getElementById("email").value.trim();
  const password = passwordInput.value;

  if (!email || !password) {
    showAlert("danger", "Email dan password wajib diisi.");
    return;
  }

  setLoading(true);

  try {
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      if (result.code === "EMAIL_NOT_VERIFIED") {
        showUnverified(email);
      } else {
        showAlert("danger", result.message || "Email atau password salah.");
      }
      return;
    }

    localStorage.setItem("gamigame_token", result.data.token);
    localStorage.setItem("gamigame_user", JSON.stringify(result.data.user));

    const destination = DASHBOARD_BY_ROLE[result.data.user.role];
    if (!destination) {
      showAlert("danger", "Peran akun tidak dikenali. Hubungi admin.");
      return;
    }

    showAlert("success", "Login berhasil! Mengalihkan...");
    setTimeout(() => {
      window.location.href = destination;
    }, 700);
  } catch {
    showAlert("danger", "Tidak dapat terhubung ke server. Pastikan server berjalan.");
  } finally {
    setLoading(false);
  }
});
