import { lazy } from 'react';
import {
  createBrowserRouter,
  createMemoryRouter,
  Navigate,
} from 'react-router-dom';
import type { RouteObject } from 'react-router-dom';
import { RouteErrorPage } from '../components/ui/RouteErrorPage.js';
import {
  AccountantLayout,
  AdminLayout,
  ParentLayout,
  PlatformLayout,
  StudentLayout,
  TeacherLayout,
} from '../layouts/RoleLayouts.js';
import { ProtectedRoute } from '../auth/ProtectedRoute.js';

// Route pages are loaded only when a user opens that route. Keeping these
// imports lazy prevents the initial page from downloading every school module.
const ParentPortalPage = lazy(() =>
  import('../pages/ParentPortalPage.js').then((module) => ({
    default: module.ParentPortalPage,
  })),
);
const StudentPortalPage = lazy(() =>
  import('../pages/ParentPortalPage.js').then((module) => ({
    default: module.StudentPortalPage,
  })),
);
const FoundationsPage = lazy(() =>
  import('../pages/FoundationsPage.js').then((module) => ({
    default: module.FoundationsPage,
  })),
);
const NotFoundPage = lazy(() =>
  import('../pages/NotFoundPage.js').then((module) => ({
    default: module.NotFoundPage,
  })),
);
const OverviewPage = lazy(() =>
  import('../pages/OverviewPage.js').then((module) => ({
    default: module.OverviewPage,
  })),
);
const LandingPage = lazy(() =>
  import('../pages/LandingPage.js').then((module) => ({
    default: module.LandingPage,
  })),
);
const PlatformOverviewPage = lazy(() =>
  import('../pages/PlatformOverviewPage.js').then((module) => ({
    default: module.PlatformOverviewPage,
  })),
);
const WorkspaceRedirectPage = lazy(() =>
  import('../pages/WorkspaceRedirectPage.js').then((module) => ({
    default: module.WorkspaceRedirectPage,
  })),
);
const RoleDemoModulePage = lazy(() =>
  import('../pages/RoleDemoModulePage.js').then((module) => ({
    default: module.RoleDemoModulePage,
  })),
);
const OrganizationContextPage = lazy(() =>
  import('../pages/OrganizationContextPage.js').then((module) => ({
    default: module.OrganizationContextPage,
  })),
);
const AcceptOrganizationInvitationPage = lazy(() =>
  import('../pages/organizations/OrganizationPages.js').then((module) => ({
    default: module.AcceptOrganizationInvitationPage,
  })),
);
const MyOrganizationsPage = lazy(() =>
  import('../pages/organizations/OrganizationPages.js').then((module) => ({
    default: module.MyOrganizationsPage,
  })),
);
const OrganizationAdminPage = lazy(() =>
  import('../pages/organizations/OrganizationPages.js').then((module) => ({
    default: module.OrganizationAdminPage,
  })),
);
const AdmissionsListPage = lazy(() =>
  import('../admissions/AdmissionsListPage.js').then((module) => ({
    default: module.AdmissionsListPage,
  })),
);
const ApplicationReviewPage = lazy(() =>
  import('../admissions/ApplicationReviewPage.js').then((module) => ({
    default: module.ApplicationReviewPage,
  })),
);
const NewApplicationPage = lazy(() =>
  import('../admissions/AdmissionsListPage.js').then((module) => ({
    default: module.NewApplicationPage,
  })),
);
const EnrollmentWizardPage = lazy(() =>
  import('../students/EnrollmentWizardPage.js').then((module) => ({
    default: module.EnrollmentWizardPage,
  })),
);
const StudentPromotionPage = lazy(() =>
  import('../admissions/StudentPromotionPage.js').then((module) => ({
    default: module.StudentPromotionPage,
  })),
);
const StudentCreatePage = lazy(() =>
  import('../students/StudentPages.js').then((module) => ({
    default: module.StudentCreatePage,
  })),
);
const StudentDetailPage = lazy(() =>
  import('../students/StudentPages.js').then((module) => ({
    default: module.StudentDetailPage,
  })),
);
const StudentEditPage = lazy(() =>
  import('../students/StudentPages.js').then((module) => ({
    default: module.StudentEditPage,
  })),
);
const StudentsListPage = lazy(() =>
  import('../students/StudentPages.js').then((module) => ({
    default: module.StudentsListPage,
  })),
);
const StudentImportPage = lazy(() =>
  import('../students/StudentImportPage.js').then((module) => ({
    default: module.StudentImportPage,
  })),
);
const FamiliesListPage = lazy(() =>
  import('../families/FamiliesPages.js').then((module) => ({
    default: module.FamiliesListPage,
  })),
);
const FamilyDetailPage = lazy(() =>
  import('../families/FamiliesPages.js').then((module) => ({
    default: module.FamilyDetailPage,
  })),
);
const FamilyContactCreatePage = lazy(() =>
  import('../families/FamilyContactsPages.js').then((module) => ({
    default: module.FamilyContactCreatePage,
  })),
);
const FamilyContactDetailPage = lazy(() =>
  import('../families/FamilyContactsPages.js').then((module) => ({
    default: module.FamilyContactDetailPage,
  })),
);
const FamilyContactEditPage = lazy(() =>
  import('../families/FamilyContactsPages.js').then((module) => ({
    default: module.FamilyContactEditPage,
  })),
);
const FamilyContactsListPage = lazy(() =>
  import('../families/FamilyContactsPages.js').then((module) => ({
    default: module.FamilyContactsListPage,
  })),
);

