const QuizResult = require("../models/QuizResult");
const Material = require("../models/Material");
const User = require("../models/User");
const { successResponse, errorResponse } = require("../utils/response");
const { canAccessStudent, isValidObjectId } = require("../middleware/authMiddleware");
const { quizForViewer } = require("../utils/answerKey");
const {
  getDecisionTreeStructure,
  getSkillThresholds,
  getScoreThresholds,
} = require("../services/decisionTreeService");

// GET /api/recommendations/tree
// Returns the full decision tree structure for teacher visualization
const getTreeStructure = (req, res) => {
  const tree = getDecisionTreeStructure();
  const skillThresholds = getSkillThresholds();
  const scoreThresholds = getScoreThresholds();

  return successResponse(res, 200, "Struktur decision tree berhasil diambil", {
    tree,
    thresholds: { score: scoreThresholds, skill: skillThresholds },
  });
};

// GET /api/recommendations/materials/:resultId
// Fetches actual Material documents matching the recommendation from a QuizResult
const getRecommendedMaterials = async (req, res) => {
  try {
    const { resultId } = req.params;

    if (!isValidObjectId(resultId)) {
      return errorResponse(res, 400, "ID hasil kuis tidak valid", []);
    }

    const result = await QuizResult.findById(resultId)
      .populate("quiz")
      .populate("material");

    if (!result) {
      return errorResponse(res, 404, "Hasil kuis tidak ditemukan", []);
    }

    // Siswa hanya boleh membaca hasil miliknya sendiri
    if (!canAccessStudent(req.user, result.student)) {
      return errorResponse(res, 403, "Akses tidak diizinkan", []);
    }

    const { recommended_material_type, category } = result.recommendation;

    const filter = {
      material_type: recommended_material_type,
      is_active: true,
    };

    // Narrow by skill category when available; otherwise fetch all of that type
    if (category) filter.category = category;

    const materials = await Material.find(filter)
      .sort({ level: 1, createdAt: -1 })
      .limit(5);

    // Fallback: if no materials found for specific category, broaden the search
    let fallbackMaterials = [];
    if (materials.length === 0 && category) {
      fallbackMaterials = await Material.find({
        material_type: recommended_material_type,
        is_active: true,
      })
        .sort({ level: 1, createdAt: -1 })
        .limit(5);
    }

    return successResponse(res, 200, "Materi rekomendasi berhasil diambil", {
      recommendation: result.recommendation,
      materials: materials.length > 0 ? materials : fallbackMaterials,
      is_fallback: materials.length === 0 && fallbackMaterials.length > 0,
    });
  } catch (error) {
    return errorResponse(res, 500, "Terjadi kesalahan server", [error.message]);
  }
};

// GET /api/recommendations/student/:studentId/learning-path
// Returns the student's current learning status: history + recommendation + next materials
const getStudentLearningPath = async (req, res) => {
  try {
    const { studentId } = req.params;

    // Get last 5 results (non-remedial first, then remedial)
    const recentResults = await QuizResult.find({ student: studentId })
      .populate("quiz", "title")
      .populate("material", "title category")
      .sort({ createdAt: -1 })
      .limit(10);

    if (recentResults.length === 0) {
      return successResponse(res, 200, "Belum ada data hasil kuis", {
        has_data: false,
        learning_path: null,
      });
    }

    const latestResult = recentResults[0];
    const { recommended_material_type, category, type: recType, weak_skills } = latestResult.recommendation;

    // Fetch recommended materials for the latest result
    const materialFilter = { material_type: recommended_material_type, is_active: true };
    if (category) materialFilter.category = category;

    const nextMaterials = await Material.find(materialFilter)
      .sort({ level: 1, createdAt: -1 })
      .limit(3);

    // Build skill progress snapshot from latest result
    const skillSnapshot = {
      grammar: latestResult.grammar_score,
      vocabulary: latestResult.vocabulary_score,
      reading: latestResult.reading_score,
      listening: latestResult.listening_score,
      writing: latestResult.writing_score,
      speaking: latestResult.speaking_score,
    };

    // Determine strongest and weakest skill (skills not tested in the quiz are null and skipped)
    const skillEntries = Object.entries(skillSnapshot).filter(([, value]) => value != null);
    const strongestSkill = skillEntries.length ? skillEntries.reduce((a, b) => (a[1] >= b[1] ? a : b)) : null;
    const weakestSkill = skillEntries.length ? skillEntries.reduce((a, b) => (a[1] <= b[1] ? a : b)) : null;

    // Remedial chain info for the latest result (if applicable)
    let remedialChain = null;
    if (latestResult.is_remedial && latestResult.parent_result) {
      const chainCount = await QuizResult.countDocuments({
        parent_result: latestResult.parent_result,
        is_remedial: true,
      });
      remedialChain = {
        parent_result_id: latestResult.parent_result,
        total_attempts: chainCount,
        current_attempt: latestResult.remedial_attempt,
      };
    }

    return successResponse(res, 200, "Learning path siswa berhasil diambil", {
      has_data: true,
      learning_path: {
        latest_result: {
          id: latestResult._id,
          score: latestResult.score,
          material: latestResult.material,
          // populate hanya "title", tapi tetap disaring agar tidak bergantung pada select itu
          quiz: quizForViewer(latestResult.quiz, req.user),
          is_remedial: latestResult.is_remedial,
          completed_at: latestResult.createdAt,
        },
        skill_snapshot: skillSnapshot,
        strongest_skill: strongestSkill ? { skill: strongestSkill[0], score: strongestSkill[1] } : null,
        weakest_skill: weakestSkill ? { skill: weakestSkill[0], score: weakestSkill[1] } : null,
        weak_skills,
        recommendation: latestResult.recommendation,
        next_materials: nextMaterials,
        remedial_chain: remedialChain,
        recent_history: recentResults.slice(0, 5).map((r) => ({
          id: r._id,
          score: r.score,
          recommendation_type: r.recommendation.type,
          is_remedial: r.is_remedial,
          material_title: r.material?.title,
          completed_at: r.createdAt,
        })),
      },
    });
  } catch (error) {
    return errorResponse(res, 500, "Terjadi kesalahan server", [error.message]);
  }
};

