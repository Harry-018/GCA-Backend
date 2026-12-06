import { sql } from "kysely";
import db from "../config/db.js";
import * as ng from "../functions/NumberGenerator.js";
import { getVerification } from "./emailVerificationModel.js";
import { logAdminActivity } from "./activityLogsModel.js";

// Old clients may still submit PSGC codes instead of place names.
const PSGC_ADDRESS_NAMES = {
  "0402100000": "Cavite",
  "0402120000": "Tanza",
  "0402122000": "City of Trece Martires",
};

const resolveAddressName = (value) => PSGC_ADDRESS_NAMES[value] || value;

const formatDateOnly = (date) => {
  if (!date) return null;

  if (typeof date === "string") {
    return date.slice(0, 10);
  }

  return date.toISOString().slice(0, 10);
};

export const applyApplication = async (data) => {
  return await db.transaction().execute(async (trx) => {
    const verification = await getVerification(data.verification_id);

    if (!verification) {
      throw new Error("Email verification not found.");
    }

    if (!verification.verified_at) {
      throw new Error("Email has not been verified.");
    }

    const activeSY = await trx
      .selectFrom("school_years")
      .select("school_year_id")
      .where("sy_status", "=", "active")
      .executeTakeFirst();

    if (!activeSY) {
      throw new Error("There is currently no active school year.");
    }

    const students =
      Array.isArray(data.students) && data.students.length > 0
        ? data.students
        : [data];

    const applications = [];

    for (const student of students) {
      // =========================================
      // 1. CHECK DUPLICATE APPLICANT
      // =========================================
      const checkDuplicate = await trx
        .selectFrom("applicant_info")
        .select(["applicant_info_id"])
        .where("first_name", "=", student.s_first_name)
        .where("last_name", "=", student.s_last_name)
        .where("middle_name", "=", student.s_mid_name)
        .where("bdate", "=", student.s_bdate)
        .executeTakeFirst();

      if (checkDuplicate) {
        throw new Error("Applicant already exists.");
      }

      // =========================================
      // 2. CREATE APPLICANT ADDRESS
      // =========================================
      const address = await trx
        .insertInto("applicant_address")
        .values({
          province: resolveAddressName(student.province),
          city_municipality: resolveAddressName(student.city_municipality),
          barangay: resolveAddressName(student.barangay),
          house_no: student.house_no,
          zipcode: student.zipcode,
        })
        .executeTakeFirst();

      const address_id = Number(address.insertId);

      // =========================================
      // 3. CREATE APPLICANT INFORMATION
      // =========================================
      const info = await trx
        .insertInto("applicant_info")
        .values({
          first_name: student.s_first_name,
          last_name: student.s_last_name,
          middle_name: student.s_mid_name,
          gender: student.s_gender,
          bdate: student.s_bdate,
          birthplace: student.s_birthplace,
          religion: student.s_religion,
          nationality: student.s_nationality,
          disabled: student.s_disabled,
          disability: student.s_disability,
          address_id,
        })
        .executeTakeFirst();

      const info_id = Number(info.insertId);

      // =========================================
      // 4. CREATE APPLICATION
      // =========================================
      const appNo = await ng.applicationNo(trx);

      const application = await trx
        .insertInto("applications")
        .values({
          application_no: appNo,
          grade_level_id: student.grade_level_id,
          school_year_id: activeSY.school_year_id,
          applicant_info_id: info_id,
          verification_id: data.verification_id,
          application_status: student.application_status,
          gradelevel_paymentoption_id: student.gradelevel_paymentoption_id,
          rejection_reason_id: student.rejection_reason_id,
        })
        .executeTakeFirst();

      const application_id = Number(application.insertId);

      // =========================================
      // 5. PREPARE PARENT AND GUARDIAN DATA
      // =========================================
      const parents = Array.isArray(student.parents)
        ? student.parents.filter((parent) => {
            return (
              parent.p_first_name?.trim() ||
              parent.p_last_name?.trim() ||
              parent.p_email?.trim()
            );
          })
        : [];

      const guardianSameAs = student.guardian_same_as?.trim().toLowerCase();

      // Keep track of parent profiles already linked
      // to this particular application.
      const linkedParents = new Map();

      // Keep track of parent profiles resolved by email
      // during this application's processing.
      const resolvedParents = new Map();

      // =========================================
      // 6. HELPER: FIND OR CREATE PARENT PROFILE
      // =========================================
      const getOrCreateParent = async (parent) => {
        const parentEmail = parent.p_email?.trim().toLowerCase() || null;

        // Reuse a parent already processed in this application.
        if (parentEmail && resolvedParents.has(parentEmail)) {
          return resolvedParents.get(parentEmail);
        }

        let parent_id;

        // Search existing parent profile by email.
        if (parentEmail) {
          const existingParent = await trx
            .selectFrom("parent_info")
            .select(["parent_info_id", "user_id"])
            .where(sql`LOWER(TRIM(email))`, "=", parentEmail)
            .executeTakeFirst();

          if (existingParent) {
            parent_id = existingParent.parent_info_id;
          }
        }

        // Create a new parent profile if none exists.
        if (!parent_id) {
          const parentInfo = await trx
            .insertInto("parent_info")
            .values({
              first_name: parent.p_first_name?.trim() || "",
              last_name: parent.p_last_name?.trim() || "",
              middle_name: parent.p_middle_name?.trim() || null,
              contact_number: parent.p_contact_number,
              occupation: parent.p_occupation || null,
              email: parentEmail,
            })
            .executeTakeFirst();

          parent_id = Number(parentInfo.insertId);
        }

        if (parentEmail) {
          resolvedParents.set(parentEmail, parent_id);
        }

        return parent_id;
      };

      // =========================================
      // 7. HELPER: LINK PARENT TO APPLICATION
      // =========================================
      const linkParent = async (
        parent,
        relationshipType,
        isGuardian = false,
      ) => {
        const parent_id = await getOrCreateParent(parent);

        // Check whether this parent is already linked
        // to the current application.
        if (linkedParents.has(parent_id)) {
          // If the same person is also the guardian,
          // update the existing link instead of inserting
          // a duplicate applicant_parent record.
          if (isGuardian) {
            await trx
              .updateTable("applicant_parent")
              .set({
                is_guardian: 1,
              })
              .where("app_parent_id", "=", linkedParents.get(parent_id))
              .execute();
          }

          return parent_id;
        }

        // Create one parent-application relationship.
        const parentLink = await trx
          .insertInto("applicant_parent")
          .values({
            application_id,
            parent_info_id: parent_id,
            relationship_type: relationshipType,
            will_receive_account: Number(parent.will_receive_account ?? 0),
            is_guardian: isGuardian ? 1 : 0,
          })
          .executeTakeFirst();

        linkedParents.set(parent_id, Number(parentLink.insertId));

        return parent_id;
      };

      // =========================================
      // 8. PROCESS MOTHER AND FATHER
      // =========================================
      for (const parent of parents) {
        const relationshipType = parent.relationship_type;

        const isGuardian =
          guardianSameAs === relationshipType?.trim().toLowerCase();

        await linkParent(parent, relationshipType, isGuardian);
      }

      // =========================================
      // 9. PROCESS SEPARATE GUARDIAN
      // =========================================
      if (guardianSameAs === "other") {
        const guardian = student.guardian;

        if (
          !guardian ||
          !guardian.p_first_name?.trim() ||
          !guardian.p_last_name?.trim()
        ) {
          throw new Error("Please provide the guardian's first and last name.");
        }

        await linkParent(guardian, "Other", true);
      }

      // =========================================
      // 10. VALIDATE SELECTED GUARDIAN
      // =========================================
      if (guardianSameAs === "mother" || guardianSameAs === "father") {
        const guardianExists = parents.some(
          (parent) =>
            parent.relationship_type?.trim().toLowerCase() === guardianSameAs,
        );

        if (!guardianExists) {
          throw new Error(
            `The selected guardian (${guardianSameAs}) was not provided in the parent information.`,
          );
        }
      }

      applications.push({
        application_id,
        application_no: appNo,
      });
    }

    return {
      applications,
      application_id: applications[0]?.application_id ?? null,
      application_no: applications[0]?.application_no ?? null,
    };
  });
};

