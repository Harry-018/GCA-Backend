import * as am from "../models/academicModel.js";

export const getSchoolYears = async (req, res) => {
  try {
    const { status = "all", search = "", page = 1, limit = 10 } = req.query;

    const result = await am.getSchoolYears({
      status,
      search,
      page: Number(page),
      limit: Number(limit),
    });

    res.status(200).json(result);
  } catch (error) {
    res.status(500).json({
      message: "Internal server error" });
  }
};

export const getSchoolYearInfo = async (req, res) => {
  try {
    const schoolYearInfo = await am.getSchoolYearInfo(
      req.params.school_year_id,
    );
    res.status(200).json({ data: schoolYearInfo });
  } catch (error) {
    res.status(500).json({ message: "Internal server error" });
  }
};

export const createSchoolYear = async (req, res) => {
  try {
    const schoolYear = await am.createSchoolYear(req.body, req.user.user_id);

    return res.status(201).json({
      success: true,
      message: "Successfully Created School Year",
      data: schoolYear,
    });
  } catch (error) {
    console.error("Create School Year Error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error" });
  }
};

export const editSchoolYear = async (req, res) => {
  try {
    const schoolYear = await am.editSchoolYear(
      req.params.school_year_id,
      req.body,
      req.user.user_id,
    );

    return res.status(200).json({
      success: true,
      message: "Successfully Edited School Year",
      data: schoolYear,
    });
  } catch (error) {
    console.error("Edit School Year Error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error" });
  }
};

//grade levels
export const getGradeLevels = async (req, res) => {
  try {
    const gradeLevel = await am.getGradeLevels();

    res.status(200).json({ data: gradeLevel });
  } catch (error) {
    res.status(500).json({ message: "Internal server error" });
  }
};

export const getGradeLevelInfo = async (req, res) => {
  try {
    const gradeLevelInfo = await am.getGradeLevel(req.params.grade_level_id);

    res.status(200).json({ data: gradeLevelInfo });
  } catch (error) {
    res.status(500).json({ message: "Internal server error" });
  }
};

export const createGradeLevel = async (req, res) => {
  try {
    const gradeLevel = await am.createGradeLevel(req.body, req.user.user_id);

    res.status(201).json({
      message: "Successfully Created Grade Level",
      data: gradeLevel,
    });
  } catch (error) {
    res.status(500).json({ message: "Internal server error" });
  }
};

export const editGradeLevel = async (req, res) => {
  try {
    const gradelevel = await am.editGradeLevel(
      req.params.grade_level_id,
      req.body,
      req.user.user_id,
    );

    res.status(200).json({
      message: "Successfully Edited Grade Level",
      data: gradelevel,
    });
  } catch (error) {
    res.status(500).json({ message: "Internal server error" });
  }
};

// gl-sy

export const getGradeLevelBySchoolYearGradeLevel = async (req, res) => {
  try {
    const gradeLevel = await am.getGradeLevelBySchoolYearGradeLevel(
      req.params.sy_grade_level_id,
    );

    if (!gradeLevel) {
      return res.status(404).json({
        message: "Grade level assignment not found.",
      });
    }

    res.status(200).json({
      data: gradeLevel,
    });
  } catch (error) {
    res.status(500).json({
      message: "Internal server error" });
  }
};

export const getAvailableGradelevels = async (req, res) => {
  try {
    const { school_year_id } = req.query;

    const availableGradeLevels = await am.getGradelevelsInSchoolyear(
      school_year_id ? Number(school_year_id) : null,
    );

    res.status(200).json({
      data: availableGradeLevels,
    });
  } catch (error) {
    console.error("getAvailableGradelevels error:", error);

    res.status(500).json({
      message: "Internal server error" });
  }
};

export const addGradelevelsToSchoolYears = async (req, res) => {
  try {
    const gl_sy = await am.addGradelevelsToSchoolYears(
      req.body,
      req.user.user_id,
    );

    res.status(201).json({
      message: "Successfully added grade level to school year",
      data: gl_sy,
    });
  } catch (error) {
    res.status(500).json({ message: "Internal server error" });
  }
};

export const removeGradeLevelFromSchoolYear = async (req, res) => {
  try {
    const gradelevel = await am.removeGradeLevelFromSchoolYear(
      req.body,
      req.user.user_id,
    );

    res.status(200).json({
      message: "Successfully removed grade level from school year",
      data: gradelevel,
    });
  } catch (error) {
    console.error("removeGradeLevelFromSchoolYear:", error);

    res.status(500).json({
      message: "Internal server error" });
  }
};

// subjects in grade level ==================================================================================

export const getSubjects = async (req, res) => {
  try {
    const subjects = await am.getSubjects();

    res.status(200).json({
      data: subjects,
    });
  } catch (error) {
    res.status(500).json({
      message: "Internal server error" });
  }
};

export const getSubjectsByGradeLevel = async (req, res) => {
  try {
    const subjects = await am.getSubjectsByGradeLevel(
      req.params.sy_grade_level_id,
    );

    res.status(200).json({
      data: subjects,
    });
  } catch (error) {
    res.status(500).json({
      message: "Internal server error" });
  }
};

