import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../components/ui/ToastProvider.js';
import { ApplicationReviewPage } from './ApplicationReviewPage.js';

const apiMocks = vi.hoisted(() => ({
  listInquiries: vi.fn(),
  listApplications: vi.fn(),
  createInquiry: vi.fn(),
  createApplication: vi.fn(),
  updateInquiryStatus: vi.fn(),
  getApplication: vi.fn(),
  reviewApplication: vi.fn(),
  applicationDocumentUrl: vi.fn(),
  verifyApplicationDocument: vi.fn(),
}));
const accessMocks = vi.hoisted(() => ({
  getOrganizationAccessContext: vi.fn(),
}));
const campusMocks = vi.hoisted(() => ({ getCampuses: vi.fn() }));
const academicMocks = vi.hoisted(() => ({ listAcademicSections: vi.fn() }));

vi.mock('./admissions-api.js', () => apiMocks);
vi.mock('../tenancy/tenancy-api.js', () => accessMocks);
vi.mock('../organizations/organizations-api.js', () => campusMocks);
vi.mock('../academics/academics-api.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../academics/academics-api.js')>();
  return { ...actual, ...academicMocks };
});

const organizationId = '650000000000000000000001';
const applicationId = '650000000000000000000002';
const studentId = '650000000000000000000003';
let currentStatus: 'submitted' | 'in_review' | 'accepted' | 'confirmation_pending' | 'confirmed' | 'enrolled' = 'submitted';
let reviewCompleted = false;

function renderReviewPage() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MemoryRouter
          initialEntries={[
            `/admin/organizations/${organizationId}/admissions/applications/${applicationId}`,
          ]}
        >
          <Routes>
            <Route
              path="/admin/organizations/:organizationId/admissions/applications/:applicationId"
              element={<ApplicationReviewPage />}
            />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

describe('application review page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentStatus = 'submitted';
    reviewCompleted = false;
    accessMocks.getOrganizationAccessContext.mockResolvedValue({
      organizationId,
      role: 'organization_admin',
      permissions: ['admission.read', 'admission.review', 'student.create', 'campus.read', 'academics.read'],
      campusIds: [],
    });
    campusMocks.getCampuses.mockResolvedValue({ campuses: [{ id: '650000000000000000000004', name: 'Main Campus' }] });
    academicMocks.listAcademicSections.mockResolvedValue({ items: [{ id: '650000000000000000000005', classId: '650000000000000000000006', name: 'A' }] });
    apiMocks.getApplication.mockImplementation(async () => ({
      application: {
        id: applicationId, applicationNumber: 'ADM-26-00001', firstName: 'Nora', lastName: 'Ali',
        status: currentStatus, campusId: '650000000000000000000004',
        academicYearId: '650000000000000000000007', classId: '650000000000000000000006',
        sectionId: '650000000000000000000005', program: 'Year 5',
        ...(reviewCompleted ? { convertedStudentId: studentId } : {}),
        createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
      },
    }));
    apiMocks.reviewApplication.mockImplementation(async (_org, _id, input) => {
      currentStatus = input.status;
      if (input.status === 'enrolled') reviewCompleted = true;
      return {
        application: { id: applicationId, firstName: 'Nora', lastName: 'Ali', status: currentStatus, ...(reviewCompleted ? { convertedStudentId: studentId } : {}) },
        ...(reviewCompleted ? { student: { id: studentId, firstName: 'Nora', lastName: 'Ali' } } : {}),
      };
    });
  });

  it('keeps acceptance and confirmation separate, then enrolls the confirmed applicant', async () => {
    const user = userEvent.setup();
    renderReviewPage();
    await user.click(await screen.findByRole('button', { name: 'Start review' }));
    await user.click(await screen.findByRole('button', { name: 'Accept applicant' }));
    expect(screen.queryByRole('link', { name: 'View converted student' })).not.toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Send admission offer' }));
    await user.click(await screen.findByRole('button', { name: 'Confirm admission' }));
    expect(screen.queryByRole('link', { name: 'View converted student' })).not.toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Create student & enroll' }));

    expect(apiMocks.reviewApplication).toHaveBeenLastCalledWith(
      organizationId, applicationId,
      { status: 'enrolled', campusId: '650000000000000000000004', sectionId: '650000000000000000000005' },
    );
    expect(await screen.findByText('Student record created and enrollment completed.')).toBeVisible();
    expect(await screen.findByRole('link', { name: 'View converted student' })).toHaveAttribute(
      'href', `/admin/organizations/${organizationId}/students/${studentId}`,
    );
    expect(document.body).not.toHaveTextContent(studentId);
  });

  it('keeps legacy approved records readable without offering a second conversion', async () => {
    apiMocks.getApplication.mockResolvedValue({
      application: { id: applicationId, firstName: 'Nora', lastName: 'Ali', status: 'approved', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' },
    });
    renderReviewPage();
    expect(await screen.findByText('Legacy approved')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Create student & enroll' })).not.toBeInTheDocument();
    expect(apiMocks.reviewApplication).not.toHaveBeenCalled();
  });

  it('does not show review actions to a read-only admissions user', async () => {
    accessMocks.getOrganizationAccessContext.mockResolvedValue({
      organizationId,
      role: 'admissions_reception',
      permissions: ['admission.read'],
      campusIds: [],
    });
    renderReviewPage();

    expect(await screen.findByText('Applicant information')).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Start review' }),
    ).not.toBeInTheDocument();
  });
});