export const getRecentApplications = async () => {
  return await db
    .selectFrom("applications as a")
    .innerJoin(
      "applicant_info as ai",
      "ai.applicant_info_id",
      "a.applicant_info_id",
    )
    .innerJoin("grade_levels as gl", "gl.grade_level_id", "a.grade_level_id")
    .select([
      "a.application_id",
      "a.application_no",
      "a.application_status",
      "a.date_applied",

      "ai.first_name",
      "ai.last_name",
      "ai.gender",

      "gl.grade_level_name as grade_level",
    ])
    .where("a.application_status", "=", "pending")
    .orderBy("a.date_applied", "desc")
    .limit(10)
    .execute();
};

const getActiveSchoolYearId = async () => {
  const activeSchoolYear = await db
    .selectFrom("school_years")
    .select("school_year_id")
    .where("sy_status", "=", "active")
    .executeTakeFirst();

  return activeSchoolYear?.school_year_id ?? null;
};

const buildApplicationsQuery = ({ app_status, search, school_year_id }) => {
  let qb = db
    .selectFrom("applications as a")
    .innerJoin(
      "applicant_info as ai",
      "ai.applicant_info_id",
      "a.applicant_info_id",
    )
    .innerJoin(
      "email_verification as ev",
      "ev.verification_id",
      "a.verification_id",
    )
    .innerJoin("grade_levels as gl", "gl.grade_level_id", "a.grade_level_id");
  if (app_status) {
    qb = qb.where("a.application_status", "=", app_status);
  }
  if (school_year_id !== undefined) {
    // A missing active school year should yield no results, not every year.
    qb = qb.where("a.school_year_id", "=", school_year_id ?? -1);
  }
  if (search) {
    const term = `%${search}%`;
    qb = qb.where((eb) =>
      eb.or([
        eb("a.application_no", "like", term),
        eb("ai.first_name", "like", term),
        eb("ai.last_name", "like", term),
        eb(
          eb.fn("concat", ["ai.first_name", eb.val(" "), "ai.last_name"]),
          "like",
          term,
        ),
      ]),
    );
  }
  return qb;
};

