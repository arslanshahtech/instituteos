import { BookOpen, GraduationCap, Users, UserRound } from 'lucide-react';
import { WorkspaceMetricCard } from '../components/ui/WorkspacePrimitives.js';
import { AcademicPremiumHero } from './AcademicPremiumHero.js';
import type {
  AcademicCampus,
  AcademicClass,
  AcademicSection,
  AcademicSubject,
  AcademicTerm,
  AcademicYear,
} from './academics-api.js';

interface Props {
  years: AcademicYear[];
  terms: AcademicTerm[];
  classes: AcademicClass[];
  sections: AcademicSection[];
  subjects: AcademicSubject[];
  campuses: AcademicCampus[];
  studentsCount?: number;
}

function Metric({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: number | string;
  hint: string;
  icon: typeof BookOpen;
}) {
  return (
    <WorkspaceMetricCard
      metric={{ label, value: String(value), detail: hint, icon }}
    />
  );
}

export function AcademicOverview({
  years,
  terms,
  classes,
  sections,
  subjects,
  campuses,
  studentsCount,
}: Props) {
  const activeYear = years.find((year) => year.status === 'active');
  const currentTerms = activeYear
    ? terms.filter((term) => term.academicYearId === activeYear.id)
    : [];

  return (
    <section
      className="academic-overview page-stack"
      aria-label="Curriculum overview"
    >
      <AcademicPremiumHero
        section="Overview"
        sessionName={activeYear?.name}
      />

      <div className="workspace-metric-grid">
        <Metric
          icon={BookOpen}
          label="Sessions"
          value={years.length}
          hint={
            activeYear
              ? `Current: ${activeYear.name}`
              : 'Create and activate a session'
          }
        />
        <Metric
          icon={GraduationCap}
          label="Classes"
          value={classes.length}
          hint="Configured academic classes"
        />
        <Metric
          icon={Users}
          label="Sections"
          value={sections.length}
          hint="Class groups and sections"
        />
        <Metric
          icon={UserRound}
          label="Students"
          value={studentsCount === undefined ? '—' : studentsCount}
          hint="Active student records"
        />
      </div>

      <div className="academic-overview-lower">
        <article className="academic-overview-card">
          <h3>Current academic session</h3>
          {activeYear ? (
            <>
              <strong>{activeYear.name}</strong>
              <p>
                {activeYear.startDate} — {activeYear.endDate}
              </p>
              <small>
                {currentTerms.length} term{currentTerms.length === 1 ? '' : 's'}{' '}
                / {subjects.length} subject{subjects.length === 1 ? '' : 's'} /{' '}
                {campuses.length} campus{campuses.length === 1 ? '' : 'es'}{' '}
                configured
              </small>
            </>
          ) : (
            <>
              <strong>Setup required</strong>
              <p>No active academic session is configured yet.</p>
              <small>
                Open Sessions from the sidebar to create the first session.
              </small>
            </>
          )}
        </article>
        <article className="academic-overview-card">
          <h3>Academic configuration</h3>
          <p>Live setup totals from this institute.</p>
          <div className="academic-overview-configuration">
            <div>
              <span>Academic terms</span>
              <strong>{terms.length}</strong>
            </div>
            <div>
              <span>Subjects</span>
              <strong>{subjects.length}</strong>
            </div>
            <div>
              <span>Campuses</span>
              <strong>{campuses.length}</strong>
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}
