import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AcademicOverview } from './AcademicOverview.js';

describe('AcademicOverview', () => {
  it('shows live academic summary and keeps module navigation in the sidebar', () => {
    render(
      <AcademicOverview
        years={[
          {
            id: 'year-1',
            organizationId: 'org-1',
            name: '2026-2027',
            startDate: '2026-04-01',
            endDate: '2027-03-31',
            status: 'active',
            createdAt: '',
            updatedAt: '',
          },
        ]}
        terms={[
          {
            id: 'term-1',
            organizationId: 'org-1',
            name: 'Term 1',
            academicYearId: 'year-1',
            startDate: '2026-04-01',
            endDate: '2026-07-31',
            createdAt: '',
            updatedAt: '',
          },
        ]}
        classes={[
          {
            id: 'class-1',
            organizationId: 'org-1',
            campusId: 'campus-1',
            name: 'Class 5',
            code: 'C5',
            sortOrder: 0,
            createdAt: '',
            updatedAt: '',
          },
        ]}
        sections={[
          {
            id: 'section-1',
            organizationId: 'org-1',
            classId: 'class-1',
            name: 'A',
            capacity: 30,
            createdAt: '',
            updatedAt: '',
          },
        ]}
        subjects={[
          {
            id: 'subject-1',
            organizationId: 'org-1',
            name: 'Mathematics',
            code: 'MATH',
            createdAt: '',
            updatedAt: '',
          },
        ]}
        campuses={[{ id: 'campus-1', name: 'Main Campus' }]}
        studentsCount={23}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Curriculum' })).toBeInTheDocument();
    expect(screen.queryByText('Teacher assignments')).not.toBeInTheDocument();
    expect(screen.getByText('2026-2027')).toBeInTheDocument();
    expect(screen.getByText('Current: 2026-2027')).toBeInTheDocument();
    expect(
      screen.getByText('1 term / 1 subject / 1 campus configured'),
    ).toBeInTheDocument();
    const summary = screen.getByLabelText('Curriculum overview');
    expect(within(summary).getByText('Sessions')).toBeInTheDocument();
    expect(within(summary).getByText('Classes')).toBeInTheDocument();
    expect(within(summary).getByText('Sections')).toBeInTheDocument();
    expect(within(summary).getByText('Students')).toBeInTheDocument();
    expect(within(summary).getByText('23')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', {
        name: /Manage sessions|Manage terms|Manage classes|Open subject/,
      }),
    ).not.toBeInTheDocument();
  });

  it('prompts the operator to open Sessions from the sidebar when no active year exists', () => {
    render(
      <AcademicOverview
        years={[]}
        terms={[]}
        classes={[]}
        sections={[]}
        subjects={[]}
        campuses={[]}
      />,
    );
    expect(screen.getByText('No active session')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Open Sessions from the sidebar to create the first session.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Set up session' }),
    ).not.toBeInTheDocument();
  });
});
