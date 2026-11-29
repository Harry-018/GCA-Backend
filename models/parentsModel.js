import db from "../config/db.js";
import { sql } from "kysely";
import { logAdminActivity } from "./activityLogsModel.js";

const toDateOnly = (value) => {
  if (!value) return null;

  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;

    return [
      value.getFullYear(),
      String(value.getMonth() + 1).padStart(2, "0"),
      String(value.getDate()).padStart(2, "0"),
    ].join("-");
  }

  const dateString = String(value).slice(0, 10);

  return /^\d{4}-\d{2}-\d{2}$/.test(dateString) ? dateString : null;
};

const parseDateOnly = (value) => {
  const dateString = toDateOnly(value);

  if (!dateString) return null;

  const [year, month, day] = dateString.split("-").map(Number);
  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date;
};

const countWeekdays = (startValue, endValue) => {
  const start = parseDateOnly(startValue);
  const end = parseDateOnly(endValue);

  if (!start || !end || start > end) return 0;

  let weekdays = 0;

  for (
    const date = new Date(start);
    date <= end;
    date.setDate(date.getDate() + 1)
  ) {
    const day = date.getDay();

    if (day !== 0 && day !== 6) weekdays += 1;
  }

  return weekdays;
};

const buildParentQuery = () => {
  return db
    .selectFrom("students as s")
    .innerJoin("submissions as sub", "s.submission_id", "sub.submission_id")
    .innerJoin(
      "app_approval as aa",
      "sub.app_approval_id",
      "aa.app_approval_id",
    )
    .innerJoin("applications as a", "aa.application_id", "a.application_id")
    .innerJoin(
      "applicant_parent as ap",
      "a.application_id",
      "ap.application_id",
    )
    .innerJoin("parent_info as p", "ap.parent_info_id", "p.parent_info_id")
    .where("s.stu_status", "=", "active")
    .where("ap.will_receive_account", "=", true);
};

