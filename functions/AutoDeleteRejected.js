import db from "../config/db.js";
import { logAdminActivity } from "../models/activityLogsModel.js";

export const cleanupRejectedApplicants = async () => {
  return await db.transaction().execute(async (trx) => {
    // 1. Calculate the 30-day cutoff.
    const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    // 2. Find applications rejected at any stage.
    const rejectedApplications = await trx
      .selectFrom("applications as a")
      .leftJoin("app_approval as aa", "aa.application_id", "a.application_id")
      .leftJoin("submissions as s", "s.app_approval_id", "aa.app_approval_id")
      .select(["a.application_id", "a.applicant_info_id"])
      .distinct()
      .where((eb) =>
        eb.or([
          eb.and([
            eb("a.application_status", "=", "rejected"),
            eb("a.rejected_at", "<=", cutoff),
          ]),
          eb.and([
            eb("aa.approval_status", "=", "rejected"),
            eb("aa.rejected_at", "<=", cutoff),
          ]),
          eb.and([
            eb("s.sub_status", "=", "rejected"),
            eb("s.rejected_at", "<=", cutoff),
          ]),
        ]),
      )
      .execute();

    const applicationIds = [
      ...new Set(rejectedApplications.map((row) => Number(row.application_id))),
    ];

    if (applicationIds.length === 0) {
      return {
        deletedApplications: 0,
        message: "No rejected applications are due for deletion.",
      };
    }

    const applicantInfoIds = [
      ...new Set(
        rejectedApplications.map((row) => Number(row.applicant_info_id)),
      ),
    ];

    // 3. Collect approval IDs.
    const approvals = await trx
      .selectFrom("app_approval")
      .select("app_approval_id")
      .where("application_id", "in", applicationIds)
      .execute();

    const approvalIds = approvals.map((row) => Number(row.app_approval_id));

    // 4. Collect submission IDs.
    const submissions = approvalIds.length
      ? await trx
          .selectFrom("submissions")
          .select("submission_id")
          .where("app_approval_id", "in", approvalIds)
          .execute()
      : [];

    const submissionIds = submissions.map((row) => Number(row.submission_id));

    // 5. Collect student IDs.
    const students = submissionIds.length
      ? await trx
          .selectFrom("students")
          .select(["stu_id", "submission_id"])
          .where("submission_id", "in", submissionIds)
          .execute()
      : [];

    const studentIds = students.map((row) => Number(row.stu_id));

    // 6. Collect enrollment IDs.
    const enrollments = studentIds.length
      ? await trx
          .selectFrom("enrollment")
          .select("enrollment_id")
          .where("stu_id", "in", studentIds)
          .execute()
      : [];

    const enrollmentIds = enrollments.map((row) => Number(row.enrollment_id));

    // 7. Collect applicant address IDs before deleting profiles.
    const applicantInfos = applicantInfoIds.length
      ? await trx
          .selectFrom("applicant_info")
          .select(["applicant_info_id", "address_id"])
          .where("applicant_info_id", "in", applicantInfoIds)
          .execute()
      : [];

    const addressIds = [
      ...new Set(applicantInfos.map((row) => Number(row.address_id))),
    ];

    // =========================================
    // DELETE DEPENDENT RECORDS
    // =========================================

    // 8. Attendance
    if (enrollmentIds.length) {
      await trx
        .deleteFrom("attendance")
        .where("enrollment_id", "in", enrollmentIds)
        .execute();
    }

    // 9. Quarterly remarks
    if (enrollmentIds.length) {
      await trx
        .deleteFrom("quarterly_remarks")
        .where("enrollment_id", "in", enrollmentIds)
        .execute();
    }

    // 10. Student grades
    if (enrollmentIds.length) {
      await trx
        .deleteFrom("student_grades")
        .where("enrollment_id", "in", enrollmentIds)
        .execute();
    }

    // 11. Enrollment
    if (studentIds.length) {
      await trx
        .deleteFrom("enrollment")
        .where("stu_id", "in", studentIds)
        .execute();
    }

    // 12. Students
    if (submissionIds.length) {
      await trx
        .deleteFrom("students")
        .where("submission_id", "in", submissionIds)
        .execute();
    }

    // 13. Submissions
    if (approvalIds.length) {
      await trx
        .deleteFrom("submissions")
        .where("app_approval_id", "in", approvalIds)
        .execute();
    }

    // 14. Application approvals
    if (applicationIds.length) {
      await trx
        .deleteFrom("app_approval")
        .where("application_id", "in", applicationIds)
        .execute();
    }

    // 15. Applicant-parent links
    await trx
      .deleteFrom("applicant_parent")
      .where("application_id", "in", applicationIds)
      .execute();

    // 16. Applications
    await trx
      .deleteFrom("applications")
      .where("application_id", "in", applicationIds)
      .execute();

    // =========================================
    // DELETE ORPHANED APPLICANT INFORMATION
    // =========================================

    // 17. Find applicant profiles still referenced
    // by other applications.
    const stillUsedInfos = applicantInfoIds.length
      ? await trx
          .selectFrom("applications")
          .select("applicant_info_id")
          .where("applicant_info_id", "in", applicantInfoIds)
          .execute()
      : [];

    const usedInfoIds = new Set(
      stillUsedInfos.map((row) => Number(row.applicant_info_id)),
    );

    const orphanInfoIds = applicantInfoIds.filter((id) => !usedInfoIds.has(id));

    if (orphanInfoIds.length) {
      await trx
        .deleteFrom("applicant_info")
        .where("applicant_info_id", "in", orphanInfoIds)
        .execute();
    }

    // =========================================
    // DELETE ORPHANED ADDRESSES
    // =========================================

    // 18. Find addresses still used by other applicants.
    const stillUsedAddresses = addressIds.length
      ? await trx
          .selectFrom("applicant_info")
          .select("address_id")
          .where("address_id", "in", addressIds)
          .execute()
      : [];

    const usedAddressIds = new Set(
      stillUsedAddresses.map((row) => Number(row.address_id)),
    );

    const orphanAddressIds = addressIds.filter((id) => !usedAddressIds.has(id));

    if (orphanAddressIds.length) {
      await trx
        .deleteFrom("applicant_address")
        .where("address_id", "in", orphanAddressIds)
        .execute();
    }

    await logAdminActivity(
      {
        user_id: SYSTEM_USER_ID,
        user_action: "Deleted",
        user_module: "Pre-Enrollment",
        description: `Automatically deleted ${applicationIds.length} rejected application(s) after the 30-day retention period. Removed ${approvalIds.length} approval(s), ${submissionIds.length} submission(s), ${studentIds.length} student(s), ${enrollmentIds.length} enrollment(s), ${orphanInfoIds.length} applicant profile(s), and ${orphanAddressIds.length} orphaned address(es).`,
      },
      trx,
    );

    return {
      deletedApplications: applicationIds.length,
      deletedApprovals: approvalIds.length,
      deletedSubmissions: submissionIds.length,
      deletedStudents: studentIds.length,
      deletedEnrollments: enrollmentIds.length,
      deletedApplicantInfos: orphanInfoIds.length,
      deletedAddresses: orphanAddressIds.length,
      message: "Rejected applicant cleanup completed.",
    };
  });
};