export const getSubjectsInGradeLevel = async (req, res) => {
  try {
    const subjects = await am.getSubjectsInGradeLevel(
      req.params.sy_grade_level_id,
    );

    res.status(200).json({ data: subjects });
  } catch (error) {
    res.status(500).json({ message: "Internal server error" });
  }
};

export const addSubjectsToGradeLevel = async (req, res) => {
  try {
    const { sy_grade_level_id, subject_ids } = req.body;

    const result = await am.addSubjectsToGradeLevel(
      {
        sy_grade_level_id: Number(sy_grade_level_id),
        subject_ids,
      },
      req.user.user_id,
    );

    return res.status(200).json({
      success: true,
      message: "Subjects assigned successfully.",
      data: result,
    });
  } catch (error) {
    console.error("Error assigning subjects:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error" });
  }
};

export const removeSubjectFromGradeLevel = async (req, res) => {
  try {
    const subject = await am.removeSubjectFromGradeLevel(
      req.params.sy_gradelevel_subject_id,
      req.user.user_id,
    );

    res.status(200).json({
      message: "Successfully removed subject from grade level",
      data: subject,
    });
  } catch (error) {
    res.status(500).json({ message: "Internal server error" });
  }
};

// skills subject  ==================================================================================

export const getSkillsBySubject = async (req, res) => {
  try {
    const { subject_id } = req.params;

    const skills = await am.getSkillsBySubject(Number(subject_id));

    res.status(200).json({
      success: true,
      data: skills,
    });
  } catch (error) {
    console.error("Error getting skills by subject:", error);

    res.status(500).json({
      success: false,
      message: "Failed to get skills." });
  }
};

// Get skills assigned to a specific grade-level subject
export const getSkillsByGradeLevelSubject = async (req, res) => {
  try {
    const { sy_gradelevel_subject_id } = req.params;

    const skills = await am.getSkillsByGradeLevelSubject(
      Number(sy_gradelevel_subject_id),
    );

    res.status(200).json({
      success: true,
      data: skills,
    });
  } catch (error) {
    console.error("Error getting skills by grade-level subject:", error);

    res.status(500).json({
      success: false,
      message: "Failed to get assigned skills." });
  }
};

export const getAvailableSkillsByGradeLevelSubject = async (req, res) => {
  try {
    const { sy_gradelevel_subject_id } = req.params;

    const skills = await am.getAvailableSkillsByGradeLevelSubject(
      Number(sy_gradelevel_subject_id),
    );

    res.status(200).json({
      success: true,
      data: skills,
    });
  } catch (error) {
    console.error("Error getting available skills:", error);

    res.status(500).json({
      success: false,
      message: "Failed to get available skills." });
  }
};

// Create a new master skill
export const addSkillToSubject = async (req, res) => {
  try {
    const { subject_id } = req.params;

    const skill = await am.addSkillToSubject(
      Number(subject_id),
      req.body,
      req.user.user_id,
    );

    res.status(201).json({
      success: true,
      message: "Skill added successfully.",
      data: skill,
    });
  } catch (error) {
    console.error("Error adding skill:", error);

    res.status(500).json({
      success: false,
      message: "Failed to add skill." });
  }
};

// Assign an existing skill to a grade-level subject
export const assignSkillsToGradeLevelSubject = async (req, res) => {
  try {
    const { sy_gradelevel_subject_id } = req.params;
    const { skill_ids } = req.body;
    const result = await am.assignSkillsToGradeLevelSubject(
      Number(sy_gradelevel_subject_id),
      skill_ids,
      req.user.user_id,
    );
    res.status(201).json({
      success: true,
      message: "Skills assigned successfully.",
      data: result,
    });
  } catch (error) {
    console.error("Error assigning skills:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error" });
  }
};

// Edit a master skill
export const editSkill = async (req, res) => {
  try {
    const { subject_id, skill_id } = req.params;

    const result = await am.editSkill(
      Number(subject_id),
      Number(skill_id),
      req.body,
      req.user.user_id,
    );

    res.status(200).json({
      success: true,
      message: "Skill updated successfully.",
      data: result,
    });
  } catch (error) {
    console.error("Error editing skill:", error);

    res.status(500).json({
      success: false,
      message: "Failed to update skill." });
  }
};

// Archive a skill assignment
export const archiveSkill = async (req, res) => {
  try {
    const { sy_gradelevel_subject_id, skill_id } = req.params;

    const result = await am.archiveSkill(
      Number(sy_gradelevel_subject_id),
      Number(skill_id),
      req.user.user_id,
    );

    res.status(200).json({
      success: true,
      message: "Skill archived successfully.",
      data: result,
    });
  } catch (error) {
    console.error("Error archiving skill:", error);

    res.status(500).json({
      success: false,
      message: "Failed to archive skill." });
  }
};

// Restore a skill assignment
export const restoreSkill = async (req, res) => {
  try {
    const { sy_gradelevel_subject_id, skill_id } = req.params;

    const result = await am.restoreSkill(
      Number(sy_gradelevel_subject_id),
      Number(skill_id),
      req.user.user_id,
    );

    res.status(200).json({
      success: true,
      message: "Skill restored successfully.",
      data: result,
    });
  } catch (error) {
    console.error("Error restoring skill:", error);

    res.status(500).json({
      success: false,
      message: "Failed to restore skill." });
  }
};
