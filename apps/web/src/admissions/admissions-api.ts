import { API_BASE_URL, apiRequest } from '../api/client.js';

export type InquiryStatus =
  'new' | 'contacted' | 'qualified' | 'converted' | 'closed';
export type ApplicationStatus =
  | 'draft'
  | 'submitted'
  | 'in_review'
  | 'information_requested'
  | 'waitlisted'
  | 'accepted'
  | 'confirmation_pending'
  | 'confirmed'
  | 'enrolled'
  | 'rejected'
  | 'withdrawn'
  | 'approved'
  | 'admitted';

export interface InquiryRecord {
  id: string;
  campusId?: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  source?: string;
  status: InquiryStatus;
  gradeLevelInterest?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ApplicationDocumentRecord {
  id: string;
  documentType: string;
  fileId: string;
  originalName: string;
  contentType: string;
  size: number;
  verificationStatus: 'pending' | 'verified' | 'rejected';
  reviewNote?: string;
  uploadedAt: string;
  verifiedAt?: string;
}

export interface ApplicationDocumentChecklistItem {
  documentType: string;
  label: string;
  required: boolean;
  status: 'missing' | 'uploaded' | 'verified' | 'rejected' | 'waived';
  note?: string;
  updatedAt: string;
}

export interface ApplicationRecord {
  id: string;
  applicationNumber?: string;
  campusId?: string;
  inquiryId?: string;
  convertedStudentId?: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  source?: string;
  program?: string;
  dateOfBirth?: string;
  guardianName?: string;
  guardianPhone?: string;
  guardianEmail?: string;
  guardianRelationship?: 'father' | 'mother' | 'guardian' | 'other';
  guardianCnic?: string;
  fatherName?: string;
  motherName?: string;
  preferredName?: string;
  gender?: string;
  nationality?: string;
  previousSchool?: string;
  address?: { line1?: string; line2?: string; city?: string; region?: string; postalCode?: string; country?: string };
  academicYearId?: string;
  classId?: string;
  sectionId?: string;
  assignedReviewerId?: string;
  documents?: ApplicationDocumentRecord[];
  documentChecklist?: ApplicationDocumentChecklistItem[];
  statusHistory?: Array<{ status: ApplicationStatus; note?: string; changedAt: string; changedByRole?: string }>;
  confirmationFeeStatus?: 'not_required' | 'pending' | 'confirmed' | 'waived';
  confirmationFeeReference?: string;
  confirmedAt?: string;
  feePlan?: 'Standard' | 'Scholarship' | 'Sibling plan';
  status: ApplicationStatus;
  notes?: string;
  decisionReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PageResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface InquiryInput {
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  source?: string;
  gradeLevelInterest?: string;
  campusId?: string;
  notes?: string;
}

export interface ApplicationInput {
  inquiryId?: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  source?: string;
  preferredCampusId?: string;
  program?: string;
  dateOfBirth?: string;
  guardianName?: string;
  guardianPhone?: string;
  guardianEmail?: string;
  guardianRelationship?: 'father' | 'mother' | 'guardian' | 'other';
  guardianCnic?: string;
  fatherName?: string;
  motherName?: string;
  preferredName?: string;
  gender?: string;
  nationality?: string;
  previousSchool?: string;
  address?: { line1?: string; line2?: string; city?: string; region?: string; postalCode?: string; country?: string };
  academicYearId?: string;
  classId?: string;
  sectionId?: string;
  confirmationFeeStatus?: 'not_required' | 'pending' | 'confirmed' | 'waived';
  confirmationFeeReference?: string;
  feePlan?: 'Standard' | 'Scholarship' | 'Sibling plan';
  status?: ApplicationStatus;
  notes?: string;
}

export interface AdmissionsQuery {
  search: string;
  status?: InquiryStatus | ApplicationStatus;
  page: number;
  pageSize: number;
}

interface AdmissionsResponse {
  inquiries: PageResult<InquiryRecord>;
  applications: PageResult<ApplicationRecord>;
}

const admissionsPath = (organizationId: string) =>
  `/organizations/${encodeURIComponent(organizationId)}/admissions`;

export async function listInquiries(
  organizationId: string,
  input: AdmissionsQuery,
): Promise<PageResult<InquiryRecord>> {
  const query = new URLSearchParams({
    page: String(input.page),
    pageSize: String(input.pageSize),
  });
  if (input.search.trim()) query.set('search', input.search.trim());
  if (input.status) query.set('inquiryStatus', input.status);
  const response = await apiRequest<AdmissionsResponse>(
    `${admissionsPath(organizationId)}?${query}`,
  );
  return response.inquiries;
}

export async function listApplications(
  organizationId: string,
  input: AdmissionsQuery,
): Promise<PageResult<ApplicationRecord>> {
  const query = new URLSearchParams({
    page: String(input.page),
    pageSize: String(input.pageSize),
  });
  if (input.search.trim()) query.set('search', input.search.trim());
  if (input.status) query.set('applicationStatus', input.status);
  const response = await apiRequest<AdmissionsResponse>(
    `${admissionsPath(organizationId)}?${query}`,
  );
  return response.applications;
}

export function createInquiry(
  organizationId: string,
  input: InquiryInput,
): Promise<{ inquiry: InquiryRecord }> {
  return apiRequest<{ inquiry: InquiryRecord }>(
    `${admissionsPath(organizationId)}/inquiries`,
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  );
}

export function updateInquiryStatus(
  organizationId: string,
  inquiryId: string,
  status: InquiryStatus,
): Promise<{ inquiry: InquiryRecord }> {
  return apiRequest<{ inquiry: InquiryRecord }>(
    `${admissionsPath(organizationId)}/inquiries/${encodeURIComponent(inquiryId)}`,
    { method: 'PATCH', body: JSON.stringify({ status }) },
  );
}

export function createApplication(
  organizationId: string,
  input: ApplicationInput,
): Promise<{ application: ApplicationRecord }> {
  return apiRequest<{ application: ApplicationRecord }>(
    `${admissionsPath(organizationId)}/applications`,
    { method: 'POST', body: JSON.stringify(input) },
  );
}

export function getApplication(
  organizationId: string,
  applicationId: string,
): Promise<{ application: ApplicationRecord }> {
  return apiRequest<{ application: ApplicationRecord }>(
    `${admissionsPath(organizationId)}/applications/${encodeURIComponent(applicationId)}`,
  );
}

export function reviewApplication(
  organizationId: string,
  applicationId: string,
  input: {
    status: ApplicationStatus;
    decisionReason?: string;
    campusId?: string;
    confirmationFeeStatus?: 'not_required' | 'pending' | 'confirmed' | 'waived';
    confirmationFeeReference?: string;
    academicYearId?: string;
    classId?: string;
    sectionId?: string;
  },
): Promise<{
  application: ApplicationRecord;
  student?: { id: string; firstName: string; lastName: string };
}> {
  return apiRequest(
    `${admissionsPath(organizationId)}/applications/${encodeURIComponent(applicationId)}`,
    { method: 'PATCH', body: JSON.stringify(input) },
  );
}

export function uploadApplicationDocument(
  organizationId: string,
  applicationId: string,
  documentType: string,
  file: File,
): Promise<{ document: ApplicationDocumentRecord }> {
  const filename = encodeURIComponent(file.name);
  return apiRequest(
    `${admissionsPath(organizationId)}/applications/${encodeURIComponent(applicationId)}/documents/${encodeURIComponent(documentType)}?filename=${filename}`,
    { method: 'POST', body: file, headers: { 'Content-Type': file.type } },
  );
}

export function applicationDocumentUrl(
  organizationId: string,
  applicationId: string,
  fileId: string,
): string {
  return `${API_BASE_URL}${admissionsPath(organizationId)}/applications/${encodeURIComponent(applicationId)}/documents/${encodeURIComponent(fileId)}`;
}

export function updateApplicationDocumentChecklist(
  organizationId: string,
  applicationId: string,
  documentType: string,
  input: { action: 'waive' | 'require'; note?: string },
): Promise<{ application: ApplicationRecord }> {
  return apiRequest(
    `${admissionsPath(organizationId)}/applications/${encodeURIComponent(applicationId)}/checklist/${encodeURIComponent(documentType)}`,
    { method: 'PATCH', body: JSON.stringify(input) },
  );
}

export function verifyApplicationDocument(
  organizationId: string,
  applicationId: string,
  documentId: string,
  input: { status: 'pending' | 'verified' | 'rejected'; reviewNote?: string },
): Promise<{ application: ApplicationRecord }> {
  return apiRequest(
    `${admissionsPath(organizationId)}/applications/${encodeURIComponent(applicationId)}/documents/${encodeURIComponent(documentId)}`,
    { method: 'PATCH', body: JSON.stringify(input) },
  );
}

export function deleteApplicationDocument(
  organizationId: string,
  applicationId: string,
  documentId: string,
): Promise<void> {
  return apiRequest(
    `${admissionsPath(organizationId)}/applications/${encodeURIComponent(applicationId)}/documents/${encodeURIComponent(documentId)}`,
    { method: 'DELETE' },
  );
}
