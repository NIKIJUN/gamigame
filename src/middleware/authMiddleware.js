const User = require("../models/User");
const { errorResponse } = require("../utils/response");
const { verifyToken } = require("../utils/jwt");

const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return errorResponse(res, 401, "Token tidak ditemukan", []);
    }

    const token = authHeader.split(" ")[1];

    const decoded = verifyToken(token);

    const user = await User.findById(decoded.id);

    if (!user) {
      return errorResponse(res, 401, "User tidak ditemukan", []);
    }

    if (!user.is_active) {
      return errorResponse(res, 403, "Akun tidak aktif", []);
    }

    req.user = {
      id: user._id,
      role: user.role,
      username: user.username,
      email: user.email,
      // Kelas hanya dimiliki siswa; peran lain tidak membawa field ini.
      ...(user.role === "student" && { class: user.class }),
    };

    next();
  } catch (error) {
    return errorResponse(res, 401, "Token tidak valid", []);
  }
};

// Untuk rute publik yang isinya berbeda menurut peran (mis. kunci jawaban kuis).
// Tanpa header Authorization: lanjut sebagai tamu (req.user tidak ada).
// Dengan header: token wajib sah, sama seperti authenticate.
const optionalAuthenticate = (req, res, next) => {
  if (!req.headers.authorization) return next();
  return authenticate(req, res, next);
};

const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return errorResponse(res, 403, "Akses ditolak untuk role ini", []);
  }

  next();
};

// Untuk rute baca data milik satu siswa (/:studentId). Pasang setelah authenticate.
// - ID bukan ObjectId 24 karakter hex -> 400
// - siswa hanya boleh membaca datanya sendiri -> 403 kalau bukan
// - guru dan kepala sekolah boleh membaca siswa mana pun
const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

const isValidObjectId = (value) => OBJECT_ID_PATTERN.test(String(value));

// Satu-satunya aturan akses data siswa. Dipakai requireStudentAccess dan
// controller yang mencari pemilik data dulu (mis. lewat ID hasil kuis).
const canAccessStudent = (user, studentId) =>
  user.role !== "student" || String(user.id) === String(studentId);

const requireStudentAccess = (req, res, next) => {
  const { studentId } = req.params;

  if (!isValidObjectId(studentId)) {
    return errorResponse(res, 400, "ID siswa tidak valid", []);
  }

  if (!canAccessStudent(req.user, studentId)) {
    return errorResponse(res, 403, "Akses tidak diizinkan", []);
  }

  next();
};

module.exports = {
  authenticate,
  optionalAuthenticate,
  requireRole,
  requireStudentAccess,
  canAccessStudent,
  isValidObjectId,
};