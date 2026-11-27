import { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import { useQueries, useQuery } from '@tanstack/react-query';
import { WorkspaceMetricCard } from '../components/ui/WorkspacePrimitives.js';
import {
  ArrowUpRight, BookOpen, CalendarDays, ListTodo,
  CheckCircle2, ChevronRight, ClipboardCheck, Clock3, FileText,
  Megaphone, MessageCircle, PenLine, Play, Plus, Trash2,
  Sparkles, Users, Trophy, WalletCards, ReceiptText, BarChart3,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  getStudentRoster, getTeacherProfile, getTeacherSelfAttendance,
  listStudentAttendance, listTeacherAttendanceAssignments,
} from '../attendance/attendance-api.js';
import { listTeacherTimetable } from '../staff/teacher-timetable-api.js';
import { listHomeworkTests } from '../homework/homework-api.js';
import { listExams } from '../examinations/examinations-api.js';
import { listTeacherAnnouncements } from '../communications/communications-api.js';

interface LiveDashboardProps {
  organizationId: string;
  userName?: string;
}

const dateKey = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
const timeMinutes = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number);
  return (hours || 0) * 60 + (minutes || 0);
};
const formatDate = (value: string) => new Date(value + 'T00:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

export function TeacherLiveDashboard({ organizationId, userName }: LiveDashboardProps) {
  const base = `/teacher/organizations/${encodeURIComponent(organizationId)}`;
  const today = dateKey(new Date());
  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const weekday = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][now.getDay()]!;
  const [classFilter, setClassFilter] = useState('all');
  const [todoDoneIds, setTodoDoneIds] = useState<string[]>([]);
  const [deletedTodoIds, setDeletedTodoIds] = useState<string[]>([]);
  const [extraTodos, setExtraTodos] = useState<Array<{ id: string; text: string }>>([]);
  const [newTodoText, setNewTodoText] = useState('');

  const profileQuery = useQuery({
    queryKey: ['teacher-profile', organizationId],
    queryFn: () => getTeacherProfile(organizationId),
    retry: false,
  });
  const assignmentsQuery = useQuery({
    queryKey: ['attendance', organizationId, 'teacher-assignments'],
    queryFn: () => listTeacherAttendanceAssignments(organizationId),
    retry: false,
  });
  const assignments = assignmentsQuery.data?.items ?? [];
  const staffId = profileQuery.data?.profile?.staffId;
  const timetableQuery = useQuery({
    queryKey: ['teacher-timetable', organizationId, staffId],
    queryFn: () => listTeacherTimetable(organizationId, staffId!),
    enabled: Boolean(staffId),
    retry: false,
  });
  const rosterQueries = useQueries({
    queries: assignments.map((assignment) => ({
      queryKey: ['attendance', organizationId, 'teacher-dashboard-roster', assignment.id, today],
      queryFn: () => getStudentRoster(organizationId, {
        classId: assignment.classId,
        sectionId: assignment.sectionId,
        academicYearId: assignment.academicYearId,
        campusId: assignment.campusId,
        date: today,
      }),
      retry: false,
    })),
  });
  const attendanceQueries = useQueries({
    queries: assignments.map((assignment) => ({
      queryKey: [
        'attendance',
        organizationId,
        'teacher-dashboard-today',
        assignment.id,
        today,
      ],
      queryFn: () =>
        listStudentAttendance(organizationId, {
          dateFrom: today,
          dateTo: today,
          classId: assignment.classId,
          sectionId: assignment.sectionId,
          campusId: assignment.campusId,
          academicYearId: assignment.academicYearId,
        }),
      retry: false,
    })),
  });
  const homeworkQuery = useQuery({
    queryKey: ['homework-tests', organizationId, 'teacher-dashboard'],
    queryFn: () => listHomeworkTests(organizationId),
    retry: false,
  });
  const examsQuery = useQuery({
    queryKey: ['examinations', organizationId, 'teacher-dashboard-upcoming'],
    queryFn: () => listExams(organizationId),
    retry: false,
  });
  const teacherSelfAttendanceQuery = useQuery({
    queryKey: ['attendance', organizationId, 'teacher-dashboard-self', today],
    queryFn: () => getTeacherSelfAttendance(organizationId, { dateFrom: today, dateTo: today }),
    retry: false,
  });
  const announcementsQuery = useQuery({
    queryKey: ['communications', organizationId, 'teacher-feed'],
    queryFn: () => listTeacherAnnouncements(organizationId),
    retry: false,
  });

  const timetable = useMemo(() => (timetableQuery.data?.items ?? [])
    .filter((entry) => entry.dayOfWeek === weekday)
    .sort((a, b) => a.startTime.localeCompare(b.startTime)), [timetableQuery.data, weekday]);
  const todayClasses = timetable.filter((entry) => entry.type !== 'break');
  const livePeriod = todayClasses.find((entry) => timeMinutes(entry.startTime) <= currentMinutes && currentMinutes < timeMinutes(entry.endTime));
  const completedPeriods = todayClasses.filter((entry) => timeMinutes(entry.endTime) <= currentMinutes).length;
  const rosterItems = rosterQueries.flatMap((query, index) =>
    (query.data?.items ?? []).map((student) => ({
      ...student,
      className: assignments[index]?.className ?? '',
      sectionName: assignments[index]?.sectionName ?? '',
    })),
  );
  const uniqueStudents = new Map(rosterItems.map((student) => [student.id, student]));
  const studentCount = uniqueStudents.size;
  const attendanceLoaded = attendanceQueries.every((query) => query.isSuccess);
  const attendanceRecords = attendanceQueries.flatMap((query, index) =>
    (query.data?.items ?? []).filter(
      (record) => record.sectionId === assignments[index]?.sectionId,
    ),
  );
  const presentCount = attendanceRecords.filter((record) => record.status === 'present' || record.status === 'late').length;
  const markedCount = attendanceRecords.length;
  const attendancePercent = studentCount ? Math.round((markedCount / studentCount) * 100) : 0;
  const homework = (homeworkQuery.data?.items ?? []).filter((item) => item.status === 'published').sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const announcements = (announcementsQuery.data?.items ?? []).filter((item) => item.status === 'published').slice(0, 3);
  const upcomingExams = (examsQuery.data?.items ?? []).filter((exam) => exam.endDate >= today).sort((a, b) => a.startDate.localeCompare(b.startDate)).slice(0, 3);
  const teacherSelfAttendance = teacherSelfAttendanceQuery.data?.items ?? [];
  const ownAttendanceRecord = teacherSelfAttendance[0];
  const ownAttendanceStatus = ownAttendanceRecord?.status
    ? ownAttendanceRecord.status === 'on-leave'
      ? 'On leave'
      : ownAttendanceRecord.status === 'half-day'
        ? 'Half day'
        : ownAttendanceRecord.status.charAt(0).toUpperCase() + ownAttendanceRecord.status.slice(1)
    : '';
  const dashboardTodoItems = [
    ...homework.slice(0, 3).map((item) => ({ id: `homework-${item.id}`, text: `Review ${item.title} · ${item.className}` })),
    ...(todayClasses.length > completedPeriods ? [{ id: 'attendance-today', text: `Complete today's attendance · ${todayClasses.length - completedPeriods} periods remaining` }] : []),
    ...extraTodos,
  ].filter((item) => !deletedTodoIds.includes(item.id));
  const classNames = [...new Set(assignments.map((assignment) => assignment.className))];
  const classMetrics = assignments.map((assignment, index) => {
    const roster = rosterQueries[index]?.data?.items ?? [];
    const sectionRecords = attendanceRecords.filter((record) => record.sectionId === assignment.sectionId);
    const present = sectionRecords.filter((record) => record.status === 'present' || record.status === 'late').length;
    return {
      id: assignment.id,
      name: assignment.className,
      section: assignment.sectionName,
      students: roster.length,
      present,
      percent: roster.length ? Math.round((present / roster.length) * 100) : 0,
    };
  });
  const selectedClassMetrics = classFilter === 'all' ? classMetrics : classMetrics.filter((item) => item.name === classFilter);
  const featuredClass = selectedClassMetrics[0];
  const classAttendanceAverage = selectedClassMetrics.length
    ? Math.round(selectedClassMetrics.reduce((total, item) => total + item.percent, 0) / selectedClassMetrics.length)
    : 0;
  const liveSection = livePeriod ? assignments.find((item) => item.id === livePeriod.teacherAssignmentId) : undefined;
  const liveRoster = livePeriod && liveSection ? rosterQueries[assignments.findIndex((item) => item.id === liveSection.id)]?.data?.items ?? [] : [];
  const liveAttendance = liveSection ? attendanceRecords.filter((record) => record.sectionId === liveSection.sectionId) : [];
  const livePresent = liveAttendance.filter((record) => record.status === 'present' || record.status === 'late').length;
  const nextPeriod = todayClasses.find((period) => timeMinutes(period.startTime) > currentMinutes);
  const greeting = now.getHours() < 12 ? 'Good Morning' : now.getHours() < 17 ? 'Good Afternoon' : 'Good Evening';
  const firstName = userName?.trim().split(/\s+/)[0] ?? '';
  return (
    <main className="page-stack role-dashboard teacher-premium-dashboard">
      <section className="teacher-premium-hero teacher-reference-hero">
        <div className="teacher-premium-hero-shine" />
        <div className="teacher-premium-hero-copy">
          <span className="teacher-premium-kicker"><Sparkles size={13} /> {now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).toUpperCase()}</span>
          <h1>{greeting}{firstName ? <span>, {firstName}</span> : null}</h1>
          <p><b>{todayClasses.length} classes today</b> · <b>{homework.length} assignments to review</b> · {livePeriod ? <><b>{livePeriod.sectionName || liveSection?.className || 'Your class'}</b> is live now.</> : nextPeriod ? <>Next: <b>{nextPeriod.sectionName || 'class'}</b> at {nextPeriod.startTime}.</> : 'Your teaching day is ready.'}</p>
          <div className="teacher-day-progress">
            <div><span>Today's teaching day</span><strong>{todayClasses.length ? Math.round((completedPeriods / todayClasses.length) * 100) : 0}% complete</strong></div>
            <div className="teacher-progress-track"><span style={{ width: String(todayClasses.length ? (completedPeriods / todayClasses.length) * 100 : 0) + '%' }} /></div>
            <small>{completedPeriods} classes done <i /> {livePeriod ? '1 live now' : 'No live class'} <i /> {Math.max(0, todayClasses.length - completedPeriods - (livePeriod ? 1 : 0))} upcoming</small>
          </div>
        </div>
        <div className="teacher-live-class-card teacher-reference-live-card">
          <div className="teacher-reference-live-top">
            <span><i /> {livePeriod ? 'LIVE CLASS' : nextPeriod ? 'NEXT CLASS' : 'TODAY’S CLASSES'}</span>
            <small>{livePeriod ? livePeriod.startTime + ' — ' + livePeriod.endTime : nextPeriod ? nextPeriod.startTime + ' — ' + nextPeriod.endTime : now.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</small>
          </div>
          <h2>{livePeriod ? (livePeriod.sectionName || liveSection?.className || 'Class') + ' · ' + (livePeriod.subjectName || liveSection?.subjectName || 'Lesson') : nextPeriod ? (nextPeriod.sectionName || 'Class') + ' · ' + (nextPeriod.subjectName || 'Lesson') : 'No live class right now'}</h2>
          <p>{livePeriod ? (livePeriod.subjectName || 'Teaching session') + (livePeriod.room ? ' · ' + livePeriod.room : '') : nextPeriod ? (nextPeriod.subjectName || 'Scheduled lesson') + (nextPeriod.room ? ' · ' + nextPeriod.room : '') : 'Your teaching schedule for today'}</p>
          <div className="teacher-reference-live-attendance">
            <span className="teacher-reference-avatar-stack">{liveRoster.slice(0, 3).map((student) => <i key={student.id}>{initials([student.preferredName, student.firstName, student.lastName].filter(Boolean).join(' '))}</i>)}{liveRoster.length > 3 && <i>+{liveRoster.length - 3}</i>}</span>
            <span><b>{livePeriod ? livePresent + ' / ' + (liveRoster.length || '—') : nextPeriod ? 'Class roster ready' : studentCount + ' students assigned'}</b><small>{livePeriod ? 'students present' : 'across assigned sections'}</small></span>
            <strong>{livePeriod && liveRoster.length ? Math.round((livePresent / liveRoster.length) * 100) + '%' : livePeriod ? '—' : assignments.length + ' classes'}</strong>
          </div>
          <div className="teacher-reference-live-meter"><span style={{ width: (livePeriod && liveRoster.length ? Math.round((livePresent / liveRoster.length) * 100) : 0) + '%' }} /></div>
          <div className="teacher-reference-live-actions">
            <Link to={base + '/attendance'}>Take Attendance</Link>
            <Link to={base + '/timetable'}>View Timetable <ArrowUpRight size={13} /></Link>
          </div>
        </div>
      </section>

      <section className="teacher-premium-kpis" aria-label="Teaching overview">
        <WorkspaceMetricCard metric={{ label: 'TODAY', value: String(todayClasses.length), detail: `Today's Classes · ${completedPeriods} completed · ${livePeriod ? '1 live' : 'none live'}`, icon: BookOpen, progress: todayClasses.length ? (completedPeriods / todayClasses.length) * 100 : 0 }} />
        <WorkspaceMetricCard metric={{ label: 'ASSIGNED', value: String(studentCount || '—'), detail: `My Students · ${assignments.length} teaching sections`, icon: Users }} />
        <WorkspaceMetricCard metric={{ label: 'TODAY', value: attendanceLoaded ? attendancePercent + '%' : '—', detail: `Attendance Marked · ${presentCount} present · ${markedCount} marked`, icon: CheckCircle2, progress: attendanceLoaded ? attendancePercent : 0 }} />
        <WorkspaceMetricCard metric={{ label: 'TO REVIEW', value: String(homework.length), detail: 'Pending Work · published assignments', icon: ClipboardCheck }} />
      </section>

      <section className="teacher-dashboard-row teacher-dashboard-row-primary">
        <article className="teacher-dashboard-panel teacher-timetable-panel">
          <div className="teacher-dashboard-heading"><div><span className="teacher-premium-section-kicker">YOUR SCHEDULE</span><h2>Today's Timetable</h2></div><Link to={base + '/students'}>My classes <ArrowUpRight size={14} /></Link></div>
          {profileQuery.isPending || (Boolean(staffId) && timetableQuery.isPending) ? <p className="teacher-dashboard-empty">Loading your assigned timetable…</p> : profileQuery.isError || !staffId || timetableQuery.isError ? <p className="teacher-dashboard-empty">Your timetable is not available right now.</p> : timetable.length === 0 ? <p className="teacher-dashboard-empty">No periods are assigned for today.</p> : <div className="teacher-period-list">
            {timetable.map((period) => {
              const state = period.type === 'break' ? 'Break' : timeMinutes(period.endTime) <= currentMinutes ? 'Done' : timeMinutes(period.startTime) <= currentMinutes ? 'Live' : 'Upcoming';
              const expanded = state === 'Live';
              return <div className={`teacher-period-row ${expanded ? 'is-live' : ''}`} key={period.id}>
                <span className={`teacher-period-state ${state.toLowerCase()}`}>{state === 'Done' ? <CheckCircle2 size={16} /> : state === 'Live' ? <Play size={14} /> : <Clock3 size={16} />}</span>
                <div className="teacher-period-copy"><div><strong>{period.startTime}–{period.endTime}</strong><small>{period.type === 'break' ? 'Break' : period.sectionName || 'Class period'}</small></div><p>{period.subjectName || period.type || 'Scheduled period'}{period.room ? ` · ${period.room}` : ''}</p></div>
                <span className={`teacher-period-badge ${state.toLowerCase()}`}>{state}</span>
                {period.type !== 'break' && <Link aria-label={`Open attendance for ${period.sectionName || 'class'}`} to={base + '/attendance'}><ChevronRight size={16} /></Link>}
              </div>;
            })}
          </div>}
        </article>

        <article className="teacher-dashboard-panel teacher-classes-panel teacher-reference-performance">
          <div className="teacher-dashboard-heading"><div><span className="teacher-premium-section-kicker">PERFORMANCE</span><h2>My Class Performance</h2></div><span className="teacher-count-pill">{assignments.length} sections</span></div>
          <div className="teacher-class-filter"><button className={classFilter === 'all' ? 'active' : ''} onClick={() => setClassFilter('all')}>All Classes</button>{classNames.map((name) => <button key={name} className={classFilter === name ? 'active' : ''} onClick={() => setClassFilter(name)}>{name}</button>)}</div>
          {assignmentsQuery.isPending ? <p className="teacher-dashboard-empty">Loading your class performance…</p> : assignments.length === 0 ? <p className="teacher-dashboard-empty">No active class assignments found.</p> : (
            <>
              <div className="teacher-reference-feature">
                <div className="teacher-reference-ring" style={{ '--progress': classAttendanceAverage + '%' } as CSSProperties}>
                  <div><strong>{attendanceLoaded ? classAttendanceAverage + '%' : '—'}</strong><small>CLASS AVG</small></div>
                </div>
                <div className="teacher-reference-feature-copy">
                  <strong>{featuredClass ? featuredClass.name + ' · ' + featuredClass.section : 'Assigned classes'}</strong>
                  <p>{featuredClass ? featuredClass.present + ' / ' + featuredClass.students + ' students present today' : 'Your assigned teaching sections'}</p>
                  <span>Attendance performance for your selected classes</span>
                </div>
              </div>
              <div className="teacher-reference-class-metrics">
                {selectedClassMetrics.map((item) => (
                  <div className="teacher-reference-class-metric" key={item.id}>
                    <div><strong>{item.name} · {item.section}</strong><b>{attendanceLoaded && item.students ? item.percent + '%' : '—'}</b></div>
                    <div className="teacher-reference-meter"><span style={{ width: (attendanceLoaded ? item.percent : 0) + '%' }} /></div>
                    <small>{item.students} students · {item.present} present today</small>
                  </div>
                ))}
              </div>
              {selectedClassMetrics.length > 0 && <div className="teacher-reference-insight"><Trophy size={19} /><p><b>{[...selectedClassMetrics].sort((a, b) => b.percent - a.percent)[0]!.name} leads today's attendance</b> at {[...selectedClassMetrics].sort((a, b) => b.percent - a.percent)[0]!.percent}% across its roster.</p></div>}
            </>
          )}
        </article>
      </section>

      <section className="teacher-dashboard-row teacher-dashboard-row-secondary">
        <article className="teacher-dashboard-panel teacher-quick-panel">
          <div className="teacher-dashboard-heading"><div><span className="teacher-premium-section-kicker">SHORTCUTS</span><h2>Quick Actions</h2></div></div>
          <div className="teacher-quick-grid">
            <Link to={base + '/attendance'}><span><ClipboardCheck size={17} /></span><b>Mark Attendance</b></Link>
            <Link to={base + '/homework-tests'}><span><FileText size={17} /></span><b>Upload Assignment</b></Link>
            <Link to={base + '/examinations?tab=exam-marks'}><span><PenLine size={17} /></span><b>Enter Marks</b></Link>
            <Link to={base + '/timetable'}><span><CalendarDays size={17} /></span><b>My Timetable</b></Link>
            <Link to={base + '/communications/messages'}><span><MessageCircle size={17} /></span><b>Messages</b></Link>
            <Link to={base + '/communications/announcements'}><span><Megaphone size={17} /></span><b>Notices</b></Link>
          </div>
        </article>

        <article className="teacher-dashboard-panel teacher-homework-panel">
          <div className="teacher-dashboard-heading"><div><span className="teacher-premium-section-kicker">TO CHECK</span><h2>Pending Assignments</h2></div><Link to={base + '/homework-tests'}>View all <ArrowUpRight size={14} /></Link></div>
          {homeworkQuery.isPending ? <p className="teacher-dashboard-empty">Loading homework and tests…</p> : homework.length === 0 ? <p className="teacher-dashboard-empty">No published homework or tests found.</p> : <div className="teacher-homework-list">{homework.slice(0, 4).map((item) => <Link to={base + '/homework-tests'} key={item.id}><span className="teacher-homework-icon"><FileText size={17} /></span><span><strong>{item.title}</strong><small>{item.className} · {item.sectionName} · {item.subjectName}</small></span><b>{formatDate(item.dueDate)}</b></Link>)}</div>}
          <div className="teacher-review-strip"><ClipboardCheck size={17} /><span>Enter or update marks for your assigned classes</span><Link to={base + '/examinations?tab=exam-marks'}>Open <ArrowUpRight size={13} /></Link></div>
        </article>

        <article className="teacher-dashboard-panel teacher-staff-attendance-panel">
          <div className="teacher-dashboard-heading"><div><span className="teacher-premium-section-kicker">TODAY</span><h2>My Attendance</h2></div><Link to={base + '/attendance'}>View attendance <ArrowUpRight size={14} /></Link></div>
          {teacherSelfAttendanceQuery.isPending ? <p className="teacher-dashboard-empty">Loading your attendance…</p> : teacherSelfAttendanceQuery.isError ? <p className="teacher-dashboard-empty">Your attendance is unavailable right now.</p> : !ownAttendanceRecord ? <p className="teacher-dashboard-empty">No attendance record is available for you today.</p> : (
            <div className="teacher-staff-attendance-self">
              <span className={`teacher-staff-attendance-status is-${ownAttendanceRecord.status}`} aria-hidden="true" />
              <div><strong>{ownAttendanceStatus}</strong><small>{formatDate(ownAttendanceRecord.date)} · Your staff attendance record</small></div>
            </div>
          )}
        </article>
      </section>

      <section className="teacher-dashboard-row teacher-dashboard-row-tertiary">
        <article className="teacher-dashboard-panel teacher-exams-panel">
          <div className="teacher-dashboard-heading"><div><span className="teacher-premium-section-kicker">ACADEMIC CALENDAR</span><h2>Upcoming Exams</h2></div><Link to={base + '/examinations'}>View exams <ArrowUpRight size={14} /></Link></div>
          {examsQuery.isPending ? <p className="teacher-dashboard-empty">Loading upcoming exams…</p> : examsQuery.isError ? <p className="teacher-dashboard-empty">Upcoming exams are unavailable right now.</p> : upcomingExams.length === 0 ? <p className="teacher-dashboard-empty">No upcoming exams are scheduled.</p> : <div className="teacher-exam-list">{upcomingExams.map((exam) => <Link to={base + '/examinations'} key={exam.id}><span className="teacher-exam-date"><b>{new Date(exam.startDate + 'T00:00:00').getDate()}</b><small>{new Date(exam.startDate + 'T00:00:00').toLocaleDateString(undefined, { month: 'short' }).toUpperCase()}</small></span><span><strong>{exam.name}</strong><small>{exam.type.replaceAll('_', ' ')} · {formatDate(exam.startDate)}{exam.endDate !== exam.startDate ? ' – ' + formatDate(exam.endDate) : ''}</small></span><ChevronRight size={15} /></Link>)}</div>}
          <div className="teacher-reference-todo">
            <div className="teacher-reference-todo-heading"><strong><ListTodo size={16} /> To-Do</strong><small>{todoDoneIds.filter((id) => dashboardTodoItems.some((item) => item.id === id)).length}/{dashboardTodoItems.length} done</small></div>
            <div className="teacher-reference-todo-list">
              {dashboardTodoItems.map((item) => <label key={item.id}><input type="checkbox" checked={todoDoneIds.includes(item.id)} onChange={(event) => setTodoDoneIds((current) => event.target.checked ? [...current, item.id] : current.filter((id) => id !== item.id))} /><span className={todoDoneIds.includes(item.id) ? 'is-done' : ''}>{item.text}</span><button type="button" aria-label="Delete to-do" onClick={() => setDeletedTodoIds((current) => [...current, item.id])}><Trash2 size={14} /></button></label>)}
              {dashboardTodoItems.length === 0 && <p className="teacher-dashboard-empty">No pending tasks. Add a to-do to keep track of your day.</p>}
            </div>
            <form className="teacher-reference-todo-add" onSubmit={(event) => { event.preventDefault(); const text = newTodoText.trim(); if (!text) return; setExtraTodos((current) => [...current, { id: 'custom-' + Date.now(), text }]); setNewTodoText(''); }}>
              <input value={newTodoText} onChange={(event) => setNewTodoText(event.target.value)} placeholder="Add a task…" aria-label="New to-do task" />
              <button type="submit" aria-label="Add to-do"><Plus size={17} /></button>
            </form>
          </div>
        </article>

        <article className="teacher-dashboard-panel teacher-notices-panel">
          <div className="teacher-dashboard-heading"><div><span className="teacher-premium-section-kicker">CAMPUS UPDATES</span><h2>Important Notices</h2></div><Link to={base + '/communications/announcements'}>View notices <ArrowUpRight size={14} /></Link></div>
          {announcementsQuery.isPending ? <p className="teacher-dashboard-empty">Loading institute notices…</p> : announcements.length === 0 ? <p className="teacher-dashboard-empty">No published notices at the moment.</p> : <div className="teacher-notice-list">{announcements.slice(0, 2).map((notice) => <article key={notice.id}><span><Megaphone size={16} /></span><div><strong>{notice.title}</strong><p>{notice.content}</p></div></article>)}</div>}
        </article>
      </section>

      <p className="teacher-dashboard-footer">InstituteOS · Teacher Workspace · Live information is shown from your assigned classes and college records.</p>
    </main>
  );
}

export function AccountantLiveDashboard({ organizationId, userName }: LiveDashboardProps) {
  const base = `/accountant/organizations/${encodeURIComponent(organizationId)}`;
  return (
    <main className="page-stack role-dashboard">
      <section className="page-heading"><div><p className="eyebrow">Accounts workspace</p><h1>Welcome{userName ? `, ${userName}` : ''}</h1><p className="page-description">Your finance and accounting workspace.</p></div></section>
      <section className="role-action-grid">
        <Link className="role-action-card" to={base + '/finance'}><span className="role-action-icon"><WalletCards size={19} /></span><span className="role-action-copy"><strong>Finance</strong><small>Fees, payments and expenses</small></span><ArrowUpRight size={16} /></Link>
        <Link className="role-action-card" to={base + '/payroll'}><span className="role-action-icon"><ReceiptText size={19} /></span><span className="role-action-copy"><strong>Payroll</strong><small>Payroll and salary operations</small></span><ArrowUpRight size={16} /></Link>
        <Link className="role-action-card" to={base + '/reports'}><span className="role-action-icon"><BarChart3 size={19} /></span><span className="role-action-copy"><strong>Reports</strong><small>View financial reports</small></span><ArrowUpRight size={16} /></Link>
      </section>
    </main>
  );
}
