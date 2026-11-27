import mongoose, { Types } from 'mongoose';
import { AppError } from '../../errors/app-error.js';
import {
  AdmissionApplicationModel,
  AdmissionInquiryModel,
  EnrollmentModel,
  PeopleSequenceModel,
  GuardianModel,
  StaffMemberModel,
  StudentGuardianLinkModel,
  StudentModel,
} from './people.model.js';
import type {
  ApplicationInput,
  ApplicationRecord,
  ApplicationStatus,
  EnrollmentRecord,
  GuardianInput,
  GuardianLinkInput,
  GuardianLinkRecord,
  GuardianRecord,
  InquiryInput,
  InquiryRecord,
  QuerySummary,
  StaffInput,
  StaffRecord,
  StudentImportExistingMatch,
  StudentImportMatchCandidate,
  StudentInput,
  StudentListQuery,
  StudentRecord,
} from './people.types.js';
import { CampusModel } from '../tenancy/tenancy.model.js';
import { AcademicClassModel, AcademicSectionModel, AcademicYearModel } from '../academics/academics.model.js';
import { StudentSectionPlacementModel } from '../attendance/attendance.model.js';

function idObject(id: string): Types.ObjectId {
  return new Types.ObjectId(id);
}

function normalizePagination(
  page = 1,
  pageSize = 20,
): { page: number; pageSize: number } {
  const safePage = Math.max(1, Number(page) || 1);
  const safePageSize = Math.min(100, Math.max(1, Number(pageSize) || 20));
  return { page: safePage, pageSize: safePageSize };
}

function normalizeFilterValue(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  return value.trim() || undefined;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function convertGuardianArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item));
}

function studentDocumentInput(
  organizationId: string,
  input: StudentInput,
  sourceApplicationId?: string,
) {
  return {
    organizationId: idObject(organizationId),
    firstName: input.firstName,
    lastName: input.lastName,
    preferredName: input.preferredName,
    registrationNumber: input.registrationNumber,
    fatherName: input.fatherName,
    motherName: input.motherName,
    parentMobile: input.parentMobile,
    nationality: input.nationality,
    religion: input.religion,
    birthPlace: input.birthPlace,
    nationalId: input.nationalId,
    specialNeeds: input.specialNeeds,
    photoUrl: input.photoUrl,
    dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : null,
    gender: input.gender,
    status: input.status ?? 'active',
    contactEmail: input.contactEmail,
    phone: input.phone,
    address: input.address,
    emergencyContact: input.emergencyContact,
    academicHistory: input.academicHistory,
    campusId: input.campusId ? idObject(input.campusId) : null,
    ...(sourceApplicationId
      ? { sourceApplicationId: idObject(sourceApplicationId) }
      : {}),
  };
}

export class MongoPeopleRepository {
  async listStudents(
    query: StudentListQuery,
  ): Promise<QuerySummary<StudentRecord>> {
    const { page, pageSize } = normalizePagination(query.page, query.pageSize);
    const search = normalizeFilterValue(query.search);
    const filters: Record<string, unknown> = {
      organizationId: idObject(query.organizationId),
    };
    const campusIds =
      query.campusIds && query.campusIds.length > 0
        ? query.campusIds
        : query.campusId
          ? [query.campusId]
          : [];
    if (campusIds.length === 1) filters.campusId = idObject(campusIds[0]);
    if (campusIds.length > 1)
      filters.campusId = { $in: campusIds.map((id) => idObject(id)) };
    if (query.status) filters.status = query.status;
    if (query.classId || query.sectionId) {
      const placementFilter: Record<string, unknown> = {
        organizationId: idObject(query.organizationId),
        status: 'active',
      };
      if (query.classId) placementFilter.classId = idObject(query.classId);
      if (query.sectionId)
        placementFilter.sectionId = idObject(query.sectionId);
      const placedStudentIds = await StudentSectionPlacementModel.distinct(
        'studentId',
        placementFilter,
      );
      filters._id = { $in: placedStudentIds };
    }
    if (search) {
      filters.$or = [
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { preferredName: { $regex: search, $options: 'i' } },
        { contactEmail: { $regex: search, $options: 'i' } },
        { registrationNumber: { $regex: search, $options: 'i' } },
        { fatherName: { $regex: search, $options: 'i' } },
        { motherName: { $regex: search, $options: 'i' } },
        { parentMobile: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } },
      ];
    }

