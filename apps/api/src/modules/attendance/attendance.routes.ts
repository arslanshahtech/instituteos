import { Router } from 'express';
import mongoose from 'mongoose';
import { AppError } from '../../errors/app-error.js';
import { asyncHandler } from '../../middleware/async-handler.js';
import { env } from '../../config/env.js';
import { authEmailDelivery } from '../auth/auth.email.js';
import {
  createAuthenticationMiddleware,
  csrfProtection,
} from '../auth/auth.middleware.js';
import { MongoAuthRepository } from '../auth/auth.repository.js';
import { AuthService } from '../auth/auth.service.js';
import { AuthUserModel } from '../auth/auth.model.js';
import { MongoOrganizationAccessRepository } from '../tenancy/tenancy.repository.js';
import type { OrganizationAccessRepository } from '../tenancy/tenancy.types.js';
import {
  createOrganizationContextMiddleware,
  requireOrganizationMethodPermission,
  requireOrganizationRole,
} from '../tenancy/tenant-context.middleware.js';
import { MongoAttendanceRepository } from './attendance.repository.js';
import { AttendanceService } from './attendance.service.js';
import { StaffMemberModel } from '../people/people.model.js';
import { AuditLogModel } from '../audit/audit.model.js';
import { OrganizationSettingsModel } from '../settings/settings.model.js';
import { AttendanceSettingsModel } from './attendance-settings.model.js';
import type {
  AttendanceContext,
  StaffAttendanceStatus,
  StudentAttendanceStatus,
} from './attendance.types.js';

// Managers allowed to manage placements and staff attendance
const staffAttendanceManagers = [
  'organization_owner',
  'organization_admin',
  'campus_admin',
  'principal_director',
  'academic_coordinator',
] as const;

// Roles allowed to take and view student roll-calls (Teachers included)
const studentAttendanceRoles = [
  'organization_owner',
  'organization_admin',
  'campus_admin',
  'principal_director',
  'academic_coordinator',
  'teacher',
] as const;

function bodyObject(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'A valid JSON object is required.',
    );
  }
  return value as Record<string, unknown>;
}

function text(value: unknown, field: string, max = 160): string {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    throw new AppError(400, 'VALIDATION_ERROR', `Enter a valid ${field}.`);
  }
  return value.trim();
}

function optionalText(
  value: unknown,
  field: string,
  max = 500,
): string | undefined {
  if (value === undefined || value === '') return undefined;
  return text(value, field, max);
}

function queryValue(value: unknown, field: string): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || value.length > 160) {
    throw new AppError(400, 'VALIDATION_ERROR', `Enter a valid ${field}.`);
  }
  return value || undefined;
}

function objectId(value: unknown, field: string): string {
  const normalized = text(value, field, 24);
  if (!mongoose.isValidObjectId(normalized)) {
    throw new AppError(400, 'VALIDATION_ERROR', `Select a valid ${field}.`);
  }
  return normalized;
}

function organizationContext(response: {
  locals?: {
    organizationContext?: {
      organizationId: string;
      campusIds?: string[];
      role?: string;
      userId?: string;
    };
  };
}): AttendanceContext {
  const context = response.locals?.organizationContext;
  if (!context) {
    throw new AppError(
      404,
      'ORGANIZATION_NOT_FOUND',
      'Organization not found.',
    );
  }
  return {
    organizationId: context.organizationId,
    campusIds: context.campusIds ?? [],
    role: context.role ?? '',
    userId: context.userId,
  };
}

function defaultAuthenticate() {
  const authService = new AuthService(
    new MongoAuthRepository(),
    authEmailDelivery,
    {
      sessionTtlDays: env.authSessionTtlDays,
      requireEmailVerification: env.authRequireEmailVerification,
      webAppUrl: env.authWebAppUrl,
    },
  );
  return createAuthenticationMiddleware(authService);
}

