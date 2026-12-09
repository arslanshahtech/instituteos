import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../components/ui/ToastProvider.js';
import { AdmissionsListPage, NewApplicationPage } from './AdmissionsListPage.js';
import type { ApplicationRecord, InquiryRecord } from './admissions-api.js';

const apiMocks = vi.hoisted(() => ({
  listInquiries: vi.fn(),
  listApplications: vi.fn(),
  createInquiry: vi.fn(),
  createApplication: vi.fn(),
  updateInquiryStatus: vi.fn(),
  getApplication: vi.fn(),
  reviewApplication: vi.fn(),
  uploadApplicationDocument: vi.fn(),
  applicationDocumentUrl: vi.fn(),
  verifyApplicationDocument: vi.fn(),
  deleteApplicationDocument: vi.fn(),
}));
const accessMocks = vi.hoisted(() => ({
  getOrganizationAccessContext: vi.fn(),
}));
const campusMocks = vi.hoisted(() => ({ getCampuses: vi.fn() }));
const academicMocks = vi.hoisted(() => ({ listAcademicYears: vi.fn(), listAcademicClasses: vi.fn(), listAcademicSections: vi.fn() }));

vi.mock('./admissions-api.js', () => apiMocks);
vi.mock('../tenancy/tenancy-api.js', () => accessMocks);
vi.mock('../academics/academics-api.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../academics/academics-api.js')>();
  return { ...actual, ...academicMocks };
});
vi.mock('../organizations/organizations-api.js', async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import('../organizations/organizations-api.js')
    >();
  return { ...actual, getCampuses: campusMocks.getCampuses };
});

const organizationId = '650000000000000000000001';
const inquiry: InquiryRecord = {
  id: '650000000000000000000002',
  firstName: 'Nora',
  lastName: 'Ali',
  email: 'nora@example.test',
  status: 'new',
  gradeLevelInterest: 'Year 4',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};
const application: ApplicationRecord = {
  id: '650000000000000000000003',
  firstName: 'Nora',
  lastName: 'Ali',
  fatherName: 'Imran Ali',
  applicationNumber: 'ADM-26-00001',
  status: 'submitted',
  createdAt: '2026-01-02T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
};

