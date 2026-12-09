import { render } from '@testing-library/react';
import { CalendarDays } from 'lucide-react';
import { describe, expect, it } from 'vitest';

import { WorkspaceMetricCard } from './WorkspacePrimitives.js';

describe('WorkspaceMetricCard', () => {
  it('always renders the shared progress track when no progress value is supplied', () => {
    const { container } = render(
      <WorkspaceMetricCard
        metric={{
          label: 'Students',
          value: '24',
          detail: 'Currently enrolled',
          icon: CalendarDays,
        }}
      />,
    );

    const card = container.querySelector('.reference-metric-card');
    expect(card).toHaveClass('workspace-metric-card');
    const progressTrack = container.querySelector(
      '.workspace-metric-card .reference-metric-progress',
    );
    expect(progressTrack).toBeInTheDocument();
    expect(progressTrack?.firstElementChild).toHaveStyle({ width: '0%' });
  });

  it('clamps supplied progress to the supported percentage range', () => {
    const { container } = render(
      <WorkspaceMetricCard
        metric={{
          label: 'Attendance',
          value: '110%',
          detail: 'Recorded today',
          icon: CalendarDays,
          progress: 110,
        }}
      />,
    );

    expect(
      container.querySelector(
        '.workspace-metric-card .reference-metric-progress > span',
      ),
    ).toHaveStyle({ width: '100%' });
  });
});