export const getApplications = async (app_status, page, limit, search) => {
  const offset = (page - 1) * limit;

  // Rejected applications are kept for records, but only the ones from the
  // active school year should appear in the admission list.
  const school_year_id =
    app_status === "rejected" ? await getActiveSchoolYearId() : undefined;

  const applications = await buildApplicationsQuery({
    app_status,
    search,
    school_year_id,
  })
    .leftJoin(
      "rejection as rr",
      "rr.rejection_reason_id",
      "a.rejection_reason_id",
    )
    .select([
      "a.application_id",
      "a.application_no",
      "a.application_status",
      "a.date_applied",
      "a.rejected_at",
      "rr.rejection_reason",
      "ev.email",
      "ai.first_name",
      "ai.last_name",
      "gl.grade_level_name as grade_level",
    ])
    .orderBy("a.date_applied", "asc")
    .limit(limit)
    .offset(offset)
    .execute();
  const countResult = await buildApplicationsQuery({
    app_status,
    search,
    school_year_id,
  })
    .select(({ fn }) => fn.countAll().as("total"))
    .executeTakeFirst();
  const total = Number(countResult?.total ?? 0);
  const totalPages = Math.ceil(total / limit);
  return { applications, total, totalPages };
};

export const getApplicationById = async (application_id) => {
  const application = await db
    .selectFrom("applications as a")
    .innerJoin(
      "applicant_info as ai",
      "ai.applicant_info_id",
      "a.applicant_info_id",
    )
    .innerJoin("applicant_address as aa", "aa.address_id", "ai.address_id")

    .innerJoin(
      "email_verification as ev",
      "ev.verification_id",
      "a.verification_id",
    )

    .innerJoin("grade_levels as gl", "gl.grade_level_id", "a.grade_level_id")
    .select([
      "a.application_id",
      "a.application_no",
      "a.application_status",
      "a.date_applied",
      "a.rejected_at",
      "a.rejection_reason_id",

      "a.gradelevel_paymentoption_id",
      "ev.email",
      "ai.applicant_info_id",
      "ai.first_name",
      "ai.middle_name",
      "ai.last_name",
      "ai.gender",
      "ai.bdate",
      sql`TIMESTAMPDIFF(YEAR, ai.bdate, CURDATE())`.as("age"),
      "ai.birthplace",
      "ai.religion",
      "ai.nationality",
      "ai.disabled",
      "ai.disability",
      "aa.province",
      "aa.city_municipality",
      "aa.barangay",
      "aa.house_no",
      "aa.zipcode",
      "gl.grade_level_name",
    ])
    .where("a.application_id", "=", application_id)
    .executeTakeFirst();
  if (!application) {
    throw new Error("Application not found.");
  }
  const parents = await db
    .selectFrom("applicant_parent as ap")
    .innerJoin("parent_info as pi", "pi.parent_info_id", "ap.parent_info_id")
    .select([
      "ap.app_parent_id",
      "ap.relationship_type",
      "ap.will_receive_account",
      "pi.parent_info_id",
      "pi.first_name",
      "pi.middle_name",
      "pi.last_name",
      "pi.contact_number",
      "pi.occupation",
      "pi.email",
    ])
    .where("ap.application_id", "=", application_id)
    .orderBy("ap.app_parent_id", "asc")
    .execute();
  const father = parents[0] || {};
  const mother = parents[1] || {};
  const guardian = parents[2] || {};
  return {
    application_id: application.application_id,
    application_no: application.application_no,
    email: application.email,
    status: application.application_status,
    dateApplied: application.date_applied,
    rejected_at: application.rejected_at,
    rejection_reason_id: application.rejection_reason_id,
    student: {
      gradeLevel: application.grade_level_name,
      firstName: application.first_name,
      middleName: application.middle_name,
      lastName: application.last_name,
      gender: application.gender,
      dateOfBirth: formatDateOnly(application.bdate),
      age: application.age,
      placeOfBirth: application.birthplace,
      religion: application.religion,
      nationality: application.nationality,
      disability: application.disabled ? application.disability : "None",
    },
    father: father
      ? {
          firstName: father.first_name,
          middleName: father.middle_name,
          lastName: father.last_name,
          occupation: father.occupation,
          contactNo: father.contact_number,
          email: father.email,
        }
      : {},
    mother: mother
      ? {
          firstName: mother.first_name,
          middleName: mother.middle_name,
          lastName: mother.last_name,
          occupation: mother.occupation,
          contactNo: mother.contact_number,
          email: mother.email,
        }
      : {},
    address: {
      street: application.house_no,
      barangay: application.barangay,
      city: application.city_municipality,
      province: application.province,
      zipCode: application.zipcode,
    },
    guardian: guardian
      ? {
          firstName: guardian.first_name,
          middleName: guardian.middle_name,
          lastName: guardian.last_name,
          occupation: guardian.occupation,
          contactNo: guardian.contact_number,
          email: guardian.email,
        }
      : {},
  };
};

