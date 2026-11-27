// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AcademicSessionsReferenceView } from './AcademicSessionsReferenceView.js';
import type { AcademicYear, AcademicYearSummary } from './academics-api.js';

afterEach(() => cleanup());

const sessions: AcademicYear[] = [
  {
    id: 'session-1',
    organizationId: 'org-1',
    name: '2026-2027',
    startDate: '2026-04-01',
    endDate: '2027-03-31',
    status: 'active',
    createdAt: '2026-03-01T00:00:00.000Z',
    updatedAt: '2026-03-01T00:00:00.000Z',
  },
  {
    id: 'session-2',
    organizationId: 'org-1',
    name: '2025-2026',
    startDate: '2025-04-01',
    endDate: '2026-03-31',
    status: 'archived',
    createdAt: '2025-03-01T00:00:00.000Z',
    updatedAt: '2025-03-01T00:00:00.000Z',
  },
];

const summary: AcademicYearSummary = {
  totals: { classes: 3, sections: 5, students: 42 },
  bySection: [
    { academicYearId: 'session-1', sectionId: 'section-1', students: 24 },
  ],
  bySession: [
    { academicYearId: 'session-1', classes: 2, sections: 3, students: 24 },
    { academicYearId: 'session-2', classes: 1, sections: 2, students: 18 },
  ],
};

describe('AcademicSessionsReferenceView', () => {
  it('shows the session summary and counts from active placements', () => {
    render(
      <AcademicSessionsReferenceView
        sessions={sessions}
        classes={[
          {
            id: 'class-1',
            organizationId: 'org-1',
            campusId: 'campus-1',
            name: 'Grade 1',
            code: 'G1',
            sortOrder: 1,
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
            createdAt: '',
            updatedAt: '',
          },
        ]}
        summary={summary}
        canWrite
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(screen.queryByRole('heading', { name: 'Sessions' })).toBeNull();
    const metrics = within(
      screen.getByRole('region', { name: 'Session summary' }),
    );
    expect(metrics.getByText('Sessions')).toBeTruthy();
    expect(metrics.getByText('Classes')).toBeTruthy();
    expect(metrics.getByText('Sections')).toBeTruthy();
    expect(metrics.getByText('Students')).toBeTruthy();
    const desktopTable = within(screen.getByRole('table'));
    expect(desktopTable.getByText('2026-2027')).toBeTruthy();
    expect(desktopTable.getByText('2025-2026')).toBeTruthy();
    expect(screen.queryByText('2 sessions')).toBeNull();
    expect(screen.queryByText('Curriculum')).toBeNull();
    expect(
      desktopTable.getByRole('columnheader', { name: 'Classes' }),
    ).toBeTruthy();
    expect(
      desktopTable.queryByRole('button', {
        name: 'View details for 2026-2027',
      }),
    ).toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: 'View details for 2026-2027' }),
    );
    const detailsDialog = within(screen.getByRole('dialog'));
    expect(detailsDialog.getByText('Current session')).toBeTruthy();
    expect(detailsDialog.getByText('Classes')).toBeTruthy();
    expect(detailsDialog.getByText('Sections')).toBeTruthy();
    expect(detailsDialog.getByText('Students')).toBeTruthy();
    expect(detailsDialog.getByText('24')).toBeTruthy();
    expect(detailsDialog.getByText('Grade 1')).toBeTruthy();
    expect(detailsDialog.getByText('A · 24 students')).toBeTruthy();
    expect(screen.getByText('42')).toBeTruthy();
    expect(
      screen.queryByRole('columnheader', { name: 'Avg. / Section' }),
    ).toBeNull();
  });

  it('filters sessions and calls edit/delete actions', () => {
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    render(
      <AcademicSessionsReferenceView
        sessions={sessions}
        summary={summary}
        canWrite
        onEdit={onEdit}
        onDelete={onDelete}
      />,
    );

    fireEvent.change(
      screen.getByRole('searchbox', { name: 'Search sessions' }),
      {
        target: { value: '2025' },
      },
    );
    const filteredTable = within(screen.getByRole('table'));
    expect(filteredTable.getByText('2025-2026')).toBeTruthy();
    expect(filteredTable.queryByText('2026-2027')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Edit 2025-2026' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete 2025-2026' }));
    expect(onEdit).toHaveBeenCalledWith(sessions[1]);
    expect(onDelete).toHaveBeenCalledWith(sessions[1]);
  });

  it('keeps the shared hero as the only create entry point and hides row actions for read-only users', () => {
    const emptySummary: AcademicYearSummary = {
      totals: { classes: 0, sections: 0, students: 0 },
      bySection: [],
      bySession: [],
    };
    render(
      <AcademicSessionsReferenceView
        sessions={[]}
        summary={emptySummary}
        canWrite
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(
      within(screen.getByRole('region', { name: 'Session summary' })).getAllByRole('article'),
    ).toHaveLength(4);
    expect(screen.queryByRole('button', { name: /Add Session/ })).toBeNull();

    cleanup();
    render(
      <AcademicSessionsReferenceView
        sessions={sessions}
        summary={summary}
        canWrite={false}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );
    expect(screen.queryByRole('button', { name: /Add Session/ })).toBeNull();
    expect(screen.queryByRole('columnheader', { name: 'Actions' })).toBeNull();
    expect(
      screen.getByRole('button', { name: 'View details for 2026-2027' }),
    ).toBeTruthy();
    expect(screen.queryByText('Avg. / Section')).toBeNull();
    expect(screen.queryByText('N/A')).toBeNull();
  });
});