function renderAdmissionsPage() {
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
          initialEntries={[`/admin/organizations/${organizationId}/admissions`]}
        >
          <Routes>
            <Route
              path="/admin/organizations/:organizationId/admissions"
              element={<AdmissionsListPage />}
            />
            <Route
              path="/admin/organizations/:organizationId/admissions/applications/new"
              element={<NewApplicationPage />}
            />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

describe('Admissions list page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    accessMocks.getOrganizationAccessContext.mockResolvedValue({
      organizationId,
      role: 'organization_admin',
      permissions: ['admission.read', 'admission.create', 'admission.review', 'academics.read'],
      campusIds: [],
    });
    campusMocks.getCampuses.mockResolvedValue({ campuses: [] });
    academicMocks.listAcademicYears.mockResolvedValue({ items: [{ id: 'year-1', name: '2026-2027', status: 'active' }] });
    academicMocks.listAcademicClasses.mockResolvedValue({ items: [{ id: 'class-1', campusId: 'campus-1', name: 'Year 5', programName: 'Year 5' }] });
    academicMocks.listAcademicSections.mockResolvedValue({ items: [{ id: 'section-1', classId: 'class-1', name: 'A' }] });
    apiMocks.listInquiries.mockResolvedValue({
      items: [inquiry],
      total: 1,
      page: 1,
      pageSize: 20,
    });
    apiMocks.listApplications.mockResolvedValue({
      items: [application],
      total: 1,
      page: 1,
      pageSize: 20,
    });
    apiMocks.createInquiry.mockResolvedValue({ inquiry });
    apiMocks.createApplication.mockResolvedValue({ application });
    apiMocks.updateInquiryStatus.mockResolvedValue({ inquiry });
  });

  it('shows a compact application register and opens a dedicated application form', async () => {
    renderAdmissionsPage();
    expect(await screen.findAllByText('Nora Ali')).not.toHaveLength(0);
    expect(
      screen.queryByRole('heading', { name: 'New Admission Form' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'New application' })).toHaveAttribute(
      'href',
      `/admin/organizations/${organizationId}/admissions/applications/new`,
    );
    expect(
      screen.getByRole('heading', { name: 'Application Register' }),
    ).toBeVisible();
    expect(
      screen.getAllByText('Pending review', { selector: '.status-badge' }),
    ).not.toHaveLength(0);
    expect(screen.getByRole('columnheader', { name: 'Applicant' })).toBeVisible();
    expect(screen.getByRole('columnheader', { name: 'Class' })).toBeVisible();
    expect(screen.getByRole('columnheader', { name: 'Application ID' })).toBeVisible();
    expect(screen.getByRole('columnheader', { name: 'Applied' })).toBeVisible();
    expect(screen.getByRole('columnheader', { name: 'Status' })).toBeVisible();
    expect(screen.getByRole('columnheader', { name: 'Action' })).toBeVisible();
    expect(screen.getByText('ADM-26-00001')).toBeVisible();
    expect(screen.getByText('Father: Imran Ali')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Open Nora Ali application' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'View application' })).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'View Nora Ali application' }),
    ).toHaveAttribute(
      'href',
      `/admin/organizations/${organizationId}/admissions/applications/${application.id}`,
    );
    expect(
      screen.getByRole('button', { name: 'Inquiries' }),
    ).toBeVisible();
    expect(apiMocks.listApplications).toHaveBeenCalledWith(
      organizationId,
      expect.objectContaining({ page: 1, pageSize: 20 }),
    );
    expect(apiMocks.listInquiries).not.toHaveBeenCalled();
  });

  it('submits an application with only student and father names required', async () => {
    const user = userEvent.setup();
    renderAdmissionsPage();
    await screen.findAllByText('Nora Ali');
    await user.click(screen.getByRole('link', { name: 'New application' }));
    await screen.findByRole('heading', { name: 'New application' });
    await user.type(screen.getByLabelText('Student full name *'), 'Rina Patel');
    await user.type(screen.getByLabelText('Father name *'), 'Raj Patel');
    await user.click(screen.getByRole('button', { name: 'Submit application' }));

    await waitFor(() => expect(apiMocks.createApplication).toHaveBeenCalledWith(
      organizationId,
      expect.objectContaining({
        firstName: 'Rina',
        lastName: 'Patel',
        status: 'submitted',
        fatherName: 'Raj Patel',
      }),
    ));
    expect(await screen.findByText('Application ADM-26-00001 submitted for review.')).toBeVisible();
    expect(apiMocks.createInquiry).not.toHaveBeenCalled();
  });

  it('validates the admission form and does not submit incomplete data', async () => {
    const user = userEvent.setup();
    renderAdmissionsPage();
    await screen.findAllByText('Nora Ali');
    await user.click(screen.getByRole('link', { name: 'New application' }));
    await user.click(
      screen.getByRole('button', { name: 'Submit application' }),
    );

    expect(
      await screen.findByText('Enter the student’s full name.'),
    ).toBeVisible();
    expect(screen.getByText('Enter the father’s name.')).toBeVisible();
    expect(screen.queryByText('Select the date of birth.')).not.toBeInTheDocument();
    expect(screen.queryByText('Select a class or grade.')).not.toBeInTheDocument();
    expect(apiMocks.createApplication).not.toHaveBeenCalled();
  });

  it('opens application review records without rendering their internal ids', async () => {
    renderAdmissionsPage();
    expect(
      await screen.findByRole('link', { name: 'Open Nora Ali application' }),
    ).toHaveAttribute(
      'href',
      `/admin/organizations/${organizationId}/admissions/applications/${application.id}`,
    );
    expect(document.body).not.toHaveTextContent(application.id);
  });
});