function queryString(
  query: Record<string, unknown>,
  field: string,
): string | undefined {
  const value = queryValue(query[field], field);
  return value === undefined ? undefined : objectId(value, field);
}

async function loadAttendanceSettings(organizationId: mongoose.Types.ObjectId) {
  return AttendanceSettingsModel.findOneAndUpdate(
    { organizationId },
    { $setOnInsert: { organizationId } },
    { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true },
  )
    .select({
      organizationId: 1,
      timezone: 1,
      schoolStartTime: 1,
      gracePeriodMinutes: 1,
      markingCutoffTime: 1,
      teacherMarkingCutoffEnabled: 1,
      autoMarkUnmarkedAbsent: 1,
      allowAdminOverride: 1,
      workingDays: 1,
    })
    .lean();
}

export function createAttendanceRouter(
  service: AttendanceService = new AttendanceService(
    new MongoAttendanceRepository(),
  ),
  accessRepository: OrganizationAccessRepository = new MongoOrganizationAccessRepository(),
  authenticate = defaultAuthenticate(),
) {
  const router = Router();
  const resolveOrganization =
    createOrganizationContextMiddleware(accessRepository);

  // Student Attendance: Accessible by Admins and Teachers
  const protectStudentAttendance = [
    authenticate,
    resolveOrganization,
    requireOrganizationRole(studentAttendanceRoles),
    requireOrganizationMethodPermission('attendance.read', 'attendance.write'),
  ] as const;

  const protectTeacherAttendance = [
    authenticate,
    resolveOrganization,
    requireOrganizationRole(['teacher']),
    requireOrganizationMethodPermission('attendance.read', 'attendance.write'),
  ] as const;

  // Management & Staff Attendance: Accessible only by Admin/Managers
  const protectStaffAttendance = [
    authenticate,
    resolveOrganization,
    requireOrganizationRole(staffAttendanceManagers),
    requireOrganizationMethodPermission('staff.read', 'attendance.write'),
  ] as const;

  const base = '/:organizationId';
  const protectAttendanceSettings = [
    authenticate,
    resolveOrganization,
    requireOrganizationRole(staffAttendanceManagers),
    requireOrganizationMethodPermission('attendance.read', 'attendance.write'),
  ] as const;

  router.get(
    base + '/attendance/policy',
    ...protectStudentAttendance,
    asyncHandler(async (_request, response) => {
      const context = organizationContext(response);
      const organizationId = new mongoose.Types.ObjectId(
        context.organizationId,
      );
      const settings = await loadAttendanceSettings(organizationId);
      response.status(200).json({ policy: settings });
    }),
  );

  router.get(
    base + '/attendance/teacher-self-policy',
    ...protectAttendanceSettings,
    asyncHandler(async (_request, response) => {
      const context = organizationContext(response);
      const organizationId = new mongoose.Types.ObjectId(context.organizationId);
      const settings = await OrganizationSettingsModel.findOne({ organizationId })
        .select({ teacherSelfAttendance: 1 })
        .lean();
      const policy = settings?.teacherSelfAttendance as
        | {
            viewOwnAttendance?: boolean;
            selfMarkingEnabled?: boolean;
            allowedStatuses?: StaffAttendanceStatus[];
          }
        | undefined;
      response.status(200).json({
        policy: {
          viewOwnAttendance: policy?.viewOwnAttendance ?? true,
          selfMarkingEnabled: policy?.selfMarkingEnabled ?? false,
          allowedStatuses: policy?.allowedStatuses?.length
            ? policy.allowedStatuses
            : ['present'],
        },
      });
    }),
  );

  router.patch(
    base + '/attendance/teacher-self-policy',
    ...protectAttendanceSettings,
    csrfProtection,
    asyncHandler(async (request, response) => {
      const context = organizationContext(response);
      const body = bodyObject(request.body);
      const allowedFields = [
        'viewOwnAttendance',
        'selfMarkingEnabled',
        'allowedStatuses',
      ];
      if (
        Object.keys(body).length !== allowedFields.length ||
        Object.keys(body).some((key) => !allowedFields.includes(key))
      ) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Teacher attendance policy contains unsupported or missing fields.',
        );
      }
      if (
        typeof body.viewOwnAttendance !== 'boolean' ||
        typeof body.selfMarkingEnabled !== 'boolean'
      ) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Select valid teacher attendance access options.',
        );
      }
      const validStatuses: StaffAttendanceStatus[] = [
        'present',
        'absent',
        'half-day',
        'on-leave',
      ];
      if (
        !Array.isArray(body.allowedStatuses) ||
        body.allowedStatuses.length === 0 ||
        body.allowedStatuses.some(
          (status) =>
            typeof status !== 'string' ||
            !validStatuses.includes(status as StaffAttendanceStatus),
        )
      ) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Select at least one valid self-attendance status.',
        );
      }
      const policy = {
        viewOwnAttendance: body.viewOwnAttendance,
        selfMarkingEnabled: body.selfMarkingEnabled,
        allowedStatuses: body.allowedStatuses as StaffAttendanceStatus[],
      };
      const organizationId = new mongoose.Types.ObjectId(context.organizationId);
      await OrganizationSettingsModel.findOneAndUpdate(
        { organizationId },
        {
          $set: { teacherSelfAttendance: policy },
          $setOnInsert: { organizationId },
        },
        { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true },
      );
      response.status(200).json({ policy });
    }),
  );

  router.get(
    base + '/attendance/settings',
    ...protectAttendanceSettings,
    asyncHandler(async (_request, response) => {
      const context = organizationContext(response);
      const organizationId = new mongoose.Types.ObjectId(
        context.organizationId,
      );
      const settings = await loadAttendanceSettings(organizationId);
      response.status(200).json({ settings });
    }),
  );

  router.patch(
    base + '/attendance/settings',
    ...protectAttendanceSettings,
    csrfProtection,
    asyncHandler(async (request, response) => {
      const context = organizationContext(response);
      const body = bodyObject(request.body);
      const allowed = [
        'timezone',
        'schoolStartTime',
        'gracePeriodMinutes',
        'markingCutoffTime',
        'teacherMarkingCutoffEnabled',
        'autoMarkUnmarkedAbsent',
        'allowAdminOverride',
        'workingDays',
      ];
      if (Object.keys(body).some((key) => !allowed.includes(key))) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Attendance settings contain an unsupported field.',
        );
      }
      const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
      if (
        body.schoolStartTime !== undefined &&
        (typeof body.schoolStartTime !== 'string' ||
          !timePattern.test(body.schoolStartTime))
      ) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Enter a valid school start time.',
        );
      }
      if (
        body.markingCutoffTime !== undefined &&
        (typeof body.markingCutoffTime !== 'string' ||
          !timePattern.test(body.markingCutoffTime))
      ) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Enter a valid attendance cutoff time.',
        );
      }
      if (
        body.gracePeriodMinutes !== undefined &&
        (!Number.isInteger(body.gracePeriodMinutes) ||
          Number(body.gracePeriodMinutes) < 0 ||
          Number(body.gracePeriodMinutes) > 120)
      ) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Grace period must be a whole number between 0 and 120 minutes.',
        );
      }
      for (const key of [
        'teacherMarkingCutoffEnabled',
        'autoMarkUnmarkedAbsent',
        'allowAdminOverride',
      ]) {
        if (body[key] !== undefined && typeof body[key] !== 'boolean') {
          throw new AppError(
            400,
            'VALIDATION_ERROR',
            'Select a valid ' + key + '.',
          );
        }
      }
      if (body.timezone !== undefined) {
        if (typeof body.timezone !== 'string' || body.timezone.length > 80)
          throw new AppError(
            400,
            'VALIDATION_ERROR',
            'Select a valid timezone.',
          );
        try {
          new Intl.DateTimeFormat('en-US', { timeZone: body.timezone });
        } catch {
          throw new AppError(
            400,
            'VALIDATION_ERROR',
            'Select a supported timezone.',
          );
        }
      }
      const dayNames = [
        'monday',
        'tuesday',
        'wednesday',
        'thursday',
        'friday',
        'saturday',
        'sunday',
      ];
      if (
        body.workingDays !== undefined &&
        (!Array.isArray(body.workingDays) ||
          body.workingDays.length < 1 ||
          body.workingDays.length > 7 ||
          new Set(body.workingDays).size !== body.workingDays.length ||
          body.workingDays.some((day) => !dayNames.includes(String(day))))
      ) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Select at least one valid working day.',
        );
      }
      if (!Object.keys(body).length)
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Provide at least one attendance setting.',
        );
      const organizationId = new mongoose.Types.ObjectId(
        context.organizationId,
      );
      if (!context.userId)
        throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in again.');
      const settings = await AttendanceSettingsModel.findOneAndUpdate(
        { organizationId },
        { $set: body, $setOnInsert: { organizationId } },
        {
          new: true,
          upsert: true,
          setDefaultsOnInsert: true,
          runValidators: true,
        },
      )
        .select({
          organizationId: 1,
          timezone: 1,
          schoolStartTime: 1,
          gracePeriodMinutes: 1,
          markingCutoffTime: 1,
          teacherMarkingCutoffEnabled: 1,
          autoMarkUnmarkedAbsent: 1,
          allowAdminOverride: 1,
          workingDays: 1,
        })
        .lean();
      await AuditLogModel.create({
        organizationId,
        actorId: new mongoose.Types.ObjectId(context.userId),
        action: 'ATTENDANCE_SETTINGS_UPDATED',
        entityType: 'AttendanceSettings',
        entityId: String(settings?._id ?? organizationId),
        metadata: { changedFields: Object.keys(body) },
      });
      response.status(200).json({ settings });
    }),
  );

  router.get(
    `${base}/attendance/teacher-assignments`,
    ...protectTeacherAttendance,
    asyncHandler(async (_request, response) => {
      const assignments = await service.listTeacherAssignments(
        organizationContext(response),
      );
      response.status(200).json({ items: assignments });
    }),
  );

  router.get(
    `${base}/attendance/teacher-profile`,
    ...protectTeacherAttendance,
    asyncHandler(async (_request, response) => {
      const context = organizationContext(response);
      if (!context.userId) {
        throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in again.');
      }
      const organizationObjectId = new mongoose.Types.ObjectId(
        context.organizationId,
      );
      const userObjectId = new mongoose.Types.ObjectId(context.userId);
      let matches = await StaffMemberModel.find({
        organizationId: organizationObjectId,
        userId: userObjectId,
        status: 'active',
      })
        .select({
          _id: 1,
          firstName: 1,
          lastName: 1,
          designation: 1,
          department: 1,
          email: 1,
        })
        .limit(2)
        .lean();
      if (matches.length === 0) {
        const user = await AuthUserModel.findById(userObjectId)
          .select({ email: 1 })
          .lean();
        const email =
          typeof user?.email === 'string'
            ? user.email.trim().toLowerCase()
            : '';
        if (email) {
          matches = await StaffMemberModel.find({
            organizationId: organizationObjectId,
            email,
            status: 'active',
            $or: [
              { userId: { $exists: false } },
              { userId: null },
              { userId: userObjectId },
            ],
          })
            .select({
              firstName: 1,
              lastName: 1,
              designation: 1,
              department: 1,
              email: 1,
            })
            .limit(2)
            .lean();
        }
      }
      if (matches.length > 1) {
        throw new AppError(
          409,
          'TEACHER_PROFILE_AMBIGUOUS',
          'More than one active staff profile is linked to this teacher account. Ask the administrator to resolve the duplicate profiles.',
        );
      }
      const profile = matches[0];
      response.status(200).json({
        profile: profile
          ? {
              staffId: String(profile._id),
              firstName: String(profile.firstName),
              lastName: String(profile.lastName),
              displayName: [profile.firstName, profile.lastName]
                .filter(Boolean)
                .join(' '),
              ...(profile.designation
                ? { designation: String(profile.designation) }
                : {}),
              ...(profile.department
                ? { department: String(profile.department) }
                : {}),
              ...(profile.email ? { email: String(profile.email) } : {}),
            }
          : null,
      });
    }),
  );

  // Teachers can only read their own staff attendance; staffId is derived server-side.
  router.get(
    `${base}/attendance/self`,
    ...protectTeacherAttendance,
    asyncHandler(async (request, response) => {
      const query = request.query as Record<string, unknown>;
      const result = await service.getTeacherSelfAttendance(
        organizationContext(response),
        {
          ...(queryValue(query.dateFrom, 'dateFrom')
            ? { dateFrom: queryValue(query.dateFrom, 'dateFrom') }
            : {}),
          ...(queryValue(query.dateTo, 'dateTo')
            ? { dateTo: queryValue(query.dateTo, 'dateTo') }
            : {}),
        },
      );
      response.status(200).json(result);
    }),
  );

  router.post(
    `${base}/attendance/self`,
    ...protectTeacherAttendance,
    csrfProtection,
    asyncHandler(async (request, response) => {
      const body = bodyObject(request.body);
      const status = text(body.status, 'staff attendance status', 20);
      if (!['present', 'absent', 'half-day', 'on-leave'].includes(status)) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Select a valid staff attendance status.',
        );
      }
      const remarks = optionalText(body.remarks, 'remarks');
      const attendance = await service.saveTeacherSelfAttendance(
        organizationContext(response),
        {
          date: text(body.date, 'date', 10),
          status: status as StaffAttendanceStatus,
          ...(remarks ? { remarks } : {}),
        },
      );
      response.status(201).json({ attendance });
    }),
  );

  router.get(
    `${base}/attendance/students/roster`,
    ...protectStudentAttendance,
    asyncHandler(async (request, response) => {
      const query = request.query as Record<string, unknown>;
      const roster = await service.listStudentRoster(
        organizationContext(response),
        {
          classId: queryString(query, 'classId') ?? '',
          sectionId: queryString(query, 'sectionId') ?? '',
          academicYearId: queryString(query, 'academicYearId') ?? '',
          campusId: queryString(query, 'campusId') ?? '',
          date: queryValue(query.date, 'date') ?? '',
        },
      );
      response.status(200).json({ items: roster });
    }),
  );

  router.get(
    `${base}/attendance/students/eligible`,
    ...protectStaffAttendance,
    asyncHandler(async (request, response) => {
      const query = request.query as Record<string, unknown>;
      const items = await service.listEligibleStudents(
        organizationContext(response),
        queryString(query, 'campusId') ?? '',
        queryString(query, 'academicYearId') ?? '',
      );
      response.status(200).json({ items });
    }),
  );

  // Student placement into classes/sections remains a manager action
  router.post(
    `${base}/attendance/students/placements`,
    ...protectStaffAttendance,
    csrfProtection,
    asyncHandler(async (request, response) => {
      const body = bodyObject(request.body);
      const placement = await service.placeStudent(
        organizationContext(response),
        {
          studentId: objectId(body.studentId, 'student'),
          classId: objectId(body.classId, 'class'),
          sectionId: objectId(body.sectionId, 'section'),
          academicYearId: objectId(body.academicYearId, 'academic year'),
          campusId: objectId(body.campusId, 'campus'),
        },
      );
      response.status(201).json({ placement });
    }),
  );

  router.delete(
    `${base}/attendance/students/placements/:studentId`,
    ...protectStaffAttendance,
    csrfProtection,
    asyncHandler(async (request, response) => {
      const body = bodyObject(request.body);
      const result = await service.removeStudentFromSection(
        organizationContext(response),
        {
          studentId: objectId(request.params.studentId, 'student'),
          classId: objectId(body.classId, 'class'),
          sectionId: objectId(body.sectionId, 'section'),
          academicYearId: objectId(body.academicYearId, 'academic year'),
          campusId: objectId(body.campusId, 'campus'),
        },
      );
      response.status(200).json(result);
    }),
  );

  router.post(
    `${base}/attendance/students/placements/bulk`,
    ...protectStaffAttendance,
    csrfProtection,
    asyncHandler(async (request, response) => {
      const body = bodyObject(request.body);
      if (
        !Array.isArray(body.studentIds) ||
        body.studentIds.length === 0 ||
        body.studentIds.length > 500
      ) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Select between 1 and 500 students to add.',
        );
      }
      const studentIds = [
        ...new Set(body.studentIds.map((value) => objectId(value, 'student'))),
      ];
      const context = organizationContext(response);
      const classId = objectId(body.classId, 'class');
      const sectionId = objectId(body.sectionId, 'section');
      const academicYearId = objectId(body.academicYearId, 'academic year');
      const campusId = objectId(body.campusId, 'campus');
      const eligible = await service.listEligibleStudents(
        context,
        campusId,
        academicYearId,
      );
      const eligibleIds = new Set(eligible.map((student) => student.id));
      const added: string[] = [];
      const skipped: string[] = [];
      const failed: Array<{ studentId: string; message: string }> = [];
      for (const studentId of studentIds) {
        if (!eligibleIds.has(studentId)) {
          skipped.push(studentId);
          continue;
        }
        try {
          await service.placeStudent(context, {
            studentId,
            classId,
            sectionId,
            academicYearId,
            campusId,
          });
          added.push(studentId);
        } catch (error) {
          console.error(
            JSON.stringify({
              level: 'error',
              event: 'student.placement.bulk_item_failed',
              requestId: response.locals.requestId,
              studentId,
              errorName: error instanceof Error ? error.name : 'UnknownError',
              errorMessage:
                error instanceof Error ? error.message : String(error),
              databaseCode:
                typeof error === 'object' && error !== null && 'code' in error
                  ? String(error.code)
                  : undefined,
            }),
          );
          failed.push({
            studentId,
            message:
              error instanceof AppError
                ? error.message
                : 'A server error prevented this student from being added. Contact the administrator with the request ID.',
          });
        }
      }
      response.status(201).json({ added, skipped, failed });
    }),
  );

  router.put(
    `${base}/attendance/students/bulk`,
    ...protectStudentAttendance,
    csrfProtection,
    asyncHandler(async (request, response) => {
      const body = bodyObject(request.body);
      if (!Array.isArray(body.records)) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Attendance records are required.',
        );
      }
      const rowErrors: Array<{ row: number; field: string; message: string }> =
        [];
      const records = body.records.map((entry, index) => {
        if (
          typeof entry !== 'object' ||
          entry === null ||
          Array.isArray(entry)
        ) {
          rowErrors.push({
            row: index + 1,
            field: 'record',
            message: 'A student attendance record is required.',
          });
          return null;
        }
        const record = entry as Record<string, unknown>;
        let studentId = '';
        let status: StudentAttendanceStatus = 'present';
        let remarks: string | undefined;
        try {
          studentId = objectId(record.studentId, 'student');
        } catch {
          rowErrors.push({
            row: index + 1,
            field: 'studentId',
            message: 'Select a valid student.',
          });
        }
        if (
          typeof record.status !== 'string' ||
          !['present', 'absent', 'leave', 'late'].includes(record.status)
        ) {
          rowErrors.push({
            row: index + 1,
            field: 'status',
            message: 'Choose Present, Absent, Late, or Leave.',
          });
        } else {
          status = record.status as StudentAttendanceStatus;
        }
        if (
          record.remarks !== undefined &&
          record.remarks !== '' &&
          (typeof record.remarks !== 'string' ||
            record.remarks.trim().length > 500)
        ) {
          rowErrors.push({
            row: index + 1,
            field: 'remarks',
            message: 'Remarks must be 500 characters or fewer.',
          });
        } else if (
          typeof record.remarks === 'string' &&
          record.remarks.trim()
        ) {
          remarks = record.remarks.trim();
        }
        return studentId
          ? { studentId, status, ...(remarks ? { remarks } : {}) }
          : null;
      });
      if (rowErrors.length) {
        throw new AppError(
          400,
          'ATTENDANCE_ROW_VALIDATION_FAILED',
          'Fix the attendance errors listed for the affected rows. No records were saved.',
          { rows: rowErrors },
        );
      }
      const validRecords = records.filter(
        (record): record is NonNullable<typeof record> => record !== null,
      );
      const attendance = await service.saveStudentAttendance(
        organizationContext(response),
        {
          classId: objectId(body.classId, 'class'),
          sectionId: objectId(body.sectionId, 'section'),
          academicYearId: objectId(body.academicYearId, 'academic year'),
          campusId: objectId(body.campusId, 'campus'),
          date: text(body.date, 'date', 10),
          records: validRecords,
        },
      );
      response.status(200).json({ items: attendance });
    }),
  );

  router.get(
    `${base}/attendance/students`,
    ...protectStudentAttendance,
    asyncHandler(async (request, response) => {
      const query = request.query as Record<string, unknown>;
      const dateFrom = queryValue(query.dateFrom, 'dateFrom');
      const dateTo = queryValue(query.dateTo, 'dateTo');
      const studentId = queryString(query, 'studentId');
      const classId = queryString(query, 'classId');
      const sectionId = queryString(query, 'sectionId');
      const campusId = queryString(query, 'campusId');
      const academicYearId = queryString(query, 'academicYearId');
      const items = await service.listStudentAttendance(
        organizationContext(response),
        {
          ...(dateFrom ? { dateFrom } : {}),
          ...(dateTo ? { dateTo } : {}),
          ...(studentId ? { studentId } : {}),
          ...(classId ? { classId } : {}),
          ...(sectionId ? { sectionId } : {}),
          ...(campusId ? { campusId } : {}),
          ...(academicYearId ? { academicYearId } : {}),
        },
      );
      response.status(200).json({ items });
    }),
  );

  // Staff Attendance stays protected for managers only
  router.post(
    `${base}/attendance/staff`,
    ...protectStaffAttendance,
    csrfProtection,
    asyncHandler(async (request, response) => {
      const body = bodyObject(request.body);
      const status = text(body.status, 'staff attendance status', 20);
      if (!['present', 'absent', 'half-day', 'on-leave'].includes(status)) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Select a valid staff attendance status.',
        );
      }
      const remarks = optionalText(body.remarks, 'remarks');
      const record = await service.saveStaffAttendance(
        organizationContext(response),
        {
          staffId: objectId(body.staffId, 'staff member'),
          date: text(body.date, 'date', 10),
          status: status as StaffAttendanceStatus,
          ...(remarks ? { remarks } : {}),
        },
      );
      response.status(200).json({ attendance: record });
    }),
  );

  router.get(
    `${base}/attendance/staff`,
    ...protectStaffAttendance,
    asyncHandler(async (request, response) => {
      const query = request.query as Record<string, unknown>;
      const dateFrom = queryValue(query.dateFrom, 'dateFrom');
      const dateTo = queryValue(query.dateTo, 'dateTo');
      const staffId = queryString(query, 'staffId');
      const campusId = queryString(query, 'campusId');
      const items = await service.listStaffAttendance(
        organizationContext(response),
        {
          ...(dateFrom ? { dateFrom } : {}),
          ...(dateTo ? { dateTo } : {}),
          ...(staffId ? { staffId } : {}),
          ...(campusId ? { campusId } : {}),
        },
      );
      response.status(200).json({ items });
    }),
  );

  return router;
}

export const attendanceRouter = createAttendanceRouter();
