import { Plus } from 'lucide-react';
import { Button } from '../components/ui/Button.js';

export interface AcademicPremiumHeroProps {
  section: 'Overview' | 'Sessions' | 'Classes' | 'Sections' | 'Subjects';
  sessionName?: string;
  canCreate?: boolean;
  onCreate?: () => void;
}

const descriptions: Record<AcademicPremiumHeroProps['section'], string> = {
  Overview: 'Manage academic sessions, classes, sections and subjects.',
  Sessions: 'Manage academic years and session dates.',
  Classes: 'Organize classes, levels and campus assignments.',
  Sections: 'Organize sections and student capacity by class.',
  Subjects: 'Manage subjects and their class assignments.',
};

const createLabels: Partial<Record<AcademicPremiumHeroProps['section'], string>> = {
  Sessions: 'Add Session',
  Classes: 'Add Class',
  Sections: 'Add Section',
  Subjects: 'Add Subject',
};

export function AcademicPremiumHero({
  section,
  sessionName,
  canCreate = false,
  onCreate,
}: AcademicPremiumHeroProps) {
  const isOverview = section === 'Overview';
  const createLabel = createLabels[section];

  return (
    <header className="academic-overview-header academic-premium-page-hero">
      <div>
        {!isOverview && (
          <p className="academic-premium-breadcrumb">
            Curriculum <span aria-hidden="true">/</span>{' '}
            <strong>{section}</strong>
          </p>
        )}
        <h2>{isOverview ? 'Curriculum' : section}</h2>
        <p>{descriptions[section]}</p>
      </div>
      {isOverview && (
        <span
          className={
            sessionName
              ? 'academic-year-status is-active'
              : 'academic-year-status'
          }
        >
          {sessionName ? `Current Session - ${sessionName}` : 'No active session'}
        </span>
      )}
      {!isOverview && canCreate && onCreate && createLabel ? (
        <Button onClick={onCreate} type="button" variant="primary">
          <Plus size={15} aria-hidden="true" />
          {createLabel}
        </Button>
      ) : null}
    </header>
  );
}