const AcademicImportPage = lazy(() =>
  import('../academics/AcademicImportPage.js').then((module) => ({
    default: module.AcademicImportPage,
  })),
);
const AcademicsDashboard = lazy(() =>
  import('../academics/AcademicsDashboard.js').then((module) => ({
    default: module.AcademicsDashboard,
  })),
);
const AttendanceDashboard = lazy(() =>
  import('../attendance/AttendanceDashboard.js').then((module) => ({
    default: module.AttendanceDashboard,
  })),
);
const TeacherStudentsPage = lazy(() =>
  import('../attendance/TeacherStudentsPage.js').then((module) => ({
    default: module.TeacherStudentsPage,
  })),
);
const ExaminationDashboard = lazy(() =>
  import('../examinations/ExaminationDashboard.js').then((module) => ({
    default: module.ExaminationDashboard,
  })),
);
const EventsHolidaysPage = lazy(() =>
  import('../events-holidays/EventsHolidaysPage.js').then((module) => ({
    default: module.EventsHolidaysPage,
  })),
);
const HomeworkTestsPage = lazy(() =>
  import('../homework/HomeworkTestsPage.js').then((module) => ({
    default: module.HomeworkTestsPage,
  })),
);
const FinanceDashboard = lazy(() =>
  import('../finance/FinanceDashboard.js').then((module) => ({
    default: module.FinanceDashboard,
  })),
);
const PayrollDashboard = lazy(() =>
  import('../finance/PayrollDashboard.js').then((module) => ({
    default: module.PayrollDashboard,
  })),
);
const CommunicationsDashboard = lazy(() =>
  import('../communications/CommunicationsDashboard.js').then((module) => ({
    default: module.CommunicationsDashboard,
  })),
);
const ReportsDashboard = lazy(() =>
  import('../reporting/ReportsDashboard.js').then((module) => ({
    default: module.ReportsDashboard,
  })),
);
const SettingsPage = lazy(() =>
  import('../settings/SettingsPage.js').then((module) => ({
    default: module.SettingsPage,
  })),
);
const StaffImportPage = lazy(() =>
  import('../staff/StaffImportPage.js').then((module) => ({
    default: module.StaffImportPage,
  })),
);
const StaffCreatePage = lazy(() =>
  import('../staff/StaffPages.js').then((module) => ({
    default: module.StaffCreatePage,
  })),
);
const StaffDetailPage = lazy(() =>
  import('../staff/StaffPages.js').then((module) => ({
    default: module.StaffDetailPage,
  })),
);
const StaffEditPage = lazy(() =>
  import('../staff/StaffPages.js').then((module) => ({
    default: module.StaffEditPage,
  })),
);
const StaffListPage = lazy(() =>
  import('../staff/StaffPages.js').then((module) => ({
    default: module.StaffListPage,
  })),
);
const StaffSetupPage = lazy(() =>
  import('../staff/StaffSetupPage.js').then((module) => ({
    default: module.StaffSetupPage,
  })),
);
const TeacherTimetablePage = lazy(() =>
  import('../staff/TeacherTimetablePage.js').then((module) => ({
    default: module.TeacherTimetablePage,
  })),
);
const ForgotPasswordPage = lazy(() =>
  import('../pages/auth/AuthPages.js').then((module) => ({
    default: module.ForgotPasswordPage,
  })),
);
const LoginPage = lazy(() =>
  import('../pages/auth/AuthPages.js').then((module) => ({
    default: module.LoginPage,
  })),
);
const RegistrationPage = lazy(() =>
  import('../pages/auth/AuthPages.js').then((module) => ({
    default: module.RegistrationPage,
  })),
);
const ResetPasswordPage = lazy(() =>
  import('../pages/auth/AuthPages.js').then((module) => ({
    default: module.ResetPasswordPage,
  })),
);
const VerificationPendingPage = lazy(() =>
  import('../pages/auth/AuthPages.js').then((module) => ({
    default: module.VerificationPendingPage,
  })),
);
const VerifyEmailPage = lazy(() =>
  import('../pages/auth/AuthPages.js').then((module) => ({
    default: module.VerifyEmailPage,
  })),
);