export const approveApplicant = async (data, user_id) => {
  return await db.transaction().execute(async (trx) => {
    const application = await trx
      .selectFrom("applications as a")
      .innerJoin(
        "applicant_info as ai",
        "ai.applicant_info_id",
        "a.applicant_info_id",
      )
      .select([
        "a.application_id",
        "a.application_no",
        "ai.first_name",
        "ai.last_name",
      ])
      .where("a.application_id", "=", data.application_id)
      .where("a.application_status", "=", "pending")
      .executeTakeFirst();

    if (!application) {
      throw new Error("Application does not exist or is not pending.");
    }

    await trx
      .updateTable("applications")
      .set({
        application_status: "approved",
      })
      .where("application_id", "=", data.application_id)
      .executeTakeFirst();

    const insertApproval = await trx
      .insertInto("app_approval")
      .values({
        application_id: data.application_id,
        purpose: "application",
        sub_date: data.sub_date,
        from_time: data.from_time,
        to_time: data.to_time,
        approval_status: "approved",
        approved_at: new Date(),
        rejected_at: null,
        rejection_reason_id: null,
      })
      .executeTakeFirst();

    await logAdminActivity(
      {
        user_id,
        user_action: "Created",
        user_module: "Applications",
        description: `Approved Student Application ${application.application_no}`,
      },
      trx,
    );

    return {
      application_id: application.application_id,
      application_no: application.application_no,
      applicant_name: `${application.first_name} ${application.last_name}`,
      sub_date: data.sub_date,
      from_time: data.from_time,
      to_time: data.to_time,
      approval_id: Number(insertApproval.insertId),
    };
  });
};

