import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ApiError } from '../api/client.js';
import { Button } from '../components/ui/Button.js';
import { WorkspacePageHeading } from '../components/ui/WorkspacePrimitives.js';
import {
  ErrorState,
  LoadingState,
  PermissionDeniedState,
} from '../components/ui/States.js';
import { useToast } from '../components/ui/ToastProvider.js';
import { getCampuses } from '../organizations/organizations-api.js';
import { listAcademicClasses, listAcademicSections, listAcademicYears } from '../academics/academics-api.js';
import type { AcademicSection } from '../academics/academics-api.js';
import { getOrganizationAccessContext } from '../tenancy/tenancy-api.js';
import { useApplication, useReviewApplication, useUpdateApplicationDocumentChecklist, useVerifyApplicationDocument } from './admissions-queries.js';
import { applicationDocumentUrl, uploadApplicationDocument } from './admissions-api.js';
import type { ApplicationStatus } from './admissions-api.js';

const reviewActions: Partial<
  Record<ApplicationStatus, { status: ApplicationStatus; label: string }[]>
> = {
  draft: [{ status: 'submitted', label: 'Submit for review' }],
  submitted: [
    { status: 'in_review', label: 'Start review' },
    { status: 'information_requested', label: 'Request information' },
    { status: 'accepted', label: 'Accept applicant' },
    { status: 'waitlisted', label: 'Waitlist' },
    { status: 'rejected', label: 'Reject application' },
  ],
  in_review: [
    { status: 'information_requested', label: 'Request information' },
    { status: 'accepted', label: 'Accept applicant' },
    { status: 'waitlisted', label: 'Waitlist' },
    { status: 'rejected', label: 'Reject application' },
  ],
  information_requested: [{ status: 'submitted', label: 'Mark information received' }],
  waitlisted: [
    { status: 'in_review', label: 'Resume review' },
    { status: 'accepted', label: 'Accept from waitlist' },
    { status: 'rejected', label: 'Reject application' },
  ],
  accepted: [{ status: 'confirmation_pending', label: 'Send admission offer' }],
  confirmation_pending: [{ status: 'confirmed', label: 'Confirm admission' }],
  confirmed: [{ status: 'enrolled', label: 'Create student & enroll' }],
  enrolled: [],
  rejected: [],
  withdrawn: [],
  approved: [],
  admitted: [],
};

function apiMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return error.requestId
      ? `${error.message} (Reference: ${error.requestId})`
      : error.message;
  }
  return 'The request could not be completed. Try again.';
}

function statusLabel(status: ApplicationStatus) {
  const labels: Record<ApplicationStatus, string> = {
    draft: 'Draft', submitted: 'Pending review', in_review: 'Under review',
    information_requested: 'Information requested', waitlisted: 'Waitlisted',
    accepted: 'Accepted', confirmation_pending: 'Confirmation pending',
    confirmed: 'Confirmed', enrolled: 'Enrolled', rejected: 'Rejected',
    withdrawn: 'Withdrawn', approved: 'Legacy approved', admitted: 'Legacy admitted',
  };
  return labels[status];
}