const roleRoutes: RouteObject[] = [
  {
    path: '/platform',
    element: <PlatformLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <PlatformOverviewPage /> },
      { path: 'foundations', element: <FoundationsPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    path: '/admin',
    element: <AdminLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      {
        path: 'dashboard',
        element: <WorkspaceRedirectPage expectedWorkspace="admin" />,
      },
      { index: true, element: <MyOrganizationsPage redirectSingle /> },
      { path: 'foundations', element: <FoundationsPage /> },
      { path: 'organizations', element: <MyOrganizationsPage /> },
      {
        path: 'organizations/onboarding',
        element: <Navigate to="/admin/organizations" replace />,
      },
      { path: 'organizations/preview', element: <OverviewPage /> },
      {
        path: 'organizations/preview/:previewModule',
        element: <RoleDemoModulePage />,
      },
      {
        path: 'organizations/:organizationId/preview/:previewModule',
        element: <RoleDemoModulePage />,
      },
      {
        path: 'organizations/:organizationId/dashboard',
        element: <Navigate to=".." relative="path" replace />,
      },
      {
        path: 'organizations/:organizationId',
        element: <OrganizationAdminPage />,
      },
      {
        path: 'organizations/:organizationId/admissions',
        element: <AdmissionsListPage />,
      },
      {
        path: 'organizations/:organizationId/admissions/applications/new',
        element: <NewApplicationPage />,
      },
      {
        path: 'organizations/:organizationId/admissions/applications/:applicationId',
        element: <ApplicationReviewPage />,
      },
      {
        path: 'organizations/:organizationId/admissions/enroll',
        element: <EnrollmentWizardPage />,
      },
      {
        path: 'organizations/:organizationId/admissions/promote',
        element: <StudentPromotionPage />,
      },
      {
        path: 'organizations/:organizationId/academics',
        element: <AcademicsDashboard />,
      },
      {
        path: 'organizations/:organizationId/academics/import',
        element: <AcademicImportPage />,
      },
      {
        path: 'organizations/:organizationId/attendance',
        element: <AttendanceDashboard />,
      },
      {
        path: 'organizations/:organizationId/examinations',
        element: <ExaminationDashboard />,
      },
      {
        path: 'organizations/:organizationId/events-holidays',
        element: <EventsHolidaysPage />,
      },
      {
        path: 'organizations/:organizationId/homework-tests',
        element: <HomeworkTestsPage />,
      },
      {
        path: 'organizations/:organizationId/finance',
        element: <FinanceDashboard />,
      },
      {
        path: 'organizations/:organizationId/payroll',
        element: <PayrollDashboard />,
      },
      {
        path: 'organizations/:organizationId/concessions',
        element: <Navigate to="../finance?tab=concessions" replace />,
      },
      {
        path: 'organizations/:organizationId/communications',
        element: <Navigate to="messages" replace />,
      },
      {
        path: 'organizations/:organizationId/communications/messages',
        element: <CommunicationsDashboard />,
      },
      {
        path: 'organizations/:organizationId/communications/announcements',
        element: <CommunicationsDashboard />,
      },
      {
        path: 'organizations/:organizationId/reports',
        element: <ReportsDashboard />,
      },
      {
        path: 'organizations/:organizationId/settings',
        element: <SettingsPage />,
      },
      {
        path: 'organizations/:organizationId/profile',
        element: <Navigate to="../settings" replace />,
      },
      {
        path: 'organizations/:organizationId/families',
        element: <FamiliesListPage />,
      },
      {
        path: 'organizations/:organizationId/families/:familyId',
        element: <FamilyDetailPage />,
      },
      {
        path: 'organizations/:organizationId/guardians',
        element: <FamilyContactsListPage />,
      },
      {
        path: 'organizations/:organizationId/family-contacts',
        element: <FamilyContactsListPage />,
      },
      {
        path: 'organizations/:organizationId/family-contacts/new',
        element: <FamilyContactCreatePage />,
      },
      {
        path: 'organizations/:organizationId/family-contacts/:guardianId/edit',
        element: <FamilyContactEditPage />,
      },
      {
        path: 'organizations/:organizationId/family-contacts/:guardianId',
        element: <FamilyContactDetailPage />,
      },
      {
        path: 'organizations/:organizationId/students',
        element: <StudentsListPage />,
      },
      {
        path: 'organizations/:organizationId/students/import',
        element: <StudentImportPage />,
      },
      {
        path: 'organizations/:organizationId/students/new',
        element: <StudentCreatePage />,
      },
      {
        path: 'organizations/:organizationId/students/:studentId/edit',
        element: <StudentEditPage />,
      },
      {
        path: 'organizations/:organizationId/students/:studentId',
        element: <StudentDetailPage />,
      },
      {
        path: 'organizations/:organizationId/staff',
        element: <StaffListPage />,
      },
      {
        path: 'organizations/:organizationId/staff/setup',
        element: <StaffSetupPage />,
      },
      {
        path: 'organizations/:organizationId/staff/import',
        element: <StaffImportPage />,
      },
      {
        path: 'organizations/:organizationId/staff/new',
        element: <StaffCreatePage />,
      },
      {
        path: 'organizations/:organizationId/staff/:staffId/timetable',
        element: <TeacherTimetablePage />,
      },
      {
        path: 'organizations/:organizationId/staff/:staffId/edit',
        element: <StaffEditPage />,
      },
      {
        path: 'organizations/:organizationId/staff/:staffId',
        element: <StaffDetailPage />,
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    path: '/teacher',
    element: <TeacherLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      {
        path: 'dashboard',
        element: <WorkspaceRedirectPage expectedWorkspace="teacher" />,
      },
      { index: true, element: <OverviewPage /> },
      { path: 'foundations', element: <FoundationsPage /> },
      { path: 'organizations/preview', element: <OverviewPage /> },
      {
        path: 'organizations/preview/:previewModule',
        element: <RoleDemoModulePage />,
      },
      {
        path: 'organizations/:organizationId/preview/:previewModule',
        element: <RoleDemoModulePage />,
      },
      { path: 'organizations/:organizationId', element: <OverviewPage /> },
      {
        path: 'organizations/:organizationId/students',
        element: <TeacherStudentsPage />,
      },
      {
        path: 'organizations/:organizationId/students/:studentId',
        element: <StudentDetailPage />,
      },
      {
        path: 'organizations/:organizationId/attendance',
        element: <AttendanceDashboard />,
      },
      {
        path: 'organizations/:organizationId/timetable',
        element: <TeacherTimetablePage />,
      },
      {
        path: 'organizations/:organizationId/examinations',
        element: <ExaminationDashboard />,
      },
      {
        path: 'organizations/:organizationId/homework-tests',
        element: <HomeworkTestsPage />,
      },
      {
        path: 'organizations/:organizationId/communications',
        element: <Navigate to="messages" replace />,
      },
      {
        path: 'organizations/:organizationId/communications/messages',
        element: <CommunicationsDashboard />,
      },
      {
        path: 'organizations/:organizationId/communications/announcements',
        element: <CommunicationsDashboard />,
      },
      {
        path: 'organizations/:organizationId/settings',
        element: <SettingsPage />,
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    path: '/accountant',
    element: <AccountantLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <OverviewPage /> },
      { path: 'foundations', element: <FoundationsPage /> },
      { path: 'organizations/preview', element: <OverviewPage /> },
      {
        path: 'organizations/preview/:previewModule',
        element: <RoleDemoModulePage />,
      },
      {
        path: 'organizations/:organizationId/preview/:previewModule',
        element: <RoleDemoModulePage />,
      },
      { path: 'organizations/:organizationId', element: <OverviewPage /> },
      {
        path: 'organizations/:organizationId/finance',
        element: <FinanceDashboard />,
      },
      {
        path: 'organizations/:organizationId/payroll',
        element: <PayrollDashboard />,
      },
      {
        path: 'organizations/:organizationId/concessions',
        element: <Navigate to="../finance?tab=concessions" replace />,
      },
      {
        path: 'organizations/:organizationId/reports',
        element: <ReportsDashboard />,
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    path: '/student',
    element: <StudentLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <OverviewPage /> },
      { path: 'foundations', element: <FoundationsPage /> },
      { path: 'organizations/preview', element: <OverviewPage /> },
      {
        path: 'organizations/preview/:previewModule',
        element: <RoleDemoModulePage />,
      },
      {
        path: 'organizations/:organizationId/preview/:previewModule',
        element: <RoleDemoModulePage />,
      },
      { path: 'organizations/:organizationId', element: <StudentPortalPage /> },
      {
        path: 'organizations/:organizationId/:section',
        element: <StudentPortalPage />,
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    path: '/parent',
    element: <ParentLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      {
        path: 'dashboard',
        element: <WorkspaceRedirectPage expectedWorkspace="parent" />,
      },
      { index: true, element: <OverviewPage /> },
      { path: 'foundations', element: <FoundationsPage /> },
      { path: 'organizations/preview', element: <OverviewPage /> },
      {
        path: 'organizations/preview/:previewModule',
        element: <RoleDemoModulePage />,
      },
      {
        path: 'organizations/:organizationId/preview/:previewModule',
        element: <RoleDemoModulePage />,
      },
      { path: 'organizations/:organizationId', element: <ParentPortalPage /> },
      {
        path: 'organizations/:organizationId/settings',
        element: <SettingsPage />,
      },
      {
        path: 'organizations/:organizationId/:section',
        element: <ParentPortalPage />,
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];

const routes: RouteObject[] = [
  { path: '/', element: <LandingPage /> },
  { path: '/admin/login', element: <LoginPage workspaceRole="admin" /> },
  { path: '/teacher/login', element: <LoginPage workspaceRole="teacher" /> },
  { path: '/parent/login', element: <LoginPage workspaceRole="parent" /> },
  { path: '/login', element: <LoginPage /> },
  { path: '/register', element: <RegistrationPage /> },
  { path: '/forgot-password', element: <ForgotPasswordPage /> },
  { path: '/reset-password', element: <ResetPasswordPage /> },
  { path: '/verify-email', element: <VerifyEmailPage /> },
  { path: '/verification-pending', element: <VerificationPendingPage /> },
  {
    element: <ProtectedRoute />,
    children: [
      ...roleRoutes,
      { path: '/dashboard', element: <WorkspaceRedirectPage /> },
      {
        path: '/super-admin',
        element: <PlatformLayout />,
        errorElement: <RouteErrorPage />,
        children: [
          { index: true, element: <PlatformOverviewPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
      {
        path: '/invitations/accept',
        element: <AcceptOrganizationInvitationPage />,
        errorElement: <RouteErrorPage />,
      },
      {
        path: '/organizations/:organizationId/context',
        element: <OrganizationContextPage />,
        errorElement: <RouteErrorPage />,
      },
    ],
  },
  { path: '*', element: <Navigate to="/dashboard" replace /> },
];

export function createAppRouter(options?: { initialEntries: string[] }) {
  return options
    ? createMemoryRouter(routes, { initialEntries: options.initialEntries })
    : createBrowserRouter(routes);
}