export const bulkApproveApplicants = async (data, user_id) => {
  return await db.transaction().execute(async (trx) => {
    const applications = await trx
      .selectFrom("applications as a")
      .innerJoin(
        "applicant_info as ai",
        "ai.applicant_info_id",
        "a.applicant_info_id",
      )
      .select([
        "a.application_id",
        "a.application_no",
        "ai.first_name",
        "ai.last_name",
      ])
      .where("a.application_id", "in", data.application_ids)
      .where("a.application_status", "=", "pending")
      .execute();

    if (applications.length !== data.application_ids.length) {
      throw new Error(
        "Some applications do not exist or are no longer pending.",
      );
    }

    await trx
      .updateTable("applications")
      .set({
        application_status: "approved",
      })
      .where("application_id", "in", data.application_ids)
      .execute();

    const approvals = data.application_ids.map((application_id) => ({
      application_id,
      purpose: "application",
      sub_date: data.sub_date,
      from_time: data.from_time,
      to_time: data.to_time,
      approval_status: "approved",
      approved_at: new Date(),
      rejected_at: null,
      rejection_reason_id: null,
    }));

    await trx.insertInto("app_approval").values(approvals).execute();

    await logAdminActivity(
      {
        user_id,
        user_action: "Created",
        user_module: "Applications",
        description: `Bulk approved ${applications.length} student applications: ${applications
          .map((application) => application.application_no)
          .join(", ")}.`,
      },
      trx,
    );

    return {
      applications: applications.map((application) => ({
        application_id: application.application_id,
        application_no: application.application_no,
        applicant_name: `${application.first_name} ${application.last_name}`,
        sub_date: data.sub_date,
        from_time: data.from_time,
        to_time: data.to_time,
      })),
      approved_count: applications.length,
    };
  });
};

export const getRejectionReasons = async () => {
  return await db
    .selectFrom("rejection")
    .select(["rejection_reason_id", "rejection_reason"])
    .orderBy("rejection_reason_id", "asc")
    .execute();
};