export function ApplicationReviewPage() {
  const { organizationId = '', applicationId = '' } = useParams();
  const { showToast } = useToast();
  const [decisionReason, setDecisionReason] = useState('');
  const [selectedCampusId, setSelectedCampusId] = useState('');
  const [selectedSectionId, setSelectedSectionId] = useState('');
  const [confirmationFeeStatus, setConfirmationFeeStatus] = useState<'not_required' | 'pending' | 'confirmed' | 'waived' | undefined>(undefined);
  const [confirmationFeeReference, setConfirmationFeeReference] = useState('');
  const [uploadDocumentType, setUploadDocumentType] = useState('b_form');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [isUploadingDocument, setIsUploadingDocument] = useState(false);
  const access = useQuery({
    queryKey: ['organization-context', organizationId],
    queryFn: () => getOrganizationAccessContext(organizationId),
    enabled: Boolean(organizationId),
    retry: false,
    staleTime: 30_000,
  });
  const campuses = useQuery({
    queryKey: ['organization-campuses', organizationId],
    queryFn: () => getCampuses(organizationId),
    enabled: Boolean(access.data?.permissions.includes('campus.read')),
    retry: false,
  });
  const canRead = access.data?.permissions.includes('admission.read') ?? false;
  const canReview =
    access.data?.permissions.includes('admission.review') ?? false;
  const application = useApplication(
    organizationId,
    applicationId,
    Boolean(canRead),
  );
  const review = useReviewApplication(organizationId, applicationId);
  const verifyDocument = useVerifyApplicationDocument(organizationId, applicationId);
  const updateChecklist = useUpdateApplicationDocumentChecklist(organizationId, applicationId);
  const canReadAcademics = access.data?.permissions.includes('academics.read') ?? false;
  const sectionsQuery = useQuery({
    queryKey: ['academic-sections', organizationId],
    queryFn: () => listAcademicSections(organizationId),
    enabled: Boolean(canReadAcademics),
    staleTime: 60_000,
  });
  const academicYearsQuery = useQuery({
    queryKey: ['academic-years', organizationId],
    queryFn: () => listAcademicYears(organizationId),
    enabled: Boolean(canReadAcademics),
    staleTime: 60_000,
  });
  const academicClassesQuery = useQuery({
    queryKey: ['academic-classes', organizationId],
    queryFn: () => listAcademicClasses(organizationId),
    enabled: Boolean(canReadAcademics),
    staleTime: 60_000,
  });

  if (access.isPending)
    return <LoadingState message="Checking admissions access…" />;
  if (access.isError || !access.data)
    return (
      <ErrorState
        title="Organization unavailable"
        description={apiMessage(access.error)}
        onRetry={() => void access.refetch()}
      />
    );
  if (!canRead) return <PermissionDeniedState />;
  if (application.isPending)
    return <LoadingState message="Loading application…" />;
  if (application.isError || !application.data)
    return (
      <ErrorState
        title="Could not load application"
        description={apiMessage(application.error)}
        onRetry={() => void application.refetch()}
      />
    );

  const record = application.data.application;
  const canCreateStudent = access.data.permissions.includes('student.create');
  const actions = canReview
    ? (reviewActions[record.status] ?? []).filter(
        (action) => action.status !== 'enrolled' || canCreateStudent,
      )
    : [];
  const needsCampusForEnrollment = actions.some(
    (action) => action.status === 'enrolled',
  );
  const assignedCampusId = selectedCampusId || record.campusId;
  const assignedSectionId = selectedSectionId || record.sectionId || '';
  const sectionChoices: AcademicSection[] = (sectionsQuery.data?.items ?? []).filter((section) => section.classId === record.classId);
  const academicYearLabel = academicYearsQuery.data?.items.find((year) => year.id === record.academicYearId)?.name ?? '—';
  const classLabel = academicClassesQuery.data?.items.find((item) => item.id === record.classId)?.name ?? record.program ?? '—';
  const sectionLabel = sectionChoices.find((section) => section.id === record.sectionId)?.name ?? (record.sectionId ? 'Assigned section' : 'To be assigned');
  const effectiveFeeStatus = confirmationFeeStatus ?? record.confirmationFeeStatus ?? 'not_required';
  const canUploadDocuments = Boolean(access.data?.permissions.includes('admission.create')) && ['draft', 'submitted', 'information_requested'].includes(record.status);
  const studentPath = record.convertedStudentId
    ? `/admin/organizations/${encodeURIComponent(organizationId)}/students/${encodeURIComponent(record.convertedStudentId)}`
    : undefined;

  async function uploadDocument() {
    if (!uploadFile) return;
    setIsUploadingDocument(true);
    try {
      await uploadApplicationDocument(organizationId, applicationId, uploadDocumentType, uploadFile);
      await application.refetch();
      setUploadFile(null);
      showToast('Supporting document uploaded for verification.');
    } catch (error) {
      showToast(apiMessage(error));
    } finally {
      setIsUploadingDocument(false);
    }
  }

  function transition(status: ApplicationStatus) {
    review.mutate(
      {
        status,
        ...(status === 'enrolled' && assignedCampusId
          ? { campusId: assignedCampusId, sectionId: assignedSectionId }
          : {}),
        ...(status === 'confirmed'
          ? { confirmationFeeStatus: effectiveFeeStatus, ...(confirmationFeeReference.trim() ? { confirmationFeeReference: confirmationFeeReference.trim() } : {}) }
          : {}),
        ...(decisionReason.trim()
          ? { decisionReason: decisionReason.trim() }
          : {}),
      },
      {
        onSuccess: (result) => {
          showToast(
            status === 'enrolled'
              ? 'Student record created and enrollment completed.'
              : `Application marked ${statusLabel(status).toLowerCase()}.`,
          );
          if (status === 'enrolled' && result.student) {
            setDecisionReason('');
          }
        },
      },
    );
  }

  return (
    <main className="page-stack student-management-page reference-live-module">
      <WorkspacePageHeading
        className="student-page-heading"
        eyebrow="Application review"
        title={`${record.firstName} ${record.lastName}`}
        description={`Application ${record.applicationNumber ?? ''} · Review applicant information and record an admissions decision.`}
        aside={
          <div className="student-page-actions">
            <Link
              className="button button-secondary"
              to={`/admin/organizations/${encodeURIComponent(organizationId)}/admissions`}
            >
              Back to admissions
            </Link>
          </div>
        }
      />

      <section className="student-detail-panel panel">
        <div className="student-detail-heading">
          <h2>Applicant information</h2>
          <span className="status-badge">{statusLabel(record.status)}</span>
        </div>
        <dl className="student-details">
          <div>
            <dt>Applicant</dt>
            <dd>
              {record.firstName} {record.lastName}
            </dd>
          </div>
          <div>
            <dt>Contact email</dt>
            <dd>{record.email ?? '—'}</dd>
          </div>
          <div>
            <dt>Phone</dt>
            <dd>{record.phone ?? '—'}</dd>
          </div>
          <div>
            <dt>Program / grade</dt>
            <dd>{record.program ?? '—'}</dd>
          </div>
          <div>
            <dt>Date of birth</dt>
            <dd>{record.dateOfBirth ?? '—'}</dd>
          </div>
          <div><dt>Preferred name</dt><dd>{record.preferredName ?? '—'}</dd></div>
          <div><dt>Gender / nationality</dt><dd>{[record.gender, record.nationality].filter(Boolean).join(' · ') || '—'}</dd></div>
          <div><dt>Father</dt><dd>{record.fatherName ?? '—'}</dd></div>
          <div><dt>Mother</dt><dd>{record.motherName ?? '—'}</dd></div>
          <div><dt>Primary guardian</dt><dd>{record.guardianName ?? '—'}</dd></div>
          <div><dt>Guardian relationship</dt><dd>{record.guardianRelationship ?? '—'}</dd></div>
          <div><dt>Guardian phone</dt><dd>{record.guardianPhone ?? '—'}</dd></div>
          <div><dt>Guardian email</dt><dd>{record.guardianEmail ?? '—'}</dd></div>
          <div><dt>Guardian CNIC</dt><dd>{record.guardianCnic ?? '—'}</dd></div>
          <div><dt>Previous school</dt><dd>{record.previousSchool ?? '—'}</dd></div>
          <div><dt>Academic year</dt><dd>{academicYearLabel}</dd></div>
          <div><dt>Class / program</dt><dd>{classLabel}</dd></div>
          <div><dt>Section</dt><dd>{sectionLabel}</dd></div>
          <div><dt>Assigned reviewer</dt><dd>{record.assignedReviewerId ? 'Assigned to reviewer' : record.status === 'submitted' ? 'Awaiting reviewer' : 'Not assigned'}</dd></div>
          <div><dt>Address</dt><dd>{[record.address?.line1, record.address?.line2, record.address?.city, record.address?.region, record.address?.country].filter(Boolean).join(', ') || '—'}</dd></div>
          <div>
            <dt>Fee plan</dt>
            <dd>{record.feePlan ?? '—'}</dd>
          </div>
          <div>
            <dt>Campus</dt>
            <dd className="admissions-campus-tag">
              {!record.campusId
                ? '—'
                : (campuses.data?.campuses.find(
                    (campus) => campus.id === record.campusId,
                  )?.name ?? 'Assigned campus')}
            </dd>
          </div>
          <div>
            <dt>Application received</dt>
            <dd>{new Date(record.createdAt).toLocaleDateString()}</dd>
          </div>
          <div>
            <dt>Applicant notes</dt>
            <dd>{record.notes || '—'}</dd>
          </div>
          {record.decisionReason && (
            <div>
              <dt>Decision note</dt>
              <dd>{record.decisionReason}</dd>
            </div>
          )}
        </dl>
        {studentPath && (
          <p>
            <Link className="student-name-link" to={studentPath}>
              View converted student
            </Link>
          </p>
        )}
      </section>

      <section className="student-form-panel panel">
        <div className="student-detail-heading"><h2>Supporting documents</h2></div>
        {(record.documents ?? []).length === 0 ? (
          <p className="muted-copy">No supporting documents have been uploaded yet.</p>
        ) : (
          <div className="admissions-document-list">
            {(record.documents ?? []).map((document) => (
              <div className="admissions-document-row" key={document.id}>
                <div>
                  <a href={applicationDocumentUrl(organizationId, applicationId, document.fileId)} target="_blank" rel="noreferrer">{document.originalName}</a>
                  <small>{document.documentType.replaceAll('_', ' ')} · {(document.size / 1024 / 1024).toFixed(2)} MB</small>
                </div>
                {canReview ? (
                  <select aria-label={`Verification status for ${document.originalName}`} value={document.verificationStatus} disabled={verifyDocument.isPending || record.status === 'enrolled'} onChange={(event) => verifyDocument.mutate({ documentId: document.id, status: event.target.value as 'pending' | 'verified' | 'rejected' })}>
                    <option value="pending">Pending verification</option><option value="verified">Verified</option><option value="rejected">Rejected</option>
                  </select>
                ) : <span className="status-badge">{document.verificationStatus}</span>}
                {document.reviewNote && <small>{document.reviewNote}</small>}
              </div>
            ))}
          </div>
        )}
        {canUploadDocuments && (
          <div className="admissions-document-upload">
            <label htmlFor="reviewDocumentType">Document type</label>
            <select id="reviewDocumentType" value={uploadDocumentType} onChange={(event) => setUploadDocumentType(event.target.value)}>
              <option value="b_form">B-Form / Birth record</option><option value="birth_certificate">Birth certificate</option>
              <option value="parent_cnic">Parent / guardian CNIC</option><option value="student_photo">Student photograph</option>
              <option value="previous_school_report">Previous school result</option><option value="school_leaving_certificate">School leaving certificate</option>
              <option value="transcript">Transcript / marksheet</option><option value="equivalence_certificate">Equivalence certificate</option><option value="other">Other</option>
            </select>
            <label htmlFor="reviewDocumentFile">Choose PDF or image (max 10 MB)</label>
            <input id="reviewDocumentFile" type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp" onChange={(event) => setUploadFile(event.target.files?.[0] ?? null)} />
            <button type="button" disabled={!uploadFile || isUploadingDocument} onClick={uploadDocument}>{isUploadingDocument ? 'Uploading…' : 'Upload document'}</button>
          </div>
        )}
        {record.documentChecklist && record.documentChecklist.length > 0 && (
          <div className="admissions-checklist">
            <h3>Required document checklist</h3>
            {record.documentChecklist.map((item) => (
              <div className="admissions-checklist-row" key={item.documentType}>
                <div>
                  <strong>{item.label}</strong>
                  <small>{item.required ? 'Required' : 'Optional'} · {item.status.replaceAll('_', ' ')}</small>
                  {item.note && <small>{item.note}</small>}
                </div>
                {canReview && item.status !== 'verified' && (
                  <button type="button" disabled={updateChecklist.isPending || record.status === 'enrolled'} onClick={() => updateChecklist.mutate({ documentType: item.documentType, action: item.status === 'waived' ? 'require' : 'waive', note: item.status === 'waived' ? 'Requirement restored by admissions review' : 'Waived by admissions review' })}>
                    {item.status === 'waived' ? 'Require again' : 'Waive requirement'}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
        {verifyDocument.isError && <p className="form-error" role="alert">{apiMessage(verifyDocument.error)}</p>}
        {updateChecklist.isError && <p className="form-error" role="alert">{apiMessage(updateChecklist.error)}</p>}
      </section>

      {record.statusHistory && record.statusHistory.length > 0 && (
        <section className="student-form-panel panel">
          <div className="student-detail-heading"><h2>Application history</h2></div>
          <ol className="admissions-history-list">
            {record.statusHistory.map((entry, index) => (
              <li key={`${entry.status}-${entry.changedAt}-${index}`}>
                <strong>{statusLabel(entry.status)}</strong>
                <time dateTime={entry.changedAt}>{new Date(entry.changedAt).toLocaleString()}</time>
                {entry.note && <p>{entry.note}</p>}
              </li>
            ))}
          </ol>
        </section>
      )}

      {canReview && actions.length > 0 && (
        <section className="student-form-panel panel">
          <div className="student-detail-heading">
            <h2>Review decision</h2>
          </div>
          {needsCampusForEnrollment && (
            <label className="form-field" htmlFor="approvalCampusId">
              <span>Confirm campus for enrollment</span>
              <select
                id="approvalCampusId"
                value={assignedCampusId ?? ''}
                onChange={(event) => setSelectedCampusId(event.target.value)}
                required
              >
                <option value="">Select campus</option>
                {(campuses.data?.campuses ?? []).map((campus) => (
                  <option key={campus.id} value={campus.id}>
                    {campus.name}
                  </option>
                ))}
              </select>
              <small className="muted-copy">
                The student and active enrollment are created only after admission confirmation.
              </small>
              {campuses.isError && (
                <span className="field-error" role="alert">
                  {apiMessage(campuses.error)}
                </span>
              )}
            </label>
          )}
          {needsCampusForEnrollment && (
            <>
              <label className="form-field" htmlFor="enrollmentSectionId">
                <span>Assign class section</span>
                <select id="enrollmentSectionId" value={assignedSectionId} onChange={(event) => setSelectedSectionId(event.target.value)} required>
                  <option value="">Select section</option>
                  {sectionChoices.map((section) => <option key={section.id} value={section.id}>{section.name}</option>)}
                </select>
                {sectionsQuery.isError && <small className="field-error">{apiMessage(sectionsQuery.error)}</small>}
              </label>
              <p className="muted-copy">Academic year: {record.academicYearId ?? 'Not assigned'} · Class: {record.program ?? 'Not assigned'}</p>
            </>
          )}
          {record.status === 'confirmation_pending' && (
            <div className="student-form-grid">
              <label className="form-field" htmlFor="confirmationFeeStatus">
                <span>Admission fee / deposit confirmation</span>
                <select id="confirmationFeeStatus" value={effectiveFeeStatus} onChange={(event) => setConfirmationFeeStatus(event.target.value as 'not_required' | 'pending' | 'confirmed' | 'waived')}>
                  <option value="not_required">Not required by policy</option><option value="pending">Awaiting payment confirmation</option><option value="confirmed">Payment confirmed</option><option value="waived">Waived by authorized staff</option>
                </select>
              </label>
              <label className="form-field" htmlFor="confirmationFeeReference">
                <span>Receipt / reference (optional)</span>
                <input id="confirmationFeeReference" maxLength={80} value={confirmationFeeReference || record.confirmationFeeReference || ''} onChange={(event) => setConfirmationFeeReference(event.target.value)} />
              </label>
            </div>
          )}
          <label className="form-field" htmlFor="decisionReason">
            <span>Decision note {actions.some((action) => ['information_requested', 'waitlisted', 'rejected'].includes(action.status)) ? '(required for request, waitlist or rejection)' : '(optional)'}</span>
            <textarea
              id="decisionReason"
              maxLength={400}
              onChange={(event) => setDecisionReason(event.target.value)}
              value={decisionReason}
              rows={3}
            />
          </label>
          {review.isError && (
            <p className="form-error" role="alert">
              {apiMessage(review.error)}
            </p>
          )}
          <div className="button-row">
            {actions.map((action) => (
              <Button
                disabled={
                  review.isPending ||
                  (['information_requested', 'waitlisted', 'rejected'].includes(action.status) && !decisionReason.trim()) ||
                  (action.status === 'enrolled' && (!assignedCampusId || !assignedSectionId)) ||
                  (action.status === 'confirmed' && effectiveFeeStatus === 'pending')
                }
                key={action.status}
                onClick={() => transition(action.status)}
                variant={action.status === 'rejected' ? 'danger' : 'primary'}
              >
                {review.isPending ? 'Saving…' : action.label}
              </Button>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