    const [items, total] = await Promise.all([
      StudentModel.find(filters)
        .sort({ lastName: 1, firstName: 1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .lean(),
      StudentModel.countDocuments(filters),
    ]);

    return {
      items: items.map((record) => ({
        id: String(record._id),
        organizationId: String(record.organizationId),
        campusId: record.campusId ? String(record.campusId) : undefined,
        firstName: String(record.firstName),
        lastName: String(record.lastName),
        preferredName: record.preferredName
          ? String(record.preferredName)
          : undefined,
        registrationNumber: record.registrationNumber
          ? String(record.registrationNumber)
          : undefined,
        photoUrl: record.photoUrl ? String(record.photoUrl) : undefined,
        fatherName: record.fatherName ? String(record.fatherName) : undefined,
        motherName: record.motherName ? String(record.motherName) : undefined,
        parentMobile: record.parentMobile
          ? String(record.parentMobile)
          : undefined,
        nationality: record.nationality
          ? String(record.nationality)
          : undefined,
        religion: record.religion ? String(record.religion) : undefined,
        birthPlace: record.birthPlace ? String(record.birthPlace) : undefined,
        nationalId: record.nationalId ? String(record.nationalId) : undefined,
        specialNeeds: record.specialNeeds
          ? String(record.specialNeeds)
          : undefined,
        dateOfBirth: record.dateOfBirth
          ? new Date(record.dateOfBirth).toISOString()
          : undefined,
        gender: record.gender ? String(record.gender) : undefined,
        status: (record.status as StudentRecord['status']) ?? 'active',
        contactEmail: record.contactEmail
          ? String(record.contactEmail)
          : undefined,
        phone: record.phone ? String(record.phone) : undefined,
        address: record.address
          ? (record.address as StudentRecord['address'])
          : undefined,
        emergencyContact: record.emergencyContact
          ? (record.emergencyContact as StudentRecord['emergencyContact'])
          : undefined,
        academicHistory: Array.isArray(record.academicHistory)
          ? (record.academicHistory as StudentRecord['academicHistory'])
          : undefined,
        guardianIds: convertGuardianArray(record.guardianIds),
        createdAt: new Date(record.createdAt).toISOString(),
        updatedAt: new Date(record.updatedAt).toISOString(),
      })),
      total,
      page,
      pageSize,
    };
  }

  async getStudent(
    organizationId: string,
    studentId: string,
  ): Promise<StudentRecord | null> {
    const record = await StudentModel.findOne({
      _id: idObject(studentId),
      organizationId: idObject(organizationId),
    }).lean();
    if (!record) return null;
    return {
      id: String(record._id),
      organizationId: String(record.organizationId),
      campusId: record.campusId ? String(record.campusId) : undefined,
      firstName: String(record.firstName),
      lastName: String(record.lastName),
      preferredName: record.preferredName
        ? String(record.preferredName)
        : undefined,
      registrationNumber: record.registrationNumber
        ? String(record.registrationNumber)
        : undefined,
      photoUrl: record.photoUrl ? String(record.photoUrl) : undefined,
      fatherName: record.fatherName ? String(record.fatherName) : undefined,
      motherName: record.motherName ? String(record.motherName) : undefined,
      parentMobile: record.parentMobile
        ? String(record.parentMobile)
        : undefined,
      nationality: record.nationality ? String(record.nationality) : undefined,
      religion: record.religion ? String(record.religion) : undefined,
      birthPlace: record.birthPlace ? String(record.birthPlace) : undefined,
      nationalId: record.nationalId ? String(record.nationalId) : undefined,
      specialNeeds: record.specialNeeds
        ? String(record.specialNeeds)
        : undefined,
      dateOfBirth: record.dateOfBirth
        ? new Date(record.dateOfBirth).toISOString()
        : undefined,
      gender: record.gender ? String(record.gender) : undefined,
      status: (record.status as StudentRecord['status']) ?? 'active',
      contactEmail: record.contactEmail
        ? String(record.contactEmail)
        : undefined,
      phone: record.phone ? String(record.phone) : undefined,
      address: record.address
        ? (record.address as StudentRecord['address'])
        : undefined,
      emergencyContact: record.emergencyContact
        ? (record.emergencyContact as StudentRecord['emergencyContact'])
        : undefined,
      academicHistory: Array.isArray(record.academicHistory)
        ? (record.academicHistory as StudentRecord['academicHistory'])
        : undefined,
      guardianIds: convertGuardianArray(record.guardianIds),
      createdAt: new Date(record.createdAt).toISOString(),
      updatedAt: new Date(record.updatedAt).toISOString(),
    };
  }

  async createStudent(
    organizationId: string,
    input: StudentInput,
  ): Promise<StudentRecord> {
    const record = await StudentModel.create(
      studentDocumentInput(organizationId, input),
    );
    return this.getStudent(
      organizationId,
      String(record._id),
    ) as Promise<StudentRecord>;
  }

  async createStudentWithGuardian(
    organizationId: string,
    input: StudentInput,
    guardianInput: import('./people.types.js').StudentImportGuardianInput,
    relationship: import('./people.types.js').GuardianRelationshipType,
  ): Promise<{
    student: StudentRecord;
    guardian: GuardianRecord;
    guardianCreated: boolean;
  }> {
    const session = await mongoose.startSession();
    let studentId: Types.ObjectId | undefined;
    let guardianId: Types.ObjectId | undefined;
    let guardianCreated = false;
    try {
      await session.withTransaction(async () => {
        const [student] = await StudentModel.create(
          [studentDocumentInput(organizationId, input)],
          { session },
        );
        if (!student)
          throw new AppError(
            500,
            'STUDENT_CREATE_FAILED',
            'Student could not be created.',
          );
        studentId = student._id;

        const normalizedPhone = guardianInput.phone?.replace(/\D/g, '');
        const normalizedEmail = guardianInput.email?.trim().toLowerCase();
        const phonePattern = normalizedPhone
          ? new RegExp(`^${normalizedPhone.split('').join('[^0-9]*')}$`)
          : undefined;
        const identityMatches = [
          ...(phonePattern ? [{ phone: phonePattern }] : []),
          ...(normalizedEmail ? [{ email: normalizedEmail }] : []),
        ];
        const matchedGuardians = identityMatches.length
          ? await GuardianModel.find({
              organizationId: idObject(organizationId),
              $or: identityMatches,
            }).session(session)
          : [];
        const uniqueMatches = new Map(
          matchedGuardians.map((record) => [String(record._id), record]),
        );
        if (uniqueMatches.size > 1) {
          throw new AppError(
            409,
            'GUARDIAN_IDENTITY_CONFLICT',
            'Guardian phone and email match different existing records. Review guardian details before importing.',
          );
        }
        let guardian = [...uniqueMatches.values()][0] ?? null;
        if (guardian) {
          const sameName =
            String(guardian.firstName).trim().toLocaleLowerCase() ===
              guardianInput.firstName.trim().toLocaleLowerCase() &&
            String(guardian.lastName).trim().toLocaleLowerCase() ===
              guardianInput.lastName.trim().toLocaleLowerCase();
          const phoneConflict =
            normalizedPhone &&
            guardian.phone &&
            String(guardian.phone).replace(/\D/g, '') !== normalizedPhone;
          const emailConflict =
            normalizedEmail &&
            guardian.email &&
            String(guardian.email).trim().toLowerCase() !== normalizedEmail;
          if (!sameName || phoneConflict || emailConflict) {
            throw new AppError(
              409,
              'GUARDIAN_DETAILS_CONFLICT',
              'Guardian contact details match an existing record with different identity details. Review the row before importing.',
            );
          }
          const updates: Record<string, unknown> = {};
          if (normalizedPhone && !guardian.phone)
            updates.phone = normalizedPhone;
          if (normalizedEmail && !guardian.email)
            updates.email = normalizedEmail;
          if (guardianInput.address && !guardian.address) {
            updates.address = guardianInput.address;
          }
          if (Object.keys(updates).length > 0) {
            guardian = await GuardianModel.findOneAndUpdate(
              { _id: guardian._id, organizationId: idObject(organizationId) },
              { $set: updates },
              { new: true, session },
            );
          }
        } else {
          const [createdGuardian] = await GuardianModel.create(
            [
              {
                organizationId: idObject(organizationId),
                firstName: guardianInput.firstName,
                lastName: guardianInput.lastName,
                relationship,
                phone: normalizedPhone,
                email: normalizedEmail,
                communicationPreference:
                  guardianInput.communicationPreference ?? 'email',
                address: guardianInput.address,
              },
            ],
            { session },
          );
          guardian = createdGuardian ?? null;
          guardianCreated = Boolean(createdGuardian);
        }
        if (!guardian)
          throw new AppError(
            500,
            'GUARDIAN_CREATE_FAILED',
            'Guardian could not be created or matched.',
          );
        guardianId = guardian._id;

        await StudentGuardianLinkModel.create(
          [
            {
              organizationId: idObject(organizationId),
              studentId: student._id,
              guardianId: guardian._id,
              relationship,
              isPrimary: true,
            },
          ],
          { session },
        );
        await StudentModel.updateOne(
          { _id: student._id, organizationId: idObject(organizationId) },
          { $addToSet: { guardianIds: guardian._id } },
          { session },
        );
      });
    } finally {
      await session.endSession();
    }
    if (!studentId || !guardianId)
      throw new AppError(
        500,
        'STUDENT_IMPORT_FAILED',
        'Student and guardian could not be created.',
      );
    const [student, guardian] = await Promise.all([
      this.getStudent(organizationId, String(studentId)),
      this.getGuardian(organizationId, String(guardianId)),
    ]);
    if (!student || !guardian)
      throw new AppError(
        500,
        'STUDENT_IMPORT_FAILED',
        'Imported records could not be loaded.',
      );
    return { student, guardian, guardianCreated };
  }

  async findStudentImportDuplicates(
    organizationId: string,
    candidates: StudentImportMatchCandidate[],
  ): Promise<StudentImportExistingMatch[]> {
    const matchingClauses: Record<string, unknown>[] = [];
    for (const candidate of candidates) {
      const nameMatch = {
        firstName: {
          $regex: `^${escapeRegex(candidate.firstName.trim())}$`,
          $options: 'i',
        },
        lastName: {
          $regex: `^${escapeRegex(candidate.lastName.trim())}$`,
          $options: 'i',
        },
      };
      if (candidate.dateOfBirth) {
        matchingClauses.push({
          ...nameMatch,
          dateOfBirth: new Date(`${candidate.dateOfBirth}T00:00:00.000Z`),
        });
        if (candidate.phone) {
          // Match a reliable phone only when the existing DOB is missing, not contradictory.
          matchingClauses.push({
            ...nameMatch,
            dateOfBirth: null,
            phone: candidate.phone.trim(),
          });
        }
      } else if (candidate.phone) {
        matchingClauses.push({ ...nameMatch, phone: candidate.phone.trim() });
      } else {
        // No stable identifier is available, so flag exact-name matches for review.
        matchingClauses.push(nameMatch);
      }
    }
    if (matchingClauses.length === 0) return [];

    const found = new Map<string, StudentImportExistingMatch>();
    // Chunk large imports so one preview cannot create an unbounded Mongo query.
    for (let start = 0; start < matchingClauses.length; start += 100) {
      const records = await StudentModel.find({
        organizationId: idObject(organizationId),
        $or: matchingClauses.slice(start, start + 100),
      })
        .select('firstName lastName dateOfBirth phone')
        .lean();
      for (const record of records) {
        const id = String(record._id);
        found.set(id, {
          id,
          firstName: String(record.firstName),
          lastName: String(record.lastName),
          dateOfBirth: record.dateOfBirth
            ? new Date(record.dateOfBirth).toISOString().slice(0, 10)
            : undefined,
          phone: record.phone ? String(record.phone) : undefined,
        });
      }
    }
    return [...found.values()];
  }

  async campusBelongsToOrganization(
    organizationId: string,
    campusId: string,
  ): Promise<boolean> {
    return Boolean(
      await CampusModel.exists({
        _id: idObject(campusId),
        organizationId: idObject(organizationId),
      }),
    );
  }

  async updateStudent(
    organizationId: string,
    studentId: string,
    changes: Partial<StudentInput>,
  ): Promise<StudentRecord | null> {
    const update: Record<string, unknown> = { ...changes };
    if (changes.dateOfBirth !== undefined)
      update.dateOfBirth = changes.dateOfBirth
        ? new Date(changes.dateOfBirth)
        : null;
    if (changes.campusId !== undefined)
      update.campusId = changes.campusId ? idObject(changes.campusId) : null;
    const record = await StudentModel.findOneAndUpdate(
      { _id: idObject(studentId), organizationId: idObject(organizationId) },
      { $set: update },
      { new: true, runValidators: true },
    ).lean();
    if (!record) return null;
    return {
      id: String(record._id),
      organizationId: String(record.organizationId),
      campusId: record.campusId ? String(record.campusId) : undefined,
      firstName: String(record.firstName),
      lastName: String(record.lastName),
      preferredName: record.preferredName
        ? String(record.preferredName)
        : undefined,
      dateOfBirth: record.dateOfBirth
        ? new Date(record.dateOfBirth).toISOString()
        : undefined,
      gender: record.gender ? String(record.gender) : undefined,
      status: (record.status as StudentRecord['status']) ?? 'active',
      contactEmail: record.contactEmail
        ? String(record.contactEmail)
        : undefined,
      phone: record.phone ? String(record.phone) : undefined,
      address: record.address
        ? (record.address as StudentRecord['address'])
        : undefined,
      emergencyContact: record.emergencyContact
        ? (record.emergencyContact as StudentRecord['emergencyContact'])
        : undefined,
      academicHistory: Array.isArray(record.academicHistory)
        ? (record.academicHistory as StudentRecord['academicHistory'])
        : undefined,
      guardianIds: convertGuardianArray(record.guardianIds),
      createdAt: new Date(record.createdAt).toISOString(),
      updatedAt: new Date(record.updatedAt).toISOString(),
    };
  }

  async listGuardians(
    organizationId: string,
    query?: {
      search?: string;
      page?: number;
      pageSize?: number;
      guardianIds?: string[];
    },
  ): Promise<QuerySummary<GuardianRecord>> {
    const { page, pageSize } = normalizePagination(
      query?.page,
      query?.pageSize ?? 20,
    );
    const search = normalizeFilterValue(query?.search);
    const filters: Record<string, unknown> = {
      organizationId: idObject(organizationId),
    };
    if (query?.guardianIds) {
      filters._id = { $in: query.guardianIds.map(idObject) };
    }
    if (search) {
      filters.$and = search.split(/\s+/).map((term) => {
        const safeTerm = escapeRegex(term);
        return {
          $or: [
            { firstName: { $regex: safeTerm, $options: 'i' } },
            { lastName: { $regex: safeTerm, $options: 'i' } },
            { email: { $regex: safeTerm, $options: 'i' } },
          ],
        };
      });
    }
    const [items, total] = await Promise.all([
      GuardianModel.find(filters)
        .sort({ lastName: 1, firstName: 1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .lean(),
      GuardianModel.countDocuments(filters),
    ]);
    const studentCounts = items.length
      ? await StudentGuardianLinkModel.aggregate<{
          _id: Types.ObjectId;
          count: number;
        }>([
          {
            $match: {
              organizationId: idObject(organizationId),
              guardianId: { $in: items.map((record) => record._id) },
            },
          },
          { $group: { _id: '$guardianId', count: { $sum: 1 } } },
        ])
      : [];
    const studentCountByGuardian = new Map(
      studentCounts.map((entry) => [String(entry._id), entry.count]),
    );
    return {
      items: items.map((record) => ({
        id: String(record._id),
        studentCount: studentCountByGuardian.get(String(record._id)) ?? 0,
        organizationId: String(record.organizationId),
        firstName: String(record.firstName),
        lastName: String(record.lastName),
        relationship: record.relationship as GuardianRecord['relationship'],
        phone: record.phone ? String(record.phone) : undefined,
        email: record.email ? String(record.email) : undefined,
        communicationPreference:
          record.communicationPreference as GuardianRecord['communicationPreference'],
        address: record.address
          ? (record.address as GuardianRecord['address'])
          : undefined,
        createdAt: new Date(record.createdAt).toISOString(),
        updatedAt: new Date(record.updatedAt).toISOString(),
      })),
      total,
      page,
      pageSize,
    };
  }

  async getGuardian(
    organizationId: string,
    guardianId: string,
  ): Promise<GuardianRecord | null> {
    const record = await GuardianModel.findOne({
      _id: idObject(guardianId),
      organizationId: idObject(organizationId),
    }).lean();
    if (!record) return null;
    return {
      id: String(record._id),
      organizationId: String(record.organizationId),
      firstName: String(record.firstName),
      lastName: String(record.lastName),
      relationship: record.relationship as GuardianRecord['relationship'],
      phone: record.phone ? String(record.phone) : undefined,
      email: record.email ? String(record.email) : undefined,
      communicationPreference:
        record.communicationPreference as GuardianRecord['communicationPreference'],
      address: record.address
        ? (record.address as GuardianRecord['address'])
        : undefined,
      createdAt: new Date(record.createdAt).toISOString(),
      updatedAt: new Date(record.updatedAt).toISOString(),
    };
  }

  async createGuardian(
    organizationId: string,
    input: GuardianInput,
  ): Promise<GuardianRecord> {
    const record = await GuardianModel.create({
      organizationId: idObject(organizationId),
      firstName: input.firstName,
      lastName: input.lastName,
      relationship: input.relationship ?? 'guardian',
      phone: input.phone,
      email: input.email,
      communicationPreference: input.communicationPreference ?? 'email',
      address: input.address,
    });
    return {
      id: String(record._id),
      organizationId: String(record.organizationId),
      firstName: String(record.firstName),
      lastName: String(record.lastName),
      relationship: record.relationship as GuardianRecord['relationship'],
      phone: record.phone ? String(record.phone) : undefined,
      email: record.email ? String(record.email) : undefined,
      communicationPreference:
        record.communicationPreference as GuardianRecord['communicationPreference'],
      address: record.address
        ? (record.address as GuardianRecord['address'])
        : undefined,
      createdAt: new Date(record.createdAt).toISOString(),
      updatedAt: new Date(record.updatedAt).toISOString(),
    };
  }

  async updateGuardian(
    organizationId: string,
    guardianId: string,
    changes: Partial<GuardianInput>,
  ): Promise<GuardianRecord | null> {
    const record = await GuardianModel.findOneAndUpdate(
      { _id: idObject(guardianId), organizationId: idObject(organizationId) },
      { $set: changes },
      { new: true, runValidators: true },
    ).lean();
    if (!record) return null;
    return {
      id: String(record._id),
      organizationId: String(record.organizationId),
      firstName: String(record.firstName),
      lastName: String(record.lastName),
      relationship: record.relationship as GuardianRecord['relationship'],
      phone: record.phone ? String(record.phone) : undefined,
      email: record.email ? String(record.email) : undefined,
      communicationPreference:
        record.communicationPreference as GuardianRecord['communicationPreference'],
      address: record.address
        ? (record.address as GuardianRecord['address'])
        : undefined,
      createdAt: new Date(record.createdAt).toISOString(),
      updatedAt: new Date(record.updatedAt).toISOString(),
    };
  }

  async createGuardianWithLink(
    organizationId: string,
    input: GuardianInput,
    link: Omit<GuardianLinkInput, 'guardianId'>,
  ): Promise<GuardianRecord> {
    const session = await mongoose.startSession();
    let guardianId: Types.ObjectId | undefined;
    try {
      await session.withTransaction(async () => {
        const student = await StudentModel.findOne({
          _id: idObject(link.studentId),
          organizationId: idObject(organizationId),
        })
          .session(session)
          .lean();
        if (!student)
          throw new AppError(404, 'STUDENT_NOT_FOUND', 'Student not found.');

        const [guardian] = await GuardianModel.create(
          [
            {
              organizationId: idObject(organizationId),
              firstName: input.firstName,
              lastName: input.lastName,
              relationship: input.relationship ?? 'guardian',
              phone: input.phone,
              email: input.email,
              communicationPreference: input.communicationPreference ?? 'email',
              address: input.address,
            },
          ],
          { session },
        );
        if (!guardian)
          throw new AppError(
            500,
            'GUARDIAN_CREATE_FAILED',
            'Guardian could not be created.',
          );
        guardianId = guardian._id;

        await StudentGuardianLinkModel.create(
          [
            {
              organizationId: idObject(organizationId),
              studentId: idObject(link.studentId),
              guardianId,
              relationship: link.relationship,
              isPrimary: Boolean(link.isPrimary),
            },
          ],
          { session },
        );
        await StudentModel.updateOne(
          {
            _id: idObject(link.studentId),
            organizationId: idObject(organizationId),
          },
          { $addToSet: { guardianIds: guardianId } },
          { session },
        );
      });
    } finally {
      await session.endSession();
    }

    if (!guardianId)
      throw new AppError(
        500,
        'GUARDIAN_CREATE_FAILED',
        'Guardian could not be created.',
      );
    const guardian = await this.getGuardian(organizationId, String(guardianId));
    if (!guardian)
      throw new AppError(404, 'GUARDIAN_NOT_FOUND', 'Guardian not found.');
    return guardian;
  }

  async linkGuardianToStudent(
    organizationId: string,
    input: GuardianLinkInput,
  ): Promise<GuardianLinkRecord> {
    const session = await mongoose.startSession();
    let record: GuardianLinkRecord | undefined;
    try {
      await session.withTransaction(async () => {
        const student = await StudentModel.findOne({
          _id: idObject(input.studentId),
          organizationId: idObject(organizationId),
        })
          .session(session)
          .lean();
        if (!student)
          throw new AppError(404, 'STUDENT_NOT_FOUND', 'Student not found.');
        const guardian = await GuardianModel.findOne({
          _id: idObject(input.guardianId),
          organizationId: idObject(organizationId),
        })
          .session(session)
          .lean();
        if (!guardian)
          throw new AppError(404, 'GUARDIAN_NOT_FOUND', 'Guardian not found.');

        const linkRecord = await StudentGuardianLinkModel.findOneAndUpdate(
          {
            organizationId: idObject(organizationId),
            studentId: idObject(input.studentId),
            guardianId: idObject(input.guardianId),
          },
          {
            $set: {
              relationship: input.relationship,
              isPrimary: Boolean(input.isPrimary),
            },
          },
          {
            new: true,
            upsert: true,
            runValidators: true,
            session,
          },
        ).lean();
        if (!linkRecord)
          throw new AppError(
            500,
            'GUARDIAN_LINK_FAILED',
            'Guardian relationship could not be saved.',
          );

        await StudentModel.updateOne(
          {
            _id: idObject(input.studentId),
            organizationId: idObject(organizationId),
          },
          { $addToSet: { guardianIds: idObject(input.guardianId) } },
          { session },
        );
        record = {
          id: String(linkRecord._id),
          organizationId: String(linkRecord.organizationId),
          studentId: String(linkRecord.studentId),
          guardianId: String(linkRecord.guardianId),
          relationship:
            linkRecord.relationship as GuardianLinkRecord['relationship'],
          isPrimary: Boolean(linkRecord.isPrimary),
          createdAt: new Date(linkRecord.createdAt).toISOString(),
          updatedAt: new Date(linkRecord.updatedAt).toISOString(),
        };
      });
    } finally {
      await session.endSession();
    }
    if (!record)
      throw new AppError(
        500,
        'GUARDIAN_LINK_FAILED',
        'Guardian relationship could not be saved.',
      );

    return {
      ...record,
    };
  }

  async listGuardianLinks(
    organizationId: string,
    studentId?: string,
    guardianId?: string,
    campusIds?: string[],
  ): Promise<GuardianLinkRecord[]> {
    if (campusIds && campusIds.length === 0) return [];
    const filters: Record<string, unknown> = {
      organizationId: idObject(organizationId),
    };
    if (studentId) filters.studentId = idObject(studentId);
    if (guardianId) filters.guardianId = idObject(guardianId);
    if (campusIds) {
      const students = await StudentModel.find({
        organizationId: idObject(organizationId),
        campusId: { $in: campusIds.map(idObject) },
      })
        .select({ _id: 1 })
        .lean();
      if (students.length === 0) return [];
      const scopedStudentIds = students.map((student) => String(student._id));
      if (studentId && !scopedStudentIds.includes(studentId)) return [];
      if (!studentId)
        filters.studentId = { $in: students.map((student) => student._id) };
    }
    const records = await StudentGuardianLinkModel.find(filters).lean();
    return records.map((record) => ({
      id: String(record._id),
      organizationId: String(record.organizationId),
      studentId: String(record.studentId),
      guardianId: String(record.guardianId),
      relationship: record.relationship as GuardianLinkRecord['relationship'],
      isPrimary: Boolean(record.isPrimary),
      createdAt: new Date(record.createdAt).toISOString(),
      updatedAt: new Date(record.updatedAt).toISOString(),
    }));
  }

  async unlinkGuardianFromStudent(
    organizationId: string,
    studentId: string,
    guardianId: string,
  ): Promise<boolean> {
    const session = await mongoose.startSession();
    let removed = false;
    try {
      await session.withTransaction(async () => {
        const result = await StudentGuardianLinkModel.deleteOne(
          {
            organizationId: idObject(organizationId),
            studentId: idObject(studentId),
            guardianId: idObject(guardianId),
          },
          { session },
        );
        removed = result.deletedCount > 0;
        if (removed) {
          await StudentModel.updateOne(
            {
              _id: idObject(studentId),
              organizationId: idObject(organizationId),
            },
            { $pull: { guardianIds: idObject(guardianId) } },
            { session },
          );
        }
      });
    } finally {
      await session.endSession();
    }
    return removed;
  }

  async listStaff(
    organizationId: string,
    query?: {
      status?: string;
      department?: string;
      staffType?: 'teacher' | 'other_staff';
      campusId?: string;
      search?: string;
      campusIds?: string[];
      page?: number;
      pageSize?: number;
    },
  ): Promise<QuerySummary<StaffRecord>> {
    const { page, pageSize } = normalizePagination(
      query?.page,
      query?.pageSize ?? 20,
    );
    const filters: Record<string, unknown> = {
      organizationId: idObject(organizationId),
    };
    if (query?.status) filters.status = query.status;
    if (query?.staffType) filters.staffType = query.staffType;
    if (query?.department)
      filters.department = {
        $regex: escapeRegex(query.department),
        $options: 'i',
      };
    if (query?.campusId) filters.campusId = idObject(query.campusId);
    if (query?.campusIds && query.campusIds.length > 0) {
      filters.campusId = { $in: query.campusIds.map((id) => idObject(id)) };
    }
    const search = normalizeFilterValue(query?.search);
    if (search) {
      const fields = [
        'firstName',
        'lastName',
        'email',
        'employeeCode',
        'department',
        'designation',
        'role',
      ];
      filters.$and = search
        .split(/\s+/)
        .filter(Boolean)
        .map((term) => ({
          $or: fields.map((field) => ({
            [field]: { $regex: escapeRegex(term), $options: 'i' },
          })),
        }));
    }
    const [items, total] = await Promise.all([
      StaffMemberModel.find(filters)
        .sort({ lastName: 1, firstName: 1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .lean(),
      StaffMemberModel.countDocuments(filters),
    ]);
    return {
      items: items.map((record) => ({
        id: String(record._id),
        organizationId: String(record.organizationId),
        campusId: record.campusId ? String(record.campusId) : undefined,
        firstName: String(record.firstName),
        lastName: String(record.lastName),
        employeeCode: record.employeeCode
          ? String(record.employeeCode)
          : undefined,
        staffType:
          (record.staffType as StaffRecord['staffType']) ?? 'other_staff',
        department: record.department ? String(record.department) : undefined,
        designation: record.designation
          ? String(record.designation)
          : record.role
            ? String(record.role)
            : undefined,
        qualification: record.qualification
          ? String(record.qualification)
          : undefined,
        qualifications: Array.isArray(record.qualifications)
          ? record.qualifications.map(String)
          : undefined,
        subjects: Array.isArray(record.subjects)
          ? record.subjects.map(String)
          : undefined,
        dateOfBirth: record.dateOfBirth
          ? new Date(record.dateOfBirth).toISOString()
          : undefined,
        gender: record.gender ? String(record.gender) : undefined,
        status: (record.status as StaffRecord['status']) ?? 'active',
        role: record.role ? String(record.role) : undefined,
        email: record.email ? String(record.email) : undefined,
        phone: record.phone ? String(record.phone) : undefined,
        createdAt: new Date(record.createdAt).toISOString(),
        updatedAt: new Date(record.updatedAt).toISOString(),
      })),
      total,
      page,
      pageSize,
    };
  }

  async getStaff(
    organizationId: string,
    staffId: string,
  ): Promise<StaffRecord | null> {
    const record = await StaffMemberModel.findOne({
      _id: idObject(staffId),
      organizationId: idObject(organizationId),
    }).lean();
    if (!record) return null;
    return {
      id: String(record._id),
      organizationId: String(record.organizationId),
      campusId: record.campusId ? String(record.campusId) : undefined,
      firstName: String(record.firstName),
      lastName: String(record.lastName),
      employeeCode: record.employeeCode
        ? String(record.employeeCode)
        : undefined,
      staffType:
        (record.staffType as StaffRecord['staffType']) ?? 'other_staff',
      department: record.department ? String(record.department) : undefined,
      designation: record.designation
        ? String(record.designation)
        : record.role
          ? String(record.role)
          : undefined,
      qualification: record.qualification
        ? String(record.qualification)
        : undefined,
      qualifications: Array.isArray(record.qualifications)
        ? record.qualifications.map(String)
        : undefined,
      subjects: Array.isArray(record.subjects)
        ? record.subjects.map(String)
        : undefined,
      dateOfBirth: record.dateOfBirth
        ? new Date(record.dateOfBirth).toISOString()
        : undefined,
      gender: record.gender ? String(record.gender) : undefined,
      status: (record.status as StaffRecord['status']) ?? 'active',
      role: record.role ? String(record.role) : undefined,
      email: record.email ? String(record.email) : undefined,
      phone: record.phone ? String(record.phone) : undefined,
      createdAt: new Date(record.createdAt).toISOString(),
      updatedAt: new Date(record.updatedAt).toISOString(),
    };
  }

  async createStaff(
    organizationId: string,
    input: StaffInput,
  ): Promise<StaffRecord> {
    const duplicateMatchers: Record<string, unknown>[] = [];
    if (input.employeeCode?.trim()) {
      duplicateMatchers.push({
        employeeCode: {
          $regex: '^' + escapeRegex(input.employeeCode.trim()) + '$',
          $options: 'i',
        },
      });
    }
    if (input.email?.trim()) {
      duplicateMatchers.push({
        email: {
          $regex: '^' + escapeRegex(input.email.trim()) + '$',
          $options: 'i',
        },
      });
    }
    if (duplicateMatchers.length) {
      const duplicate = await StaffMemberModel.exists({
        organizationId: idObject(organizationId),
        $or: duplicateMatchers,
      });
      if (duplicate) {
        throw new AppError(
          409,
          'STAFF_DUPLICATE',
          'A staff member with this employee code or email already exists in this organization.',
        );
      }
    }
    if (
      input.campusId &&
      !(await CampusModel.exists({
        _id: idObject(input.campusId),
        organizationId: idObject(organizationId),
      }))
    ) {
      throw new AppError(404, 'CAMPUS_NOT_FOUND', 'Campus not found.');
    }
    const record = await StaffMemberModel.create({
      organizationId: idObject(organizationId),
      campusId: input.campusId ? idObject(input.campusId) : null,
      firstName: input.firstName,
      lastName: input.lastName,
      employeeCode: input.employeeCode,
      department: input.department,
      designation: input.designation ?? input.role,
      qualification: input.qualification,
      qualifications: input.qualifications,
      subjects: input.subjects,
      dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : null,
      gender: input.gender,
      status: input.status ?? 'active',
      role: input.role ?? input.designation,
      email: input.email,
      phone: input.phone,
    });
    return this.getStaff(
      organizationId,
      String(record._id),
    ) as Promise<StaffRecord>;
  }

  async updateStaff(
    organizationId: string,
    staffId: string,
    changes: Partial<StaffInput>,
  ): Promise<StaffRecord | null> {
    const update: Record<string, unknown> = { ...changes };
    if (changes.campusId !== undefined) {
      if (
        changes.campusId &&
        !(await CampusModel.exists({
          _id: idObject(changes.campusId),
          organizationId: idObject(organizationId),
        }))
      ) {
        throw new AppError(404, 'CAMPUS_NOT_FOUND', 'Campus not found.');
      }
      update.campusId = changes.campusId ? idObject(changes.campusId) : null;
    }
    if (changes.dateOfBirth !== undefined)
      update.dateOfBirth = changes.dateOfBirth
        ? new Date(changes.dateOfBirth)
        : null;
    if (changes.designation !== undefined)
      update.role = changes.role ?? changes.designation;
    const record = await StaffMemberModel.findOneAndUpdate(
      { _id: idObject(staffId), organizationId: idObject(organizationId) },
      { $set: update },
      { new: true, runValidators: true },
    ).lean();
    if (!record) return null;
    return {
      id: String(record._id),
      organizationId: String(record.organizationId),
      campusId: record.campusId ? String(record.campusId) : undefined,
      firstName: String(record.firstName),
      lastName: String(record.lastName),
      employeeCode: record.employeeCode
        ? String(record.employeeCode)
        : undefined,
      staffType:
        (record.staffType as StaffRecord['staffType']) ?? 'other_staff',
      department: record.department ? String(record.department) : undefined,
      designation: record.designation
        ? String(record.designation)
        : record.role
          ? String(record.role)
          : undefined,
      qualification: record.qualification
        ? String(record.qualification)
        : undefined,
      qualifications: Array.isArray(record.qualifications)
        ? record.qualifications.map(String)
        : undefined,
      subjects: Array.isArray(record.subjects)
        ? record.subjects.map(String)
        : undefined,
      dateOfBirth: record.dateOfBirth
        ? new Date(record.dateOfBirth).toISOString()
        : undefined,
      gender: record.gender ? String(record.gender) : undefined,
      status: (record.status as StaffRecord['status']) ?? 'active',
      role: record.role ? String(record.role) : undefined,
      email: record.email ? String(record.email) : undefined,
      phone: record.phone ? String(record.phone) : undefined,
      createdAt: new Date(record.createdAt).toISOString(),
      updatedAt: new Date(record.updatedAt).toISOString(),
    };
  }

  async getInquiry(
    organizationId: string,
    inquiryId: string,
  ): Promise<InquiryRecord | null> {
    const record = await AdmissionInquiryModel.findOne({
      _id: idObject(inquiryId),
      organizationId: idObject(organizationId),
    }).lean();
    if (!record) return null;
    return {
      id: String(record._id),
      organizationId: String(record.organizationId),
      campusId: record.campusId ? String(record.campusId) : undefined,
      firstName: String(record.firstName),
      lastName: String(record.lastName),
      email: record.email ? String(record.email) : undefined,
      phone: record.phone ? String(record.phone) : undefined,
      source: record.source ? String(record.source) : undefined,
      status: (record.status as InquiryRecord['status']) ?? 'new',
      gradeLevelInterest: record.gradeLevelInterest
        ? String(record.gradeLevelInterest)
        : undefined,
      notes: record.notes ? String(record.notes) : undefined,
      createdAt: new Date(record.createdAt).toISOString(),
      updatedAt: new Date(record.updatedAt).toISOString(),
    };
  }

  async listInquiries(
    organizationId: string,
    query?: {
      status?: InquiryRecord['status'];
      campusIds?: string[];
      search?: string;
      page?: number;
      pageSize?: number;
    },
  ): Promise<QuerySummary<InquiryRecord>> {
    const { page, pageSize } = normalizePagination(
      query?.page,
      query?.pageSize ?? 20,
    );
    const filters: Record<string, unknown> = {
      organizationId: idObject(organizationId),
    };
    if (query?.status) filters.status = query.status;
    if (query?.search) {
      const terms = query.search.trim().split(/\s+/).filter(Boolean);
      filters.$and = terms.map((term) => {
        const safeTerm = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return {
          $or: [
            { firstName: { $regex: safeTerm, $options: 'i' } },
            { lastName: { $regex: safeTerm, $options: 'i' } },
            { email: { $regex: safeTerm, $options: 'i' } },
          ],
        };
      });
    }
    if (query?.campusIds && query.campusIds.length > 0) {
      filters.campusId = { $in: query.campusIds.map((id) => idObject(id)) };
    }
    const [items, total] = await Promise.all([
      AdmissionInquiryModel.find(filters)
        .sort({ createdAt: -1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .lean(),
      AdmissionInquiryModel.countDocuments(filters),
    ]);
    return {
      items: items.map((record) => ({
        id: String(record._id),
        organizationId: String(record.organizationId),
        campusId: record.campusId ? String(record.campusId) : undefined,
        firstName: String(record.firstName),
        lastName: String(record.lastName),
        email: record.email ? String(record.email) : undefined,
        phone: record.phone ? String(record.phone) : undefined,
        source: record.source ? String(record.source) : undefined,
        status: (record.status as InquiryRecord['status']) ?? 'new',
        gradeLevelInterest: record.gradeLevelInterest
          ? String(record.gradeLevelInterest)
          : undefined,
        notes: record.notes ? String(record.notes) : undefined,
        createdAt: new Date(record.createdAt).toISOString(),
        updatedAt: new Date(record.updatedAt).toISOString(),
      })),
      total,
      page,
      pageSize,
    };
  }

  async createInquiry(
    organizationId: string,
    input: InquiryInput,
  ): Promise<InquiryRecord> {
    const record = await AdmissionInquiryModel.create({
      organizationId: idObject(organizationId),
      campusId: input.campusId ? idObject(input.campusId) : null,
      firstName: input.firstName,
      lastName: input.lastName,
      email: input.email,
      phone: input.phone,
      source: input.source,
      status: input.status ?? 'new',
      gradeLevelInterest: input.gradeLevelInterest,
      notes: input.notes,
    });
    return {
      id: String(record._id),
      organizationId: String(record.organizationId),
      campusId: record.campusId ? String(record.campusId) : undefined,
      firstName: String(record.firstName),
      lastName: String(record.lastName),
      email: record.email ? String(record.email) : undefined,
      phone: record.phone ? String(record.phone) : undefined,
      source: record.source ? String(record.source) : undefined,
      status: (record.status as InquiryRecord['status']) ?? 'new',
      gradeLevelInterest: record.gradeLevelInterest
        ? String(record.gradeLevelInterest)
        : undefined,
      notes: record.notes ? String(record.notes) : undefined,
      createdAt: new Date(record.createdAt).toISOString(),
      updatedAt: new Date(record.updatedAt).toISOString(),
    };
  }

  async updateInquiry(
    organizationId: string,
    inquiryId: string,
    changes: Partial<InquiryInput>,
  ): Promise<InquiryRecord | null> {
    const update: Record<string, unknown> = { ...changes };
    if (changes.campusId !== undefined)
      update.campusId = changes.campusId ? idObject(changes.campusId) : null;
    const record = await AdmissionInquiryModel.findOneAndUpdate(
      { _id: idObject(inquiryId), organizationId: idObject(organizationId) },
      { $set: update },
      { new: true, runValidators: true },
    ).lean();
    if (!record) return null;
    return {
      id: String(record._id),
      organizationId: String(record.organizationId),
      campusId: record.campusId ? String(record.campusId) : undefined,
      firstName: String(record.firstName),
      lastName: String(record.lastName),
      email: record.email ? String(record.email) : undefined,
      phone: record.phone ? String(record.phone) : undefined,
      source: record.source ? String(record.source) : undefined,
      status: (record.status as InquiryRecord['status']) ?? 'new',
      gradeLevelInterest: record.gradeLevelInterest
        ? String(record.gradeLevelInterest)
        : undefined,
      notes: record.notes ? String(record.notes) : undefined,
      createdAt: new Date(record.createdAt).toISOString(),
      updatedAt: new Date(record.updatedAt).toISOString(),
    };
  }

  async listApplications(
    organizationId: string,
    query?: {
      status?: ApplicationStatus;
      campusIds?: string[];
      search?: string;
      page?: number;
      pageSize?: number;
    },
  ): Promise<QuerySummary<ApplicationRecord>> {
    const { page, pageSize } = normalizePagination(
      query?.page,
      query?.pageSize ?? 20,
    );
    const filters: Record<string, unknown> = {
      organizationId: idObject(organizationId),
    };
    if (query?.status) filters.status = query.status;
    if (query?.search) {
      const terms = query.search.trim().split(/\s+/).filter(Boolean);
      filters.$and = terms.map((term) => {
        const safeTerm = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return {
          $or: [
            { firstName: { $regex: safeTerm, $options: 'i' } },
            { lastName: { $regex: safeTerm, $options: 'i' } },
            { email: { $regex: safeTerm, $options: 'i' } },
            { program: { $regex: safeTerm, $options: 'i' } },
            { applicationNumber: { $regex: safeTerm, $options: 'i' } },
          ],
        };
      });
    }
    if (query?.campusIds && query.campusIds.length > 0) {
      filters.campusId = { $in: query.campusIds.map((id) => idObject(id)) };
    }
    const [items, total] = await Promise.all([
      AdmissionApplicationModel.find(filters)
        .sort({ createdAt: -1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .lean(),
      AdmissionApplicationModel.countDocuments(filters),
    ]);
    const convertedStudents = items.length
      ? await StudentModel.find({
          organizationId: idObject(organizationId),
          sourceApplicationId: { $in: items.map((record) => record._id) },
        })
          .select({ _id: 1, sourceApplicationId: 1 })
          .lean()
      : [];
    const studentIdsByApplication = new Map(
      convertedStudents.map((student) => [
        String(student.sourceApplicationId),
        String(student._id),
      ]),
    );
    return {
      items: items.map((record) => ({
        id: String(record._id),
        organizationId: String(record.organizationId),
        applicationNumber: record.applicationNumber ? String(record.applicationNumber) : undefined,
        campusId: record.campusId ? String(record.campusId) : undefined,
        inquiryId: record.inquiryId ? String(record.inquiryId) : undefined,
        academicYearId: record.academicYearId ? String(record.academicYearId) : undefined,
        classId: record.classId ? String(record.classId) : undefined,
        sectionId: record.sectionId ? String(record.sectionId) : undefined,
        firstName: String(record.firstName),
        lastName: String(record.lastName),
        email: record.email ? String(record.email) : undefined,
        phone: record.phone ? String(record.phone) : undefined,
        source: record.source ? String(record.source) : undefined,
        program: record.program ? String(record.program) : undefined,
        dateOfBirth: record.dateOfBirth
          ? String(record.dateOfBirth)
          : undefined,
        guardianName: record.guardianName
          ? String(record.guardianName)
          : undefined,
        guardianPhone: record.guardianPhone
          ? String(record.guardianPhone)
          : undefined,
        feePlan: record.feePlan
          ? (record.feePlan as ApplicationRecord['feePlan'])
          : undefined,
        status: (record.status as ApplicationRecord['status']) ?? 'draft',
        convertedStudentId: studentIdsByApplication.get(String(record._id)),
        notes: record.notes ? String(record.notes) : undefined,
        decisionReason: record.decisionReason
          ? String(record.decisionReason)
          : undefined,
        createdAt: new Date(record.createdAt).toISOString(),
        updatedAt: new Date(record.updatedAt).toISOString(),
      })),
      total,
      page,
      pageSize,
    };
  }

  async getApplication(
    organizationId: string,
    applicationId: string,
  ): Promise<ApplicationRecord | null> {
    const record = await AdmissionApplicationModel.findOne({
      _id: idObject(applicationId),
      organizationId: idObject(organizationId),
    }).lean();
    if (!record) return null;
    const convertedStudent = await StudentModel.findOne({
      organizationId: idObject(organizationId),
      sourceApplicationId: idObject(applicationId),
    })
      .select({ _id: 1 })
      .lean();
    return {
      id: String(record._id),
      organizationId: String(record.organizationId),
      applicationNumber: record.applicationNumber ? String(record.applicationNumber) : undefined,
      campusId: record.campusId ? String(record.campusId) : undefined,
      inquiryId: record.inquiryId ? String(record.inquiryId) : undefined,
      academicYearId: record.academicYearId ? String(record.academicYearId) : undefined,
      classId: record.classId ? String(record.classId) : undefined,
      sectionId: record.sectionId ? String(record.sectionId) : undefined,
      assignedReviewerId: record.assignedReviewerId ? String(record.assignedReviewerId) : undefined,
      firstName: String(record.firstName),
      lastName: String(record.lastName),
      email: record.email ? String(record.email) : undefined,
      phone: record.phone ? String(record.phone) : undefined,
      source: record.source ? String(record.source) : undefined,
      program: record.program ? String(record.program) : undefined,
      dateOfBirth: record.dateOfBirth ? String(record.dateOfBirth) : undefined,
      guardianName: record.guardianName
        ? String(record.guardianName)
        : undefined,
      guardianPhone: record.guardianPhone
        ? String(record.guardianPhone)
        : undefined,
      guardianEmail: record.guardianEmail ? String(record.guardianEmail) : undefined,
      guardianRelationship: record.guardianRelationship ? String(record.guardianRelationship) as ApplicationRecord['guardianRelationship'] : undefined,
      guardianCnic: record.guardianCnic ? String(record.guardianCnic) : undefined,
      fatherName: record.fatherName ? String(record.fatherName) : undefined,
      motherName: record.motherName ? String(record.motherName) : undefined,
      preferredName: record.preferredName ? String(record.preferredName) : undefined,
      gender: record.gender ? String(record.gender) : undefined,
      nationality: record.nationality ? String(record.nationality) : undefined,
      previousSchool: record.previousSchool ? String(record.previousSchool) : undefined,
      address: record.address ? record.address as ApplicationRecord['address'] : undefined,
      documents: Array.isArray(record.documents) ? (record.documents as Array<Record<string, unknown>>).map((document) => ({
        id: String(document._id), documentType: String(document.documentType), fileId: String(document.fileId),
        originalName: String(document.originalName), contentType: String(document.contentType), size: Number(document.size),
        verificationStatus: (document.verificationStatus as 'pending' | 'verified' | 'rejected') ?? 'pending',
        reviewNote: document.reviewNote ? String(document.reviewNote) : undefined,
        uploadedAt: new Date(String(document.uploadedAt ?? record.createdAt)).toISOString(),
        verifiedAt: document.verifiedAt ? new Date(String(document.verifiedAt)).toISOString() : undefined,
      })) : [],
      documentChecklist: Array.isArray(record.documentChecklist) ? (record.documentChecklist as Array<Record<string, unknown>>).map((item) => ({
        documentType: String(item.documentType), label: String(item.label), required: Boolean(item.required),
        status: (item.status as 'missing' | 'uploaded' | 'verified' | 'rejected' | 'waived') ?? 'missing',
        note: item.note ? String(item.note) : undefined,
        updatedAt: new Date(String(item.updatedAt ?? record.createdAt)).toISOString(),
      })) : [],
      statusHistory: Array.isArray(record.statusHistory) ? (record.statusHistory as Array<Record<string, unknown>>).map((entry) => ({
        status: entry.status as ApplicationRecord['status'], note: entry.note ? String(entry.note) : undefined,
        changedAt: new Date(String(entry.changedAt ?? record.createdAt)).toISOString(),
        changedByRole: entry.changedByRole ? String(entry.changedByRole) : undefined,
      })) : [],
      confirmationFeeStatus: (record.confirmationFeeStatus as ApplicationRecord['confirmationFeeStatus']) ?? 'not_required',
      confirmationFeeReference: record.confirmationFeeReference ? String(record.confirmationFeeReference) : undefined,
      confirmedAt: record.confirmedAt ? new Date(record.confirmedAt).toISOString() : undefined,
      feePlan: record.feePlan
        ? (record.feePlan as ApplicationRecord['feePlan'])
        : undefined,
      status: (record.status as ApplicationRecord['status']) ?? 'draft',
      convertedStudentId: convertedStudent
        ? String(convertedStudent._id)
        : undefined,
      notes: record.notes ? String(record.notes) : undefined,
      decisionReason: record.decisionReason
        ? String(record.decisionReason)
        : undefined,
      createdAt: new Date(record.createdAt).toISOString(),
      updatedAt: new Date(record.updatedAt).toISOString(),
    };
  }

  async createApplication(
    organizationId: string,
    input: ApplicationInput,
  ): Promise<ApplicationRecord> {
    if (!input.academicYearId || !input.classId) {
      throw new AppError(400, 'ACADEMIC_PREFERENCE_REQUIRED', 'Select an academic year and class or program for the application.');
    }
    const [academicYear, academicClass] = await Promise.all([
      AcademicYearModel.findOne({ _id: idObject(input.academicYearId), organizationId: idObject(organizationId) }).select({ _id: 1 }).lean(),
      AcademicClassModel.findOne({ _id: idObject(input.classId), organizationId: idObject(organizationId) }).select({ _id: 1, campusId: 1, name: 1 }).lean(),
    ]);
    if (!academicYear || !academicClass || (input.preferredCampusId && String(academicClass.campusId) !== input.preferredCampusId)) {
      throw new AppError(400, 'INVALID_ACADEMIC_PREFERENCE', 'The selected academic year or class does not belong to this organization and campus.');
    }
    if (input.sectionId) {
      const section = await AcademicSectionModel.findOne({ _id: idObject(input.sectionId), organizationId: idObject(organizationId), classId: idObject(input.classId) }).select({ _id: 1 }).lean();
      if (!section) throw new AppError(400, 'INVALID_ACADEMIC_SECTION', 'The selected section does not belong to the selected class.');
    }
    if (input.dateOfBirth) {
      const duplicate = await AdmissionApplicationModel.findOne({
        organizationId: idObject(organizationId),
        firstName: input.firstName,
        lastName: input.lastName,
        dateOfBirth: input.dateOfBirth,
        academicYearId: idObject(input.academicYearId),
        status: { $nin: ['rejected', 'withdrawn'] },
      }).select({ applicationNumber: 1 }).lean();
      if (duplicate) throw new AppError(409, 'DUPLICATE_APPLICATION', `A matching application already exists for this academic year (${duplicate.applicationNumber ?? 'existing application'}).`);
    }
    const preferredCampusId = input.preferredCampusId ?? String(academicClass.campusId);
    const isCollegeProgram = /college|intermediate|hssc|fsc|ics|bachelor|degree|university/i.test(`${input.program ?? ''} ${academicClass.name}`);
    const documentChecklist = [
      { documentType: 'b_form', label: 'B-Form / birth certificate', required: true, status: 'missing', updatedAt: new Date() },
      { documentType: 'parent_cnic', label: 'Parent / guardian CNIC', required: true, status: 'missing', updatedAt: new Date() },
      { documentType: 'student_photo', label: 'Student photograph', required: true, status: 'missing', updatedAt: new Date() },
      { documentType: 'previous_school_report', label: 'Previous school result', required: Boolean(input.previousSchool), status: 'missing', updatedAt: new Date() },
      { documentType: 'school_leaving_certificate', label: 'School leaving certificate', required: Boolean(input.previousSchool), status: 'missing', updatedAt: new Date() },
      { documentType: 'transcript', label: 'Previous qualification transcript', required: isCollegeProgram, status: 'missing', updatedAt: new Date() },
    ];
    const yearCode = String(new Date().getFullYear()).slice(-2);
    const sequence = await PeopleSequenceModel.findOneAndUpdate(
      { organizationId: idObject(organizationId), name: 'admission-application-' + yearCode },
      { $inc: { value: 1 }, $setOnInsert: { organizationId: idObject(organizationId), name: 'admission-application-' + yearCode } },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    ).lean();
    if (!sequence)
      throw new AppError(500, 'SEQUENCE_UNAVAILABLE', 'Could not reserve an application reference number.');
    const applicationNumber = 'ADM-' + yearCode + '-' + String(sequence.value).padStart(5, '0');
    const record = await AdmissionApplicationModel.create({
      organizationId: idObject(organizationId),
      applicationNumber,
      inquiryId: input.inquiryId ? idObject(input.inquiryId) : null,
      campusId: preferredCampusId ? idObject(preferredCampusId) : null,
      firstName: input.firstName,
      lastName: input.lastName,
      email: input.email,
      phone: input.phone,
      source: input.source,
      program: input.program,
      dateOfBirth: input.dateOfBirth,
      guardianName: input.guardianName,
      guardianPhone: input.guardianPhone,
      guardianEmail: input.guardianEmail,
      guardianRelationship: input.guardianRelationship,
      guardianCnic: input.guardianCnic,
      fatherName: input.fatherName,
      motherName: input.motherName,
      preferredName: input.preferredName,
      gender: input.gender,
      nationality: input.nationality,
      previousSchool: input.previousSchool,
      address: input.address,
      academicYearId: input.academicYearId ? idObject(input.academicYearId) : null,
      classId: input.classId ? idObject(input.classId) : null,
      sectionId: input.sectionId ? idObject(input.sectionId) : null,
      feePlan: input.feePlan,
      status: input.status ?? 'draft',
      statusHistory: [{ status: input.status ?? 'draft', note: 'Application created', changedAt: new Date() }],
      documentChecklist,
      notes: input.notes,
    });
    return {
      id: String(record._id),
      organizationId: String(record.organizationId),
      applicationNumber: record.applicationNumber ? String(record.applicationNumber) : undefined,
      campusId: record.campusId ? String(record.campusId) : undefined,
      inquiryId: record.inquiryId ? String(record.inquiryId) : undefined,
      academicYearId: record.academicYearId ? String(record.academicYearId) : undefined,
      classId: record.classId ? String(record.classId) : undefined,
      sectionId: record.sectionId ? String(record.sectionId) : undefined,
      assignedReviewerId: record.assignedReviewerId ? String(record.assignedReviewerId) : undefined,
      firstName: String(record.firstName),
      lastName: String(record.lastName),
      email: record.email ? String(record.email) : undefined,
      phone: record.phone ? String(record.phone) : undefined,
      source: record.source ? String(record.source) : undefined,
      program: record.program ? String(record.program) : undefined,
      dateOfBirth: record.dateOfBirth ? String(record.dateOfBirth) : undefined,
      guardianName: record.guardianName
        ? String(record.guardianName)
        : undefined,
      guardianPhone: record.guardianPhone
        ? String(record.guardianPhone)
        : undefined,
      guardianEmail: record.guardianEmail ? String(record.guardianEmail) : undefined,
      guardianRelationship: record.guardianRelationship ? String(record.guardianRelationship) as ApplicationRecord['guardianRelationship'] : undefined,
      guardianCnic: record.guardianCnic ? String(record.guardianCnic) : undefined,
      fatherName: record.fatherName ? String(record.fatherName) : undefined,
      motherName: record.motherName ? String(record.motherName) : undefined,
      preferredName: record.preferredName ? String(record.preferredName) : undefined,
      gender: record.gender ? String(record.gender) : undefined,
      nationality: record.nationality ? String(record.nationality) : undefined,
      previousSchool: record.previousSchool ? String(record.previousSchool) : undefined,
      address: record.address ? record.address as ApplicationRecord['address'] : undefined,
      documents: Array.isArray(record.documents) ? (record.documents as Array<Record<string, unknown>>).map((document) => ({
        id: String(document._id), documentType: String(document.documentType), fileId: String(document.fileId),
        originalName: String(document.originalName), contentType: String(document.contentType), size: Number(document.size),
        verificationStatus: (document.verificationStatus as 'pending' | 'verified' | 'rejected') ?? 'pending',
        reviewNote: document.reviewNote ? String(document.reviewNote) : undefined,
        uploadedAt: new Date(String(document.uploadedAt ?? record.createdAt)).toISOString(),
        verifiedAt: document.verifiedAt ? new Date(String(document.verifiedAt)).toISOString() : undefined,
      })) : [],
      documentChecklist: Array.isArray(record.documentChecklist) ? (record.documentChecklist as Array<Record<string, unknown>>).map((item) => ({
        documentType: String(item.documentType), label: String(item.label), required: Boolean(item.required),
        status: (item.status as 'missing' | 'uploaded' | 'verified' | 'rejected' | 'waived') ?? 'missing',
        note: item.note ? String(item.note) : undefined,
        updatedAt: new Date(String(item.updatedAt ?? record.createdAt)).toISOString(),
      })) : [],
      statusHistory: Array.isArray(record.statusHistory) ? (record.statusHistory as Array<Record<string, unknown>>).map((entry) => ({
        status: entry.status as ApplicationRecord['status'], note: entry.note ? String(entry.note) : undefined,
        changedAt: new Date(String(entry.changedAt ?? record.createdAt)).toISOString(),
        changedByRole: entry.changedByRole ? String(entry.changedByRole) : undefined,
      })) : [],
      confirmationFeeStatus: (record.confirmationFeeStatus as ApplicationRecord['confirmationFeeStatus']) ?? 'not_required',
      confirmationFeeReference: record.confirmationFeeReference ? String(record.confirmationFeeReference) : undefined,
      confirmedAt: record.confirmedAt ? new Date(record.confirmedAt).toISOString() : undefined,
      feePlan: record.feePlan
        ? (record.feePlan as ApplicationRecord['feePlan'])
        : undefined,
      status: (record.status as ApplicationRecord['status']) ?? 'draft',
      notes: record.notes ? String(record.notes) : undefined,
      decisionReason: record.decisionReason
        ? String(record.decisionReason)
        : undefined,
      createdAt: new Date(record.createdAt).toISOString(),
      updatedAt: new Date(record.updatedAt).toISOString(),
    };
  }

  async updateApplication(
    organizationId: string,
    applicationId: string,
    changes: Partial<ApplicationInput>,
  ): Promise<ApplicationRecord | null> {
    const update: Record<string, unknown> = { ...changes };
    delete update.preferredCampusId;
    delete update.changedByRole;
    if (changes.preferredCampusId !== undefined)
      update.campusId = changes.preferredCampusId
        ? idObject(changes.preferredCampusId)
        : null;
    if (changes.inquiryId !== undefined)
      update.inquiryId = changes.inquiryId ? idObject(changes.inquiryId) : null;
    if (changes.assignedReviewerId !== undefined)
      update.assignedReviewerId = changes.assignedReviewerId ? idObject(changes.assignedReviewerId) : null;
    for (const field of ['academicYearId', 'classId', 'sectionId'] as const) {
      if (changes[field] !== undefined)
        update[field] = changes[field] ? idObject(changes[field]!) : null;
    }
    const updateOperation: Record<string, unknown> = { $set: update };
    if (changes.status) {
      updateOperation.$push = {
        statusHistory: {
          status: changes.status,
          note: changes.decisionReason ?? `Status changed to ${changes.status}`,
          changedAt: new Date(),
          changedByRole: changes.changedByRole,
        },
      };
      if (changes.status === 'confirmed') update.confirmedAt = new Date();
    }
    const record = await AdmissionApplicationModel.findOneAndUpdate(
      {
        _id: idObject(applicationId),
        organizationId: idObject(organizationId),
      },
      updateOperation,
      { new: true, runValidators: true },
    ).lean();
    if (!record) return null;
    return {
      id: String(record._id),
      organizationId: String(record.organizationId),
      applicationNumber: record.applicationNumber ? String(record.applicationNumber) : undefined,
      campusId: record.campusId ? String(record.campusId) : undefined,
      inquiryId: record.inquiryId ? String(record.inquiryId) : undefined,
      academicYearId: record.academicYearId ? String(record.academicYearId) : undefined,
      classId: record.classId ? String(record.classId) : undefined,
      sectionId: record.sectionId ? String(record.sectionId) : undefined,
      assignedReviewerId: record.assignedReviewerId ? String(record.assignedReviewerId) : undefined,
      firstName: String(record.firstName),
      lastName: String(record.lastName),
      email: record.email ? String(record.email) : undefined,
      phone: record.phone ? String(record.phone) : undefined,
      source: record.source ? String(record.source) : undefined,
      program: record.program ? String(record.program) : undefined,
      dateOfBirth: record.dateOfBirth ? String(record.dateOfBirth) : undefined,
      guardianName: record.guardianName
        ? String(record.guardianName)
        : undefined,
      guardianPhone: record.guardianPhone
        ? String(record.guardianPhone)
        : undefined,
      guardianEmail: record.guardianEmail ? String(record.guardianEmail) : undefined,
      guardianRelationship: record.guardianRelationship ? String(record.guardianRelationship) as ApplicationRecord['guardianRelationship'] : undefined,
      guardianCnic: record.guardianCnic ? String(record.guardianCnic) : undefined,
      fatherName: record.fatherName ? String(record.fatherName) : undefined,
      motherName: record.motherName ? String(record.motherName) : undefined,
      preferredName: record.preferredName ? String(record.preferredName) : undefined,
      gender: record.gender ? String(record.gender) : undefined,
      nationality: record.nationality ? String(record.nationality) : undefined,
      previousSchool: record.previousSchool ? String(record.previousSchool) : undefined,
      address: record.address ? record.address as ApplicationRecord['address'] : undefined,
      documents: Array.isArray(record.documents) ? (record.documents as Array<Record<string, unknown>>).map((document) => ({
        id: String(document._id), documentType: String(document.documentType), fileId: String(document.fileId),
        originalName: String(document.originalName), contentType: String(document.contentType), size: Number(document.size),
        verificationStatus: (document.verificationStatus as 'pending' | 'verified' | 'rejected') ?? 'pending',
        reviewNote: document.reviewNote ? String(document.reviewNote) : undefined,
        uploadedAt: new Date(String(document.uploadedAt ?? record.createdAt)).toISOString(),
        verifiedAt: document.verifiedAt ? new Date(String(document.verifiedAt)).toISOString() : undefined,
      })) : [],
      documentChecklist: Array.isArray(record.documentChecklist) ? (record.documentChecklist as Array<Record<string, unknown>>).map((item) => ({
        documentType: String(item.documentType), label: String(item.label), required: Boolean(item.required),
        status: (item.status as 'missing' | 'uploaded' | 'verified' | 'rejected' | 'waived') ?? 'missing',
        note: item.note ? String(item.note) : undefined,
        updatedAt: new Date(String(item.updatedAt ?? record.createdAt)).toISOString(),
      })) : [],
      statusHistory: Array.isArray(record.statusHistory) ? (record.statusHistory as Array<Record<string, unknown>>).map((entry) => ({
        status: entry.status as ApplicationRecord['status'], note: entry.note ? String(entry.note) : undefined,
        changedAt: new Date(String(entry.changedAt ?? record.createdAt)).toISOString(),
        changedByRole: entry.changedByRole ? String(entry.changedByRole) : undefined,
      })) : [],
      confirmationFeeStatus: (record.confirmationFeeStatus as ApplicationRecord['confirmationFeeStatus']) ?? 'not_required',
      confirmationFeeReference: record.confirmationFeeReference ? String(record.confirmationFeeReference) : undefined,
      confirmedAt: record.confirmedAt ? new Date(record.confirmedAt).toISOString() : undefined,
      feePlan: record.feePlan
        ? (record.feePlan as ApplicationRecord['feePlan'])
        : undefined,
      status: (record.status as ApplicationRecord['status']) ?? 'draft',
      notes: record.notes ? String(record.notes) : undefined,
      decisionReason: record.decisionReason
        ? String(record.decisionReason)
        : undefined,
      createdAt: new Date(record.createdAt).toISOString(),
      updatedAt: new Date(record.updatedAt).toISOString(),
    };
  }
  async approveApplication(
    organizationId: string,
    applicationId: string,
    decisionReason?: string,
    campusId?: string,
  ): Promise<{
    application: ApplicationRecord;
    student: StudentRecord;
    enrollment: EnrollmentRecord;
  }> {
    const session = await mongoose.startSession();

    try {
      let result:
        | {
            application: ApplicationRecord;
            student: StudentRecord;
            enrollment: EnrollmentRecord;
          }
        | undefined;

      await session.withTransaction(async () => {
        const application = await AdmissionApplicationModel.findOne({
          _id: idObject(applicationId),
          organizationId: idObject(organizationId),
        })
          .session(session)
          .lean();

        if (!application) {
          throw new AppError(
            404,
            'APPLICATION_NOT_FOUND',
            'Application not found.',
          );
        }

        const assignedCampusId =
          campusId ??
          (application.campusId ? String(application.campusId) : undefined);
        if (!assignedCampusId) {
          throw new AppError(
            400,
            'CAMPUS_REQUIRED',
            'Assign a campus before approving this application.',
          );
        }

        if (application.status !== 'confirmed') {
          throw new AppError(409, 'APPLICATION_NOT_CONFIRMED', 'Only a confirmed admission can be converted into a student enrollment.');
        }
        const academicYearId = application.academicYearId ? String(application.academicYearId) : '';
        const classId = application.classId ? String(application.classId) : '';
        const sectionId = application.sectionId ? String(application.sectionId) : '';
        if (!academicYearId || !classId || !sectionId) {
          throw new AppError(400, 'ENROLLMENT_PLACEMENT_REQUIRED', 'Assign an academic year, class and section before enrollment.');
        }
        const [academicYear, academicClass, academicSection] = await Promise.all([
          AcademicYearModel.findOne({ _id: idObject(academicYearId), organizationId: idObject(organizationId) }).session(session).lean(),
          AcademicClassModel.findOne({ _id: idObject(classId), organizationId: idObject(organizationId), campusId: idObject(assignedCampusId) }).session(session).lean(),
          AcademicSectionModel.findOne({ _id: idObject(sectionId), organizationId: idObject(organizationId), classId: idObject(classId) }).session(session).lean(),
        ]);
        if (!academicYear || !academicClass || !academicSection) {
          throw new AppError(400, 'INVALID_ENROLLMENT_PLACEMENT', 'The selected academic year, class or section is not valid for this campus.');
        }
        const existingStudent = await StudentModel.findOne({
          organizationId: idObject(organizationId),
          sourceApplicationId: idObject(applicationId),
        })
          .session(session)
          .lean();

        let studentDocument = existingStudent;

        if (!studentDocument) {
          const yearCode = String(new Date().getFullYear()).slice(-2);
          const registrationSequenceName = 'student-registration-' + yearCode;
          const registrationPattern = new RegExp('^' + yearCode + '-[0-9]+$', 'i');
          const existingNumbers = await EnrollmentModel.find({
            organizationId: idObject(organizationId),
            registrationNumber: { $regex: registrationPattern },
          }).select({ registrationNumber: 1 }).session(session).lean();
          const existingStudentNumbers = await StudentModel.find({
            organizationId: idObject(organizationId),
            registrationNumber: { $regex: registrationPattern },
          }).select({ registrationNumber: 1 }).session(session).lean();
          const latestRegistration = [...existingNumbers, ...existingStudentNumbers].reduce(
            (max, item) => Math.max(max, Number(String(item.registrationNumber ?? '').split('-').at(-1) ?? 0)), 0,
          );
          await PeopleSequenceModel.updateOne(
            { organizationId: idObject(organizationId), name: registrationSequenceName },
            { $max: { value: latestRegistration }, $setOnInsert: { organizationId: idObject(organizationId), name: registrationSequenceName } },
            { upsert: true, session },
          );
          let registrationNumber = '';
          let allocated = false;
          while (!allocated) {
            const registrationSequence = await PeopleSequenceModel.findOneAndUpdate(
              { organizationId: idObject(organizationId), name: registrationSequenceName },
              { $inc: { value: 1 } }, { new: true, session },
            ).lean();
            if (!registrationSequence)
              throw new AppError(500, 'SEQUENCE_UNAVAILABLE', 'Could not reserve a student registration number.');
            registrationNumber = yearCode + '-' + String(registrationSequence.value).padStart(4, '0');
            const [studentConflict, enrollmentConflict] = await Promise.all([
              StudentModel.exists({ organizationId: idObject(organizationId), registrationNumber }).session(session),
              EnrollmentModel.exists({ organizationId: idObject(organizationId), registrationNumber }).session(session),
            ]);
            allocated = !studentConflict && !enrollmentConflict;
          }

          let guardianId: Types.ObjectId | undefined;
          const guardianFullName = String(application.guardianName ?? application.fatherName ?? '').trim();
          if (guardianFullName) {
            const guardianParts = guardianFullName.split(/\s+/);
            const [guardian] = await GuardianModel.create([{
              organizationId: idObject(organizationId),
              firstName: guardianParts[0] || 'Parent',
              lastName: guardianParts.slice(1).join(' ') || 'Guardian',
              relationship: application.guardianRelationship ?? 'father',
              phone: application.guardianPhone,
              email: application.guardianEmail,
              cnic: application.guardianCnic,
              address: application.address,
            }], { session });
            guardianId = guardian._id as Types.ObjectId;
          }

          const [createdStudent] = await StudentModel.create(
            [studentDocumentInput(
              organizationId,
              {
                firstName: String(application.firstName),
                lastName: String(application.lastName),
                preferredName: application.preferredName ? String(application.preferredName) : undefined,
                dateOfBirth: application.dateOfBirth ? String(application.dateOfBirth) : undefined,
                gender: application.gender ? String(application.gender) : undefined,
                nationality: application.nationality ? String(application.nationality) : undefined,
                fatherName: application.fatherName ? String(application.fatherName) : undefined,
                motherName: application.motherName ? String(application.motherName) : undefined,
                parentMobile: application.guardianPhone ? String(application.guardianPhone) : undefined,
                registrationNumber,
                status: 'active',
                contactEmail: application.email ? String(application.email) : undefined,
                phone: application.phone ? String(application.phone) : undefined,
                address: application.address as StudentInput['address'],
                academicHistory: application.previousSchool ? [{ schoolName: String(application.previousSchool) }] : undefined,
                campusId: assignedCampusId,
                guardianIds: guardianId ? [String(guardianId)] : [],
              },
              applicationId,
            )],
            { session },
          );
          studentDocument = createdStudent;
          if (guardianId) {
            await StudentGuardianLinkModel.create([{
              organizationId: idObject(organizationId),
              studentId: createdStudent._id,
              guardianId,
              relationship: application.guardianRelationship ?? 'father',
              isPrimary: true,
            }], { session });
          }
        } else if (
          String(existingStudent.campusId ?? '') !== assignedCampusId
        ) {
          await StudentModel.updateOne(
            {
              _id: existingStudent._id,
              organizationId: idObject(organizationId),
            },
            { $set: { campusId: idObject(assignedCampusId) } },
            { session },
          );
          studentDocument = await StudentModel.findById(existingStudent._id)
            .session(session)
            .lean();
        }

        let enrollmentDocument = await EnrollmentModel.findOne({
          organizationId: idObject(organizationId),
          studentId: studentDocument._id,
          sourceApplicationId: idObject(applicationId),
        })
          .session(session)
          .lean();

        if (!enrollmentDocument) {
          const [createdEnrollment] = await EnrollmentModel.create(
            [
              {
                organizationId: idObject(organizationId),
                studentId: studentDocument._id,
                campusId: idObject(assignedCampusId),
                sourceApplicationId: idObject(applicationId),
                academicYearId: idObject(academicYearId),
                registrationNumber: studentDocument.registrationNumber,
                startDate: new Date(),
                status: 'active',
                gradeLevel: String(academicClass.name),
              },
            ],
            { session },
          );

          enrollmentDocument = createdEnrollment;
        } else if (
          String(enrollmentDocument.campusId ?? '') !== assignedCampusId
        ) {
          await EnrollmentModel.updateOne(
            {
              _id: enrollmentDocument._id,
              organizationId: idObject(organizationId),
            },
            { $set: { campusId: idObject(assignedCampusId) } },
            { session },
          );
          enrollmentDocument = await EnrollmentModel.findById(
            enrollmentDocument._id,
          )
            .session(session)
            .lean();
        }

        const existingPlacement = await StudentSectionPlacementModel.findOne({
          organizationId: idObject(organizationId),
          studentId: studentDocument._id,
          academicYearId: idObject(academicYearId),
        }).session(session).lean();
        if (existingPlacement) {
          if (String(existingPlacement.classId) !== classId || String(existingPlacement.sectionId) !== sectionId) {
            throw new AppError(409, 'STUDENT_ALREADY_PLACED', 'This student already has a different class or section placement for the selected academic year.');
          }
        } else {
          const lockedSection = await AcademicSectionModel.findOneAndUpdate(
            { _id: idObject(sectionId), organizationId: idObject(organizationId), classId: idObject(classId) },
            { $inc: { placementRevision: 1 } },
            { new: true, session },
          ).select({ capacity: 1 }).lean();
          if (!lockedSection) throw new AppError(404, 'SECTION_NOT_FOUND', 'The selected class section no longer exists.');
          if (typeof lockedSection.capacity === 'number') {
            const sectionOccupancy = await StudentSectionPlacementModel.countDocuments({
              organizationId: idObject(organizationId), sectionId: idObject(sectionId),
              academicYearId: idObject(academicYearId), status: 'active',
            }).session(session);
            if (sectionOccupancy >= lockedSection.capacity)
              throw new AppError(409, 'SECTION_FULL', 'The selected section has reached its capacity. Choose another section.');
          }
          await StudentSectionPlacementModel.create([{
            organizationId: idObject(organizationId),
            studentId: studentDocument._id,
            classId: idObject(classId),
            sectionId: idObject(sectionId),
            academicYearId: idObject(academicYearId),
            campusId: idObject(assignedCampusId),
            status: 'active',
          }], { session });
        }

        const approved = await AdmissionApplicationModel.findOneAndUpdate(
          {
            _id: idObject(applicationId),
            organizationId: idObject(organizationId),
          },
          {
            $set: {
              status: 'enrolled',
              campusId: idObject(assignedCampusId),
              decisionReason: decisionReason ?? 'Enrollment completed after admission confirmation',
            },
            $push: {
              statusHistory: {
                status: 'enrolled',
                note: 'Student record and active enrollment created',
                changedAt: new Date(),
              },
            },
          },
          {
            new: true,
            runValidators: true,
            session,
          },
        ).lean();

        if (!approved) {
          throw new AppError(
            500,
            'APPLICATION_APPROVAL_FAILED',
            'Approval failed while updating the application.',
          );
        }

        result = {
          application: {
            id: String(approved._id),
            organizationId: String(approved.organizationId),
            applicationNumber: approved.applicationNumber ? String(approved.applicationNumber) : undefined,
            campusId: approved.campusId ? String(approved.campusId) : undefined,
            inquiryId: approved.inquiryId ? String(approved.inquiryId) : undefined,
            academicYearId: approved.academicYearId ? String(approved.academicYearId) : undefined,
            classId: approved.classId ? String(approved.classId) : undefined,
            sectionId: approved.sectionId ? String(approved.sectionId) : undefined,
            firstName: String(approved.firstName),
            lastName: String(approved.lastName),
            email: approved.email ? String(approved.email) : undefined,
            phone: approved.phone ? String(approved.phone) : undefined,
            source: approved.source ? String(approved.source) : undefined,
            program: approved.program ? String(approved.program) : undefined,
            dateOfBirth: approved.dateOfBirth
              ? String(approved.dateOfBirth)
              : undefined,
            guardianName: approved.guardianName
              ? String(approved.guardianName)
              : undefined,
            guardianPhone: approved.guardianPhone ? String(approved.guardianPhone) : undefined,
            guardianEmail: approved.guardianEmail ? String(approved.guardianEmail) : undefined,
            guardianRelationship: approved.guardianRelationship ? String(approved.guardianRelationship) as ApplicationRecord['guardianRelationship'] : undefined,
            fatherName: approved.fatherName ? String(approved.fatherName) : undefined,
            motherName: approved.motherName ? String(approved.motherName) : undefined,
            preferredName: approved.preferredName ? String(approved.preferredName) : undefined,
            gender: approved.gender ? String(approved.gender) : undefined,
            nationality: approved.nationality ? String(approved.nationality) : undefined,
            previousSchool: approved.previousSchool ? String(approved.previousSchool) : undefined,
            confirmationFeeStatus: (approved.confirmationFeeStatus as ApplicationRecord['confirmationFeeStatus']) ?? 'not_required',
            confirmedAt: approved.confirmedAt ? new Date(approved.confirmedAt).toISOString() : undefined,
            feePlan: approved.feePlan
              ? (approved.feePlan as ApplicationRecord['feePlan'])
              : undefined,
            status: (approved.status as ApplicationRecord['status']) ?? 'enrolled',
            convertedStudentId: String(studentDocument._id),
            notes: approved.notes ? String(approved.notes) : undefined,
            decisionReason: approved.decisionReason
              ? String(approved.decisionReason)
              : undefined,
            createdAt: new Date(approved.createdAt).toISOString(),
            updatedAt: new Date(approved.updatedAt).toISOString(),
          },

          student: {
            id: String(studentDocument._id),
            organizationId: String(studentDocument.organizationId),
            campusId: studentDocument.campusId
              ? String(studentDocument.campusId)
              : undefined,
            sourceApplicationId: studentDocument.sourceApplicationId
              ? String(studentDocument.sourceApplicationId)
              : undefined,
            firstName: String(studentDocument.firstName),
            lastName: String(studentDocument.lastName),
            preferredName: studentDocument.preferredName
              ? String(studentDocument.preferredName)
              : undefined,
            dateOfBirth: studentDocument.dateOfBirth
              ? new Date(studentDocument.dateOfBirth).toISOString()
              : undefined,
            gender: studentDocument.gender
              ? String(studentDocument.gender)
              : undefined,
            status:
              (studentDocument.status as StudentRecord['status']) ?? 'active',
            contactEmail: studentDocument.contactEmail
              ? String(studentDocument.contactEmail)
              : undefined,
            phone: studentDocument.phone
              ? String(studentDocument.phone)
              : undefined,
            address: studentDocument.address
              ? (studentDocument.address as StudentRecord['address'])
              : undefined,
            emergencyContact: studentDocument.emergencyContact
              ? (studentDocument.emergencyContact as StudentRecord['emergencyContact'])
              : undefined,
            academicHistory: Array.isArray(studentDocument.academicHistory)
              ? (studentDocument.academicHistory as StudentRecord['academicHistory'])
              : undefined,
            guardianIds: convertGuardianArray(studentDocument.guardianIds),
            createdAt: new Date(studentDocument.createdAt).toISOString(),
            updatedAt: new Date(studentDocument.updatedAt).toISOString(),
          },

          enrollment: {
            id: String(enrollmentDocument._id),
            organizationId: String(enrollmentDocument.organizationId),
            studentId: String(enrollmentDocument.studentId),
            campusId: enrollmentDocument.campusId
              ? String(enrollmentDocument.campusId)
              : undefined,
            sourceApplicationId: enrollmentDocument.sourceApplicationId
              ? String(enrollmentDocument.sourceApplicationId)
              : undefined,
            gradeLevel: enrollmentDocument.gradeLevel
              ? String(enrollmentDocument.gradeLevel)
              : undefined,
            startDate: enrollmentDocument.startDate
              ? new Date(enrollmentDocument.startDate).toISOString()
              : undefined,
            endDate: enrollmentDocument.endDate
              ? new Date(enrollmentDocument.endDate).toISOString()
              : undefined,
            status:
              (enrollmentDocument.status as EnrollmentRecord['status']) ??
              'active',
            createdAt: new Date(enrollmentDocument.createdAt).toISOString(),
            updatedAt: new Date(enrollmentDocument.updatedAt).toISOString(),
          },
        };
      });

      if (!result) {
        throw new AppError(
          500,
          'APPLICATION_APPROVAL_FAILED',
          'Application approval did not produce a result.',
        );
      }

      return result;
    } finally {
      await session.endSession();
    }
  }
}