// GET /api/recommendations/class-analysis
// Aggregates recommendation distribution across all students (teacher view)
// Optional filters: ?material_id=...&class=...
const getClassAnalysis = async (req, res) => {
  try {
    const { material_id, class: studentClass } = req.query;

    const matchStage = { is_remedial: false };
    if (material_id) matchStage.material = require("mongoose").Types.ObjectId.createFromHexString(material_id);

    if (studentClass) {
      const students = await User.find({ role: "student", class: studentClass }).select("_id");
      matchStage.student = { $in: students.map((s) => s._id) };
    }

    const [recommendationDist, skillAverages, remedialRate] = await Promise.all([
      // Distribution of recommendation types
      QuizResult.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: {
              $switch: {
                branches: [
                  { case: { $eq: ["$recommendation.type", "remedial"] }, then: "remedial" },
                  { case: { $eq: ["$recommendation.is_high_achiever", true] }, then: "high_achiever" },
                ],
                default: "practice",
              },
            },
            count: { $sum: 1 },
            avg_score: { $avg: "$score" },
          },
        },
        { $sort: { count: -1 } },
      ]),

      // Average scores per skill across all students
      QuizResult.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: null,
            avg_grammar: { $avg: "$grammar_score" },
            avg_vocabulary: { $avg: "$vocabulary_score" },
            avg_reading: { $avg: "$reading_score" },
            avg_listening: { $avg: "$listening_score" },
            avg_writing: { $avg: "$writing_score" },
            avg_speaking: { $avg: "$speaking_score" },
            avg_overall: { $avg: "$score" },
            total_submissions: { $sum: 1 },
            student_ids: { $addToSet: "$student" },
          },
        },
        // Count distinct students, not QuizResult documents
        { $addFields: { total_students: { $size: "$student_ids" } } },
        { $project: { student_ids: 0 } },
      ]),

      // Remedial rate: how many students needed remedial vs total
      QuizResult.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            remedial_count: {
              $sum: { $cond: [{ $eq: ["$recommendation.type", "remedial"] }, 1, 0] },
            },
          },
        },
      ]),
    ]);

    // Identify which skills most commonly appear as weak
    const weakSkillFrequency = await QuizResult.aggregate([
      { $match: matchStage },
      { $unwind: { path: "$recommendation.weak_skills", preserveNullAndEmptyArrays: false } },
      {
        $group: {
          _id: "$recommendation.weak_skills",
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
    ]);

    const skillAvg = skillAverages[0] || {};
    // $avg ignores null; a skill never tested in any result stays null instead of 0
    const roundOrNull = (value) => (value != null ? Math.round(value) : null);
    const remedialStats = remedialRate[0] || { total: 0, remedial_count: 0 };

    return successResponse(res, 200, "Analisis kelas berhasil diambil", {
      recommendation_distribution: recommendationDist,
      skill_class_averages: {
        grammar: roundOrNull(skillAvg.avg_grammar),
        vocabulary: roundOrNull(skillAvg.avg_vocabulary),
        reading: roundOrNull(skillAvg.avg_reading),
        listening: roundOrNull(skillAvg.avg_listening),
        writing: roundOrNull(skillAvg.avg_writing),
        speaking: roundOrNull(skillAvg.avg_speaking),
        overall: Math.round(skillAvg.avg_overall ?? 0),
        total_submissions: skillAvg.total_submissions ?? 0,
        total_students: skillAvg.total_students ?? 0,
      },
      weak_skill_frequency: weakSkillFrequency,
      remedial_rate: {
        total: remedialStats.total,
        remedial_count: remedialStats.remedial_count,
        remedial_percentage:
          remedialStats.total > 0
            ? Math.round((remedialStats.remedial_count / remedialStats.total) * 100)
            : 0,
      },
    });
  } catch (error) {
    return errorResponse(res, 500, "Terjadi kesalahan server", [error.message]);
  }
};