export const rejectApplicant = async (data, user_id) => {
  return await db.transaction().execute(async (trx) => {
    const application = await trx
      .selectFrom("applications")
      .select(["application_id", "application_no"])
      .where("application_id", "=", data.application_id)
      .where("application_status", "=", "pending")
      .executeTakeFirst();

    if (!application) {
      throw new Error("Application does not exist or is not pending.");
    }

    await trx
      .updateTable("applications")
      .set({
        application_status: "rejected",
        rejection_reason_id: data.rejection_reason_id,
        rejected_at: new Date(),
      })
      .where("application_id", "=", data.application_id)
      .where("application_status", "=", "pending")
      .executeTakeFirst();

    await logAdminActivity(
      {
        user_id,
        user_action: "Rejected",
        user_module: "Applications",
        description: `Rejected Student Application ${application.application_no}.`,
      },
      trx,
    );

    return {
      application_id: application.application_id,
    };
  });
};

export const getApprovedApplicants = async (
  sub_date,
  search = "",
  page = 1,
  limit = 10,
) => {
  const offset = (page - 1) * limit;

  let query = db
    .selectFrom("app_approval as aa")
    .innerJoin("applications as a", "a.application_id", "aa.application_id")
    .innerJoin(
      "applicant_info as ai",
      "ai.applicant_info_id",
      "a.applicant_info_id",
    )
    .innerJoin("grade_levels as gl", "gl.grade_level_id", "a.grade_level_id")
    .select([
      "aa.app_approval_id",
      "aa.application_id",
      "aa.purpose",
      "aa.sub_date",
      "aa.from_time",
      "aa.to_time",
      "aa.approval_status",
      "aa.approved_at",

      "a.application_no",
      "a.application_status",
      "a.date_applied",

      "ai.first_name",
      "ai.last_name",

      "gl.grade_level_name as grade_level",
    ])
    .where("aa.sub_date", "=", sub_date)
    .where("aa.approval_status", "=", "approved")
    .where(({ not, exists }) =>
      not(
        exists(
          db
            .selectFrom("submissions as s")
            .select("s.submission_id")
            .whereRef("s.app_approval_id", "=", "aa.app_approval_id"),
        ),
      ),
    );

  if (search.trim()) {
    const searchTerm = `%${search.trim()}%`;

    query = query.where((eb) =>
      eb.or([
        eb("a.application_no", "like", searchTerm),
        eb("ai.first_name", "like", searchTerm),
        eb("ai.last_name", "like", searchTerm),
      ]),
    );
  }

  const applicants = await query
    .orderBy("aa.from_time", "asc")
    .limit(limit)
    .offset(offset)
    .execute();

  // Get total number of matching records
  let countQuery = db
    .selectFrom("app_approval as aa")
    .innerJoin("applications as a", "a.application_id", "aa.application_id")
    .innerJoin(
      "applicant_info as ai",
      "ai.applicant_info_id",
      "a.applicant_info_id",
    )
    .select(({ fn }) => [fn.countAll().as("total")])
    .where("aa.sub_date", "=", sub_date)
    .where("aa.approval_status", "=", "approved")
    .where(({ not, exists }) =>
      not(
        exists(
          db
            .selectFrom("submissions as s")
            .select("s.submission_id")
            .whereRef("s.app_approval_id", "=", "aa.app_approval_id"),
        ),
      ),
    );

  if (search.trim()) {
    const searchTerm = `%${search.trim()}%`;

    countQuery = countQuery.where((eb) =>
      eb.or([
        eb("a.application_no", "like", searchTerm),
        eb("ai.first_name", "like", searchTerm),
        eb("ai.last_name", "like", searchTerm),
      ]),
    );
  }

  const countResult = await countQuery.executeTakeFirst();

  const total = Number(countResult?.total ?? 0);

  return {
    data: applicants,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

export const enrollApplicant = async (data, admin_user_id) => {
  return await db.transaction().execute(async (trx) => {
    // 1. Check approved application
    const approval = await trx
      .selectFrom("app_approval")
      .selectAll()
      .where("app_approval_id", "=", data.app_approval_id)
      .where("approval_status", "=", "approved")
      .executeTakeFirst();

    if (!approval) {
      throw new Error("Approved application not found.");
    }

    // 2. Get the application's school year and grade level
    const application = await trx
      .selectFrom("applications")
      .select([
        "application_id",
        "application_no",
        "applicant_info_id",
        "school_year_id",
        "grade_level_id",
      ])
      .where("application_id", "=", approval.application_id)
      .executeTakeFirst();

    if (!application) {
      throw new Error("Application not found.");
    }

    // 3. Find the matching school-year + grade-level record
    const syGradeLevel = await trx
      .selectFrom("schoolyears_gradelevels")
      .select(["sy_grade_level_id", "school_year_id", "grade_level_id"])
      .where("school_year_id", "=", application.school_year_id)
      .where("grade_level_id", "=", application.grade_level_id)
      .where("sy_gradelevel_status", "=", "active")
      .executeTakeFirst();

    if (!syGradeLevel) {
      throw new Error(
        "Active school year and grade level combination not found.",
      );
    }

    // 4. Prevent duplicate submission
    const existingSubmission = await trx
      .selectFrom("submissions")
      .select("submission_id")
      .where("app_approval_id", "=", data.app_approval_id)
      .executeTakeFirst();

    if (existingSubmission) {
      throw new Error("Applicant has already been submitted.");
    }

    // 5. Create submission
    const insertSubmission = await trx
      .insertInto("submissions")
      .values({
        app_approval_id: data.app_approval_id,
        sub_status: "confirmed",
        rejection_reason_id: null,
        received_at: new Date(),
        received_by: data.received_by,
      })
      .executeTakeFirst();

    const submission_id = Number(insertSubmission.insertId);

    // 6. Create official student
    const stu_num = await ng.studentNo(trx);

    const officialStudent = await trx
      .insertInto("students")
      .values({
        submission_id,
        stu_num,
        lrn: null,
        current_grade_level_id: application.grade_level_id,
        stu_status: "active",
      })
      .executeTakeFirst();

    const stu_id = Number(officialStudent.insertId);

    // 7. Create initial enrollment
    const officialEnrollment = await trx
      .insertInto("enrollment")
      .values({
        sy_grade_level_id: syGradeLevel.sy_grade_level_id,
        section_id: null,
        stu_id,
        enr_status: "enrolled",
        date_enrolled: new Date(),
        promoted_by: null,
      })
      .executeTakeFirst();

    const enrollment_id = Number(officialEnrollment.insertId);

    // 8. Find parent who will receive account
    const accountParent = await trx
      .selectFrom("applicant_parent")
      .innerJoin(
        "parent_info",
        "parent_info.parent_info_id",
        "applicant_parent.parent_info_id",
      )
      .select([
        "parent_info.parent_info_id",
        "parent_info.first_name",
        "parent_info.last_name",
        "parent_info.email",
        "parent_info.user_id",
        "applicant_parent.will_receive_account",
      ])
      .where("applicant_parent.application_id", "=", application.application_id)
      .where("applicant_parent.will_receive_account", "=", 1)
      .executeTakeFirst();

    if (!accountParent) {
      throw new Error("Parent account recipient not found.");
    }

    if (!accountParent.email) {
      throw new Error("Parent account recipient has no email.");
    }

    const parentEmail = accountParent.email.trim().toLowerCase();

    // 9. Resolve the parent user account
    let user_id = accountParent.user_id;

    if (user_id) {
      // Parent profile is already linked to an account.
      const linkedAccount = await trx
        .selectFrom("user_accounts")
        .select(["user_id", "email", "role", "account_status"])
        .where("user_id", "=", user_id)
        .executeTakeFirst();

      if (!linkedAccount || linkedAccount.role !== "parent") {
        throw new Error("Invalid parent account relationship.");
      }
    } else {
      // Check whether an account already exists for this email.
      const existingAccount = await trx
        .selectFrom("user_accounts")
        .select(["user_id", "email", "role", "account_status"])
        .where(sql`LOWER(TRIM(email))`, "=", parentEmail)
        .executeTakeFirst();

      if (existingAccount) {
        if (existingAccount.role !== "parent") {
          throw new Error(
            "This email is already registered to another account type.",
          );
        }

        // Check whether this account is already linked
        // to another parent_info record.
        const linkedParent = await trx
          .selectFrom("parent_info")
          .select("parent_info_id")
          .where("user_id", "=", existingAccount.user_id)
          .executeTakeFirst();

        if (
          linkedParent &&
          linkedParent.parent_info_id !== accountParent.parent_info_id
        ) {
          throw new Error(
            "This parent already has another linked parent profile. Reuse the existing parent profile when creating the application.",
          );
        }

        user_id = existingAccount.user_id;
      } else {
        // No account exists. Create a new pending parent account.
        const userAccount = await trx
          .insertInto("user_accounts")
          .values({
            email: parentEmail,
            password: null,
            first_name: accountParent.first_name,
            last_name: accountParent.last_name,
            role: "parent",
            account_status: "pending",
            created_at: new Date(),
          })
          .executeTakeFirst();

        user_id = Number(userAccount.insertId);
      }

      // Link the parent profile to the resolved account.
      await trx
        .updateTable("parent_info")
        .set({ user_id })
        .where("parent_info_id", "=", accountParent.parent_info_id)
        .execute();
    }

    await logAdminActivity(
      {
        user_id: admin_user_id,
        user_action: "Created",
        user_module: "Students",
        description: `Enrolled new student ${stu_num} from Application ${application.application_no}.`,
      },
      trx,
    );

    return {
      submission_id,
      student_id: stu_id,
      enrollment_id,
      user_id,
    };
  });
};

export const rejectApprovedApplicant = async (data, user_id) => {
  return await db.transaction().execute(async (trx) => {
    const result = await trx
      .insertInto("submissions")
      .values({
        app_approval_id: data.app_approval_id,
        sub_status: "rejected",
        rejected_at: new Date(),
        rejection_reason_id: data.rejection_reason_id,
      })
      .executeTakeFirst();

    const submission_id = Number(result.insertId);

    const application = await trx
      .selectFrom("app_approval as aa")
      .innerJoin("applications as a", "a.application_id", "aa.application_id")
      .select("a.application_no")
      .where("aa.app_approval_id", "=", data.app_approval_id)
      .executeTakeFirst();

    await logAdminActivity(
      {
        user_id,
        user_action: "Rejected",
        user_module: "Applications",
        description: `Rejected applicant submission for Application ${application?.application_no ?? "N/A"}.`,
      },
      trx,
    );

    return {
      submission_id,
      app_approval_id: data.app_approval_id,
    };
  });
};

export const rescheduleApprovedApplicant = async (data, user_id) => {
  return await db.transaction().execute(async (trx) => {
    const result = await trx
      .updateTable("app_approval")
      .set({
        sub_date: data.sub_date,
        from_time: data.from_time,
        to_time: data.to_time,
      })
      .where("app_approval_id", "=", data.app_approval_id)
      .where("approval_status", "=", "approved")
      .executeTakeFirst();

    if (Number(result.numUpdatedRows) !== 1) {
      throw new Error("Approved application does not exist.");
    }

    const application = await trx
      .selectFrom("app_approval as aa")
      .innerJoin("applications as a", "a.application_id", "aa.application_id")
      .select("a.application_no")
      .where("aa.app_approval_id", "=", data.app_approval_id)
      .executeTakeFirst();

    await logAdminActivity(
      {
        user_id,
        user_action: "Updated",
        user_module: "Applications",
        description: `Rescheduled applicant appointment for Application ${application?.application_no ?? "N/A"}.`,
      },
      trx,
    );

    return {
      app_approval_id: data.app_approval_id,
      sub_date: data.sub_date,
      from_time: data.from_time,
      to_time: data.to_time,
    };
  });
};