export const getParents = async ({ search = "", page = 1, limit = 10 }) => {
  const offset = (page - 1) * limit;

  /*
   * Main parent query
   */
  let query = buildParentQuery()
    .select([
      "p.parent_info_id",
      "p.last_name",
      "p.first_name",
      "p.email",
      "p.contact_number",
    ])
    .select(sql`COUNT(DISTINCT ${sql.ref("s.stu_id")})`.as("children"))
    .groupBy([
      "p.parent_info_id",
      "p.last_name",
      "p.first_name",
      "p.email",
      "p.contact_number",
    ]);

  /*
   * Search
   */
  if (search.trim()) {
    const term = `%${search.trim().toLowerCase()}%`;

    query = query.where((eb) =>
      eb.or([
        sql`LOWER(${sql.ref("p.last_name")}) LIKE ${term}`,
        sql`LOWER(${sql.ref("p.first_name")}) LIKE ${term}`,
        sql`LOWER(${sql.ref("p.email")}) LIKE ${term}`,
      ]),
    );
  }

  /*
   * Count total parents
   */
  let countQuery = buildParentQuery().select(
    sql`COUNT(DISTINCT ${sql.ref("p.parent_info_id")})`.as("total"),
  );

  if (search.trim()) {
    const term = `%${search.trim().toLowerCase()}%`;

    countQuery = countQuery.where((eb) =>
      eb.or([
        sql`LOWER(${sql.ref("p.last_name")}) LIKE ${term}`,
        sql`LOWER(${sql.ref("p.first_name")}) LIKE ${term}`,
        sql`LOWER(${sql.ref("p.email")}) LIKE ${term}`,
      ]),
    );
  }

  const countResult = await countQuery.executeTakeFirst();

  const total = Number(countResult?.total ?? 0);

  /*
   * Get paginated parents
   */
  const parents = await query
    .orderBy("p.last_name", "asc")
    .orderBy("p.first_name", "asc")
    .limit(limit)
    .offset(offset)
    .execute();

  return {
    data: parents,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

export const getParentInfoByUserId = async (user_id) => {
  return await db
    .selectFrom("parent_info as pi")
    .innerJoin("user_accounts as ua", "ua.user_id", "pi.user_id")
    .innerJoin(
      "applicant_parent as ap",
      "ap.parent_info_id",
      "pi.parent_info_id",
    )
    .select([
      "pi.parent_info_id",
      "pi.first_name",
      "pi.middle_name",
      "pi.last_name",
      "pi.contact_number",
      "pi.occupation",
      "pi.email",
      "ua.user_id",
      "ua.role",
      "ua.account_status",
      "ua.email as account_email",
      "ap.relationship_type",
    ])
    .where("ua.user_id", "=", Number(user_id))
    .where("ua.role", "=", "parent")
    .executeTakeFirst();
};

export const editParentInfo = async (user_id, data) => {
  const { contact_number, email } = data;

  const result = await db
    .updateTable("parent_info")
    .set({
      contact_number,
      email,
    })
    .where("user_id", "=", Number(user_id))
    .executeTakeFirst();

  const parent = await db
    .selectFrom("parent_info")
    .select("email")
    .where("user_id", "=", Number(user_id))
    .executeTakeFirst();

  await logAdminActivity({
    user_id,
    user_action: "Updated",
    user_module: "Parents",
    description: `Updated parent information for ${parent?.email ?? email}.`,
  });

  return result;
};

// from here on out. not tested yet

export const getParentDashboardStudents = async (user_id) => {
  // Step 1: Get the parent's students and their current enrollment
  const students = await db
    .selectFrom("parent_info as pi")
    .innerJoin(
      "applicant_parent as ap",
      "ap.parent_info_id",
      "pi.parent_info_id",
    )
    .innerJoin("applications as a", "a.application_id", "ap.application_id")
    .innerJoin(
      "applicant_info as ai",
      "ai.applicant_info_id",
      "a.applicant_info_id",
    )
    .innerJoin("app_approval as aa", "aa.application_id", "a.application_id")
    .innerJoin(
      "submissions as sub",
      "sub.app_approval_id",
      "aa.app_approval_id",
    )
    .innerJoin("students as stu", "stu.submission_id", "sub.submission_id")
    .innerJoin("enrollment as e", "e.stu_id", "stu.stu_id")
    .innerJoin(
      "schoolyears_gradelevels as sygl",
      "sygl.sy_grade_level_id",
      "e.sy_grade_level_id",
    )
    .innerJoin("school_years as sy", "sy.school_year_id", "sygl.school_year_id")
    .innerJoin("grade_levels as gl", "gl.grade_level_id", "sygl.grade_level_id")
    .leftJoin("sections as sec", "sec.section_id", "e.section_id")
    .leftJoin(
      "section_name_versions as snv",
      "snv.section_name_version_id",
      "sec.section_name_version_id",
    )
    .leftJoin(
      "teachers as adviser",
      "adviser.teacher_id",
      "sec.adviser_teacher_id",
    )
    .leftJoin(
      "teacher_info as adviser_info",
      "adviser_info.teacher_info_id",
      "adviser.teacher_info_id",
    )
    .select([
      "stu.stu_id",
      "stu.stu_num",
      "stu.lrn",
      "stu.stu_status",

      "ai.first_name",
      "ai.middle_name",
      "ai.last_name",

      "e.enrollment_id",
      "e.enr_status",
      "e.date_enrolled",

      "sy.school_year_id",
      sql`CONCAT(YEAR(sy.start_date), ' - ', YEAR(sy.end_date))`.as(
        "school_year",
      ),
      "sy.start_date",
      "sy.end_date",

      "sy.sy_status",

      "gl.grade_level_id",
      "gl.grade_level_name",

      "sec.section_id",
      "snv.section_name",

      "adviser_info.first_name as adviser_first_name",
      "adviser_info.middle_name as adviser_middle_name",
      "adviser_info.last_name as adviser_last_name",
    ])
    .where("pi.user_id", "=", user_id)
    .where("stu.stu_status", "=", "active")
    .where("e.enr_status", "=", "enrolled")
    .where("sy.sy_status", "=", "active")
    .orderBy("ai.last_name")
    .orderBy("ai.first_name")
    .execute();

  if (students.length === 0) return [];

  // Count every recorded absence for the parent's students in the active
  // school year. This uses the same exact "absent" status as the teacher
  // attendance report; dates with no record are not counted.
  const studentIds = [
    ...new Set(
      students
        .map((student) => Number(student.stu_id))
        .filter((studentId) => Number.isInteger(studentId) && studentId > 0),
    ),
  ];

  const schoolYearIds = [
    ...new Set(
      students
        .map((student) => Number(student.school_year_id))
        .filter((schoolYearId) => Number.isInteger(schoolYearId) && schoolYearId > 0),
    ),
  ];

  const startDate = toDateOnly(students[0].start_date);
  const endDate = toDateOnly(students[0].end_date);
  const today = toDateOnly(new Date());
  const absenceEndDate = endDate && today && today < endDate ? today : endDate;

  const absenceCounts = new Map();

  if (studentIds.length > 0 && schoolYearIds.length > 0) {
    let absenceQuery = db
      .selectFrom("attendance as att")
      .innerJoin("enrollment as e", "e.enrollment_id", "att.enrollment_id")
      .innerJoin(
        "schoolyears_gradelevels as sygl",
        "sygl.sy_grade_level_id",
        "e.sy_grade_level_id",
      )
      .innerJoin("school_years as sy", "sy.school_year_id", "sygl.school_year_id")
      .select(({ fn }) => [
        "e.stu_id",
        fn.count("att.enrollment_id").as("absences"),
      ])
      .where("e.stu_id", "in", studentIds)
      .where("sy.school_year_id", "in", schoolYearIds)
      .where("att.attendance_status", "=", "absent")
      .where("sy.sy_status", "=", "active")
      .groupBy("e.stu_id");

    if (startDate && absenceEndDate && startDate <= absenceEndDate) {
      absenceQuery = absenceQuery
        .where("att.attendance_date", ">=", startDate)
        .where("att.attendance_date", "<=", absenceEndDate);
    }

    const absenceRows = await absenceQuery.execute();

    absenceRows.forEach((row) => {
      absenceCounts.set(Number(row.stu_id), Number(row.absences));
    });
  }

  // Step 2: Get the section IDs that have schedules
  const sectionIds = [
    ...new Set(
      students
        .map((student) => student.section_id)
        .filter((sectionId) => sectionId !== null),
    ),
  ];

  let schedules = [];

  // Step 3: Retrieve schedules for those sections
  if (sectionIds.length > 0) {
    schedules = await db
      .selectFrom("schedules as sc")
      .innerJoin("schedule_time as st", "st.sched_time_id", "sc.sched_time_id")
      .innerJoin("rooms as r", "r.room_id", "sc.room_id")
      .innerJoin("subjects as su", "su.subject_id", "sc.subject_id")
      .innerJoin("week_days as wd", "wd.day_id", "sc.day_id")
      .innerJoin("teachers as t", "t.teacher_id", "sc.teacher_id")
      .innerJoin(
        "teacher_info as ti",
        "ti.teacher_info_id",
        "t.teacher_info_id",
      )
      .select([
        "sc.schedule_id",
        "sc.section_id",
        "su.subject_name",
        "wd.day_name",
        sql`CONCAT(st.sched_start_time, ' - ', st.sched_end_time)`.as(
          "class_time",
        ),
        "r.room_name",
        "ti.first_name as teacher_first_name",
        "ti.middle_name as teacher_middle_name",
        "ti.last_name as teacher_last_name",
      ])
      .where("sc.section_id", "in", sectionIds)
      .orderBy("wd.day_id")
      .orderBy("st.sched_start_time")
      .execute();
  }

  // Step 4: Attach each section's schedules to its student
  return students.map((student) => {
    const studentSchedules = schedules.filter(
      (schedule) => schedule.section_id === student.section_id,
    );

    const fullName = [
      student.last_name,
      [student.first_name, student.middle_name].filter(Boolean).join(" "),
    ]
      .filter(Boolean)
      .join(", ");

    const adviser = [
      student.adviser_first_name,
      student.adviser_middle_name,
      student.adviser_last_name,
    ]
      .filter(Boolean)
      .join(" ");

    const totalDays = countWeekdays(student.start_date, student.end_date);

    return {
      studentId: student.stu_num,
      stuId: student.stu_id,
      firstName: student.first_name,
      middleName: student.middle_name,
      lastName: student.last_name,
      fullName,
      lrn: student.lrn,

      enrollment: {
        enrollmentId: student.enrollment_id,
        status: student.enr_status,
        dateEnrolled: student.date_enrolled,
        sectionId: student.section_id,
        section: student.section_name,
      },

      schoolYear: {
        schoolYearId: student.school_year_id,
        schoolYear: student.school_year,
        status: student.sy_status,
        startDate: toDateOnly(student.start_date),
        endDate: toDateOnly(student.end_date),
        totalDays,
      },

      attendance: {
        totalDays,
        absences: absenceCounts.get(Number(student.stu_id)) ?? 0,
      },

      gradeLevelId: student.grade_level_id,
      gradeLevel: student.grade_level_name,
      adviser: adviser || null,

      // Keep the full schedule information for the frontend
      schedules: studentSchedules.map((schedule) => ({
        scheduleId: schedule.schedule_id,
        subject: schedule.subject_name,
        day: schedule.day_name,
        class_time: schedule.class_time,
        room: schedule.room_name,
        teacher: [
          schedule.teacher_first_name,
          schedule.teacher_middle_name,
          schedule.teacher_last_name,
        ]
          .filter(Boolean)
          .join(" "),
      })),
    };
  });
};

export const getAnnouncements = async (user_id) => {
  const announcements = await db
    .selectFrom("announcements as a")
    .innerJoin(
      "schoolyears_gradelevels as sygl",
      "sygl.sy_grade_level_id",
      "a.sy_grade_level_id",
    )
    .innerJoin("school_years as sy", "sy.school_year_id", "sygl.school_year_id")
    .innerJoin(
      "enrollment as e",
      "e.sy_grade_level_id",
      "sygl.sy_grade_level_id",
    )
    .innerJoin("students as stu", "stu.stu_id", "e.stu_id")
    .innerJoin("submissions as sub", "sub.submission_id", "stu.submission_id")
    .innerJoin(
      "app_approval as aa",
      "aa.app_approval_id",
      "sub.app_approval_id",
    )
    .innerJoin("applications as app", "app.application_id", "aa.application_id")
    .innerJoin(
      "applicant_parent as ap",
      "ap.application_id",
      "app.application_id",
    )
    .innerJoin("parent_info as pi", "pi.parent_info_id", "ap.parent_info_id")
    .select([
      "a.announcement_id",
      "a.title",
      "a.posted_at",
      "a.body",
      "a.event_date",
      "a.start_time",
      "a.end_time",
      "a.venue",
      "a.sy_grade_level_id",
    ])
    .distinct()
    .where("pi.user_id", "=", user_id)
    .where("stu.stu_status", "=", "active")
    .where("e.enr_status", "=", "enrolled")
    .where("sy.sy_status", "=", "active")
    .where("sygl.sy_gradelevel_status", "=", "active")
    .orderBy("a.posted_at", "desc")
    .execute();

  return announcements.map((announcement) => ({
    announcement_id: announcement.announcement_id,
    title: announcement.title,
    posted: announcement.posted_at,
    message: announcement.body,
    date: announcement.event_date,
    time:
      announcement.start_time && announcement.end_time
        ? `${announcement.start_time} - ${announcement.end_time}`
        : announcement.start_time || announcement.end_time || null,
    venue: announcement.venue,
  }));
};

export const getStudentSubjects = async (user_id, stu_id) => {
  // Step 1: Verify parent ownership and retrieve active enrollment.
  const enrollment = await db
    .selectFrom("parent_info as pi")
    .innerJoin(
      "applicant_parent as ap",
      "ap.parent_info_id",
      "pi.parent_info_id",
    )
    .innerJoin("applications as a", "a.application_id", "ap.application_id")
    .innerJoin("app_approval as aa", "aa.application_id", "a.application_id")
    .innerJoin(
      "submissions as sub",
      "sub.app_approval_id",
      "aa.app_approval_id",
    )
    .innerJoin("students as stu", "stu.submission_id", "sub.submission_id")
    .innerJoin("enrollment as e", "e.stu_id", "stu.stu_id")
    .innerJoin(
      "schoolyears_gradelevels as sygl",
      "sygl.sy_grade_level_id",
      "e.sy_grade_level_id",
    )
    .innerJoin("school_years as sy", "sy.school_year_id", "sygl.school_year_id")
    .select(["e.enrollment_id", "e.sy_grade_level_id"])
    .where("pi.user_id", "=", user_id)
    .where("stu.stu_id", "=", stu_id)
    .where("stu.stu_status", "=", "active")
    .where("e.enr_status", "=", "enrolled")
    .where("sy.sy_status", "=", "active")
    .where("sygl.sy_gradelevel_status", "=", "active")
    .executeTakeFirst();

  if (!enrollment) return null;

  // Step 2: Retrieve active subjects assigned to the student's grade level.
  return await db
    .selectFrom("schoolyears_gradelevels_subjects as sygls")
    .innerJoin(
      "subject_versions as sv",
      "sv.subject_version_id",
      "sygls.subject_version_id",
    )
    .select([
      "sygls.sy_gradelevel_subject_id",
      "sygls.subject_id",
      "sv.subject_name",
    ])
    .where("sygls.sy_grade_level_id", "=", enrollment.sy_grade_level_id)
    .where("sygls.sy_gradelevel_subject_status", "=", "active")
    .orderBy("sv.subject_name")
    .execute();
};

export const getStudentSubjectGrades = async (
  user_id,
  stu_id,
  subject_id,
  quarter_id,
) => {
  // Step 1: Verify parent ownership and retrieve active enrollment.
  const enrollment = await db
    .selectFrom("parent_info as pi")
    .innerJoin(
      "applicant_parent as ap",
      "ap.parent_info_id",
      "pi.parent_info_id",
    )
    .innerJoin("applications as a", "a.application_id", "ap.application_id")
    .innerJoin("app_approval as aa", "aa.application_id", "a.application_id")
    .innerJoin(
      "submissions as sub",
      "sub.app_approval_id",
      "aa.app_approval_id",
    )
    .innerJoin("students as stu", "stu.submission_id", "sub.submission_id")
    .innerJoin("enrollment as e", "e.stu_id", "stu.stu_id")
    .innerJoin(
      "schoolyears_gradelevels as sygl",
      "sygl.sy_grade_level_id",
      "e.sy_grade_level_id",
    )
    .innerJoin("school_years as sy", "sy.school_year_id", "sygl.school_year_id")
    .select(["e.enrollment_id", "e.sy_grade_level_id"])
    .where("pi.user_id", "=", user_id)
    .where("stu.stu_id", "=", stu_id)
    .where("stu.stu_status", "=", "active")
    .where("e.enr_status", "=", "enrolled")
    .where("sy.sy_status", "=", "active")
    .where("sygl.sy_gradelevel_status", "=", "active")
    .executeTakeFirst();

  if (!enrollment) return null;

  // Step 2: Retrieve the selected quarter.
  const quarter = await db
    .selectFrom("quarter")
    .select(["quarter_id", "quarter_name"])
    .where("quarter_id", "=", quarter_id)
    .executeTakeFirst();

  if (!quarter) return null;

  // Step 3: Retrieve the selected subject's skills and grades.
  const grades = await db
    .selectFrom("schoolyears_gradelevels_subjects as sygls")
    .innerJoin(
      "subject_versions as sv",
      "sv.subject_version_id",
      "sygls.subject_version_id",
    )
    .innerJoin(
      "schoolyears_gradelevels_subjects_skills as syglss",
      "syglss.sy_gradelevel_subject_id",
      "sygls.sy_gradelevel_subject_id",
    )
    .innerJoin("skill as sk", (join) =>
      join
        .onRef("sk.skill_id", "=", "syglss.skill_id")
        .onRef("sk.subject_id", "=", "sygls.subject_id"),
    )
    .leftJoin("student_grades as sg", (join) =>
      join
        .on("sg.enrollment_id", "=", enrollment.enrollment_id)
        .onRef("sg.skill_id", "=", "sk.skill_id")
        .on("sg.quarter_id", "=", quarter_id),
    )
    .select([
      "sygls.subject_id",
      "sv.subject_name",

      "sk.skill_id",
      "sk.skill_name",
      "sk.description",

      "sg.student_grade_id",
      "sg.grade",
      "sg.date_recorded",
    ])
    .where("sygls.sy_grade_level_id", "=", enrollment.sy_grade_level_id)
    .where("sygls.subject_id", "=", subject_id)
    .where("sygls.sy_gradelevel_subject_status", "=", "active")
    .where("syglss.skill_status", "=", "active")
    .where("sk.skill_status", "=", "active")
    .orderBy("sk.skill_name")
    .execute();

  if (grades.length === 0) return null;

  // Step 4: Retrieve the overall quarterly remark.
  const remark = await db
    .selectFrom("quarterly_remarks as qr")
    .select(["qr.remark_id", "qr.comment", "qr.date_recorded"])
    .where("qr.enrollment_id", "=", enrollment.enrollment_id)
    .where("qr.quarter_id", "=", quarter_id)
    .executeTakeFirst();

  // Step 5: Return the complete result.
  return {
    student_id: stu_id,
    enrollment_id: enrollment.enrollment_id,

    subject: {
      subject_id: grades[0].subject_id,
      subject_name: grades[0].subject_name,
    },

    quarter: {
      quarter_id: quarter.quarter_id,
      quarter_name: quarter.quarter_name,
    },

    skills: grades.map((item) => ({
      skill_id: item.skill_id,
      skill_name: item.skill_name,
      description: item.description,
      grade: item.grade,
      date_recorded: item.date_recorded,
    })),

    remarks: remark
      ? {
          remark_id: remark.remark_id,
          comment: remark.comment,
          date_recorded: remark.date_recorded,
        }
      : null,
  };
};

export const getStudentTeacherRemarks = async (user_id, stu_id, quarter_id) => {
  // Step 1: Verify parent ownership and retrieve active enrollment.
  const enrollment = await db
    .selectFrom("parent_info as pi")
    .innerJoin(
      "applicant_parent as ap",
      "ap.parent_info_id",
      "pi.parent_info_id",
    )
    .innerJoin("applications as a", "a.application_id", "ap.application_id")
    .innerJoin("app_approval as aa", "aa.application_id", "a.application_id")
    .innerJoin(
      "submissions as sub",
      "sub.app_approval_id",
      "aa.app_approval_id",
    )
    .innerJoin("students as stu", "stu.submission_id", "sub.submission_id")
    .innerJoin("enrollment as e", "e.stu_id", "stu.stu_id")
    .innerJoin(
      "schoolyears_gradelevels as sygl",
      "sygl.sy_grade_level_id",
      "e.sy_grade_level_id",
    )
    .innerJoin("school_years as sy", "sy.school_year_id", "sygl.school_year_id")
    .select(["e.enrollment_id", "stu.stu_id"])
    .where("pi.user_id", "=", user_id)
    .where("stu.stu_id", "=", stu_id)
    .where("stu.stu_status", "=", "active")
    .where("e.enr_status", "=", "enrolled")
    .where("sy.sy_status", "=", "active")
    .where("sygl.sy_gradelevel_status", "=", "active")
    .executeTakeFirst();

  if (!enrollment) return null;

  // Step 2: Retrieve the selected quarter.
  const quarter = await db
    .selectFrom("quarter")
    .select(["quarter_id", "quarter_name"])
    .where("quarter_id", "=", quarter_id)
    .executeTakeFirst();

  if (!quarter) return null;

  // Step 3: Retrieve the teacher's overall remark.
  const remark = await db
    .selectFrom("quarterly_remarks as qr")
    .innerJoin("teachers as t", "t.teacher_id", "qr.recorded_by")
    .innerJoin("teacher_info as ti", "ti.teacher_info_id", "t.teacher_info_id")
    .select([
      "qr.remark_id",
      "qr.comment",
      "qr.date_recorded",

      "ti.first_name as teacher_first_name",
      "ti.middle_name as teacher_middle_name",
      "ti.last_name as teacher_last_name",
    ])
    .where("qr.enrollment_id", "=", enrollment.enrollment_id)
    .where("qr.quarter_id", "=", quarter_id)
    .executeTakeFirst();

  // Step 4: Return the result.
  return {
    student_id: stu_id,
    enrollment_id: enrollment.enrollment_id,

    quarter: {
      quarter_id: quarter.quarter_id,
      quarter_name: quarter.quarter_name,
    },

    remarks: remark
      ? {
          remark_id: remark.remark_id,
          comment: remark.comment,
          date_recorded: remark.date_recorded,
          teacher: [
            remark.teacher_first_name,
            remark.teacher_middle_name,
            remark.teacher_last_name,
          ]
            .filter(Boolean)
            .join(" "),
        }
      : null,
  };
};