// GET /api/recommendations/student/:studentId/weakness
// Deep skill weakness analysis for a single student across all their results
const analyzeStudentWeakness = async (req, res) => {
  try {
    const { studentId } = req.params;

    const results = await QuizResult.find({ student: studentId }).sort({ createdAt: 1 });

    if (results.length === 0) {
      return errorResponse(res, 404, "Belum ada data hasil kuis untuk siswa ini", []);
    }

    const skills = ["grammar", "vocabulary", "reading", "listening", "writing", "speaking"];

    // Compute per-skill trend (first result vs latest result)
    const latestResult = results[results.length - 1];

    // Results where a skill was not tested store null for it; those results are skipped per skill
    const testedResults = (skill) => results.filter((r) => r[`${skill}_score`] != null);

    const skillTrend = skills.map((skill) => {
      const key = `${skill}_score`;
      const tested = testedResults(skill);
      if (tested.length === 0) {
        return { skill, initial_score: null, current_score: null, delta: null, trend: null };
      }
      const initial = tested[0][key];
      const current = tested[tested.length - 1][key];
      const delta = current - initial;
      return {
        skill,
        initial_score: initial,
        current_score: current,
        delta,
        trend: delta > 5 ? "improving" : delta < -5 ? "declining" : "stable",
      };
    });

    // Average per skill across all results
    const skillAverages = skills.reduce((acc, skill) => {
      const key = `${skill}_score`;
      const tested = testedResults(skill);
      acc[skill] = tested.length
        ? Math.round(tested.reduce((sum, r) => sum + r[key], 0) / tested.length)
        : null;
      return acc;
    }, {});

    // Score progression (overall)
    const scoreProgression = results.map((r) => ({
      date: r.createdAt,
      score: r.score,
      is_remedial: r.is_remedial,
      recommendation_type: r.recommendation.type,
    }));

    // Persistent weak skills (weak in more than half of the results that tested the skill)
    const weakSkillCounts = skills.reduce((acc, skill) => {
      const tested = testedResults(skill);
      acc[skill] = {
        count: tested.filter((r) => r[`${skill}_score`] < getSkillThresholds().practice).length,
        out_of: tested.length,
      };
      return acc;
    }, {});

    const persistentWeakSkills = Object.entries(weakSkillCounts)
      .filter(([, { count, out_of }]) => out_of > 0 && count > out_of / 2)
      .map(([skill, { count, out_of }]) => ({ skill, occurrences: count, out_of }))
      .sort((a, b) => b.occurrences - a.occurrences);

    return successResponse(res, 200, "Analisis kelemahan siswa berhasil diambil", {
      student_id: studentId,
      total_quizzes: results.length,
      overall_average: Math.round(results.reduce((s, r) => s + r.score, 0) / results.length),
      skill_averages: skillAverages,
      skill_trend: skillTrend,
      persistent_weak_skills: persistentWeakSkills,
      score_progression: scoreProgression,
      latest_recommendation: latestResult.recommendation,
    });
  } catch (error) {
    return errorResponse(res, 500, "Terjadi kesalahan server", [error.message]);
  }
};

module.exports = {
  getTreeStructure,
  getRecommendedMaterials,
  getStudentLearningPath,
  getClassAnalysis,
  analyzeStudentWeakness,
};
