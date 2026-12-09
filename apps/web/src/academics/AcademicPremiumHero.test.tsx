// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AcademicPremiumHero } from './AcademicPremiumHero.js';

describe('AcademicPremiumHero', () => {
  it('shows Curriculum and the current session on the overview only', () => {
    render(<AcademicPremiumHero section="Overview" sessionName="2026-2027" />);

    expect(screen.getByRole('heading', { name: 'Curriculum' })).toBeTruthy();
    const currentSession = screen.getByText('Current Session - 2026-2027');
    expect(currentSession).toBeTruthy();
    expect(currentSession.parentElement).toHaveClass('academic-overview-header');
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByText('Curriculum / Overview')).toBeNull();
  });

  it.each([
    ['Sessions', 'Add Session'],
    ['Classes', 'Add Class'],
    ['Sections', 'Add Section'],
    ['Subjects', 'Add Subject'],
  ] as const)('shows the %s breadcrumb and its create action', (section, label) => {
    const onCreate = vi.fn();
    render(
      <AcademicPremiumHero
        section={section}
        canCreate
        onCreate={onCreate}
        sessionName="2026-2027"
      />,
    );

    expect(screen.getByText('Curriculum')).toBeTruthy();
    expect(screen.getByText(section, { selector: 'strong' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: section })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: label }));
    expect(onCreate).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/Current Session/)).toBeNull();
  });

  it('does not render create actions when the user lacks permission', () => {
    render(<AcademicPremiumHero section="Subjects" canCreate={false} />);

    expect(screen.queryByRole('button', { name: 'Add Subject' })).toBeNull();
  });
});
