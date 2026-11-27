import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '../components/ui/Button.js';
import { FormField } from '../components/ui/FormField.js';
import type { Campus } from '../organizations/organizations-api.js';
import type { AcademicClass, AcademicSection, AcademicYear } from '../academics/academics-api.js';
import type { ApplicationInput, InquiryInput } from './admissions-api.js';

const applicantFields = {
  firstName: z.string().trim().min(2, 'Enter at least two characters.').max(80),
  lastName: z.string().trim().min(2, 'Enter at least two characters.').max(80),
  email: z
    .string()
    .trim()
    .max(254)
    .refine(
      (value) => value === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
      'Enter a valid email address.',
    ),
  phone: z.string().trim().max(40),
  campusId: z.string(),
  source: z.string().trim().max(80),
  notes: z.string().trim().max(1200),
};

const inquirySchema = z.object({
  ...applicantFields,
  gradeLevelInterest: z.string().trim().max(80),
});
type InquiryValues = z.infer<typeof inquirySchema>;

const applicationSchema = z.object({
  fullName: z.string().trim().min(5, 'Enter the student’s full name.').max(160)
    .refine((value) => value.trim().split(/\s+/).length >= 2, 'Enter first and last name.'),
  preferredName: z.string().trim().max(80),
  dateOfBirth: z.string(),
  gender: z.string(),
  nationality: z.string().trim().max(80),
  email: z.string().trim().max(254).refine((value) => value === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), 'Enter a valid email address.'),
  phone: z.string().trim().max(40),
  academicYearId: z.string(),
  classId: z.string(),
  sectionId: z.string(),
  program: z.string().trim().max(120),
  fatherName: z.string().trim().min(2, 'Enter the father’s name.').max(160),
  motherName: z.string().trim().max(160),
  guardianName: z.string().trim().max(160),
  guardianRelationship: z.enum(['father', 'mother', 'guardian', 'other']),
  guardianPhone: z.string().trim().max(40),
  guardianEmail: z.string().trim().max(254).refine((value) => value === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), 'Enter a valid guardian email.'),
  guardianCnic: z.string().trim().max(40),
  previousSchool: z.string().trim().max(160),
  addressLine1: z.string().trim().max(160),
  addressLine2: z.string().trim().max(160),
  city: z.string().trim().max(100),
  region: z.string().trim().max(100),
  postalCode: z.string().trim().max(30),
  country: z.string().trim().max(100),
  feePlan: z.enum(['Standard', 'Scholarship', 'Sibling plan']),
  campusId: z.string(),
});
type ApplicationValues = z.infer<typeof applicationSchema>;

function CampusSelect({
  campuses,
  campusRequired,
  registration,
  error,
}: {
  campuses: Campus[];
  campusRequired: boolean;
  registration: UseFormRegisterReturn<'campusId'>;
  error?: string;
}) {
  void campusRequired;
  return (
    <FormField error={error} label="Campus of interest (optional)" name="campusId">
      <select id="campusId" {...registration}>
        <option value="">Select campus (optional)</option>
        {campuses.map((campus) => (
          <option key={campus.id} value={campus.id}>
            {campus.name}
          </option>
        ))}
      </select>
    </FormField>
  );
}

function ApplicantFields({
  campuses,
  campusRequired,
  registrations,
  errors,
}: {
  campuses: Campus[];
  campusRequired: boolean;
  registrations: {
    firstName: UseFormRegisterReturn<'firstName'>;
    lastName: UseFormRegisterReturn<'lastName'>;
    email: UseFormRegisterReturn<'email'>;
    phone: UseFormRegisterReturn<'phone'>;
    campusId: UseFormRegisterReturn<'campusId'>;
    source: UseFormRegisterReturn<'source'>;
    notes: UseFormRegisterReturn<'notes'>;
  };
  errors: {
    firstName?: string;
    lastName?: string;
    email?: string;
    phone?: string;
    campusId?: string;
    source?: string;
    notes?: string;
  };
}) {
  return (
    <>
      <FormField
        autoComplete="given-name"
        error={errors.firstName}
        label="Applicant first name"
        maxLength={80}
        {...registrations.firstName}
      />
      <FormField
        autoComplete="family-name"
        error={errors.lastName}
        label="Applicant last name"
        maxLength={80}
        {...registrations.lastName}
      />
      <FormField
        autoComplete="email"
        error={errors.email}
        label="Contact email"
        maxLength={254}
        type="email"
        {...registrations.email}
      />
      <FormField
        autoComplete="tel"
        error={errors.phone}
        label="Phone"
        maxLength={40}
        type="tel"
        {...registrations.phone}
      />
      <CampusSelect
        campuses={campuses}
        campusRequired={campusRequired}
        registration={registrations.campusId}
        error={errors.campusId}
      />
      <FormField
        error={errors.source}
        label="How did they hear about us?"
        maxLength={80}
        {...registrations.source}
      />
      <FormField
        error={errors.notes}
        label="Notes"
        maxLength={1200}
        {...registrations.notes}
      />
    </>
  );
}

export function InquiryForm({
  campuses,
  campusRequired,
  isSaving,
  saveError,
  onSubmit,
}: {
  campuses: Campus[];
  campusRequired: boolean;
  isSaving: boolean;
  saveError?: string;
  onSubmit: (input: InquiryInput) => void;
}) {
  const form = useForm<InquiryValues>({
    resolver: zodResolver(
      inquirySchema.extend({
        campusId: campusRequired
          ? z.string().min(1, 'Select a campus.')
          : z.string(),
      }),
    ),
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      campusId: '',
      source: '',
      notes: '',
      gradeLevelInterest: '',
    },
    mode: 'onBlur',
  });
  return (
    <form
      className="student-form"
      noValidate
      onSubmit={form.handleSubmit((values) =>
        onSubmit({
          firstName: values.firstName,
          lastName: values.lastName,
          ...(values.email ? { email: values.email } : {}),
          ...(values.phone ? { phone: values.phone } : {}),
          ...(values.campusId ? { campusId: values.campusId } : {}),
          ...(values.source ? { source: values.source } : {}),
          ...(values.notes ? { notes: values.notes } : {}),
          ...(values.gradeLevelInterest
            ? { gradeLevelInterest: values.gradeLevelInterest }
            : {}),
        }),
      )}
    >
      <div className="student-form-grid">
        <ApplicantFields
          campuses={campuses}
          campusRequired={campusRequired}
          registrations={{
            firstName: form.register('firstName'),
            lastName: form.register('lastName'),
            email: form.register('email'),
            phone: form.register('phone'),
            campusId: form.register('campusId'),
            source: form.register('source'),
            notes: form.register('notes'),
          }}
          errors={{
            firstName: form.formState.errors.firstName?.message,
            lastName: form.formState.errors.lastName?.message,
            email: form.formState.errors.email?.message,
            phone: form.formState.errors.phone?.message,
            campusId: form.formState.errors.campusId?.message,
            source: form.formState.errors.source?.message,
            notes: form.formState.errors.notes?.message,
          }}
        />
        <FormField
          error={form.formState.errors.gradeLevelInterest?.message}
          label="Grade level of interest"
          maxLength={80}
          {...form.register('gradeLevelInterest')}
        />
      </div>
      {saveError && (
        <p className="form-error" role="alert">
          {saveError}
        </p>
      )}
      <Button disabled={isSaving} type="submit" variant="primary">
        {isSaving ? 'Saving…' : 'Create inquiry'}
      </Button>
    </form>
  );
}

const admissionDocumentTypes = [
  { value: 'b_form', label: 'B-Form / Birth record' },
  { value: 'birth_certificate', label: 'Birth certificate' },
  { value: 'parent_cnic', label: 'Parent / guardian CNIC' },
  { value: 'student_photo', label: 'Student photograph' },
  { value: 'previous_school_report', label: 'Previous school result' },
  { value: 'school_leaving_certificate', label: 'School leaving certificate' },
  { value: 'transcript', label: 'Transcript / marksheet' },
  { value: 'equivalence_certificate', label: 'Equivalence certificate' },
  { value: 'other', label: 'Other document' },
];

export function ApplicationForm({
  campuses,
  campusRequired,
  academicYears,
  classes,
  sections,
  isSaving,
  saveError,
  onSubmit,
}: {
  campuses: Campus[];
  campusRequired: boolean;
  academicYears: AcademicYear[];
  classes: AcademicClass[];
  sections: AcademicSection[];
  isSaving: boolean;
  saveError?: string;
  onSubmit: (input: ApplicationInput, documents: Array<{ documentType: string; file: File }>) => void;
}) {
  void campusRequired;
  const [documentType, setDocumentType] = useState('b_form');
  const [documentFile, setDocumentFile] = useState<File | null>(null);
  const [documents, setDocuments] = useState<Array<{ documentType: string; file: File }>>([]);
  const form = useForm<ApplicationValues>({
    resolver: zodResolver(applicationSchema),
    defaultValues: {
      fullName: '', preferredName: '', dateOfBirth: '', gender: '', nationality: 'Pakistani',
      email: '', phone: '', academicYearId: academicYears.find((year) => year.status === 'active')?.id ?? '',
      classId: '', sectionId: '', program: '', fatherName: '', motherName: '',
      guardianName: '', guardianRelationship: 'father', guardianPhone: '', guardianEmail: '',
      guardianCnic: '', previousSchool: '', addressLine1: '', addressLine2: '',
      city: '', region: '', postalCode: '', country: 'Pakistan',
      feePlan: 'Standard', campusId: '',
    },
    mode: 'onBlur',
  });
  const selectedCampusId = form.watch('campusId');
  const selectedClassId = form.watch('classId');
  const classChoices = classes.filter((item) => !selectedCampusId || item.campusId === selectedCampusId);
  const sectionChoices = sections.filter((item) => item.classId === selectedClassId);

  return (
    <form
      className="student-form reference-admission-form"
      noValidate
      onSubmit={form.handleSubmit((values) => {
        const [firstName, ...lastNameParts] = values.fullName.trim().split(/\s+/);
        const address = {
          ...(values.addressLine1 ? { line1: values.addressLine1 } : {}),
          ...(values.addressLine2 ? { line2: values.addressLine2 } : {}),
          ...(values.city ? { city: values.city } : {}),
          ...(values.region ? { region: values.region } : {}),
          ...(values.postalCode ? { postalCode: values.postalCode } : {}),
          ...(values.country ? { country: values.country } : {}),
        };
        onSubmit({
          firstName: firstName!,
          lastName: lastNameParts.join(' '),
          status: 'submitted',
          ...(values.preferredName ? { preferredName: values.preferredName } : {}),
          ...(values.email ? { email: values.email } : {}),
          ...(values.phone || values.guardianPhone ? { phone: values.phone || values.guardianPhone } : {}),
          ...(values.campusId ? { preferredCampusId: values.campusId } : {}),
          ...(values.program ? { program: values.program } : {}),
          ...(values.academicYearId ? { academicYearId: values.academicYearId } : {}),
          ...(values.classId ? { classId: values.classId } : {}),
          ...(values.sectionId ? { sectionId: values.sectionId } : {}),
          ...(values.dateOfBirth ? { dateOfBirth: values.dateOfBirth } : {}),
          ...(values.gender ? { gender: values.gender } : {}),
          ...(values.nationality ? { nationality: values.nationality } : {}),
          fatherName: values.fatherName,
          ...(values.motherName ? { motherName: values.motherName } : {}),
          ...(values.guardianName ? { guardianName: values.guardianName } : {}),
          ...(values.guardianName ? { guardianRelationship: values.guardianRelationship } : {}),
          ...(values.guardianPhone ? { guardianPhone: values.guardianPhone } : {}),
          ...(values.guardianEmail ? { guardianEmail: values.guardianEmail } : {}),
          ...(values.guardianCnic ? { guardianCnic: values.guardianCnic } : {}),
          ...(values.previousSchool ? { previousSchool: values.previousSchool } : {}),
          ...(Object.keys(address).length ? { address } : {}),
          feePlan: values.feePlan,
        }, documents);
      })}
    >
      <section className="admission-form-section">
        <h3>Student information</h3>
        <div className="student-form-grid">
          <FormField error={form.formState.errors.fullName?.message} label="Student full name *" maxLength={160} {...form.register('fullName')} />
          <FormField label="Preferred name (optional)" maxLength={80} {...form.register('preferredName')} />
          <FormField label="Date of birth (optional)" type="date" {...form.register('dateOfBirth')} />
          <FormField label="Gender (optional)" name="gender">
            <select id="gender" {...form.register('gender')}>
              <option value="">Select gender</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option>
            </select>
          </FormField>
          <FormField label="Nationality (optional)" maxLength={80} {...form.register('nationality')} />
          <FormField label="Student email (optional)" type="email" maxLength={254} {...form.register('email')} />
          <FormField label="Student contact phone (optional)" type="tel" maxLength={40} {...form.register('phone')} />
          <CampusSelect campuses={campuses} campusRequired={campusRequired} registration={form.register('campusId')} error={form.formState.errors.campusId?.message} />
        </div>
      </section>

      <section className="admission-form-section">
        <h3>Academic preference</h3>
        <div className="student-form-grid">
          <FormField label="Academic year (optional)" name="academicYearId">
            <select id="academicYearId" {...form.register('academicYearId')}>
              <option value="">Select academic year</option>
              {academicYears.map((year) => <option key={year.id} value={year.id}>{year.name}{year.status === 'active' ? ' · Active' : ''}</option>)}
            </select>
          </FormField>
          <FormField label="Class / program (optional)" name="classId">
            <select id="classId" {...form.register('classId', { onChange: (event) => {
              const selected = classes.find((item) => item.id === event.target.value);
              form.setValue('program', selected?.programName || selected?.name || '');
              form.setValue('sectionId', '');
            } })}>
              <option value="">Select class / program</option>
              {classChoices.map((item) => <option key={item.id} value={item.id}>{item.name}{item.programName ? ' · ' + item.programName : ''}</option>)}
            </select>
          </FormField>
          <FormField label="Preferred section (optional)" name="sectionId">
            <select id="sectionId" disabled={!selectedClassId} {...form.register('sectionId')}>
              <option value="">Assign section later</option>
              {sectionChoices.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </FormField>
          <FormField label="Program / grade description (optional)" maxLength={120} {...form.register('program')} />
          <FormField label="Previous school / college (optional)" maxLength={160} {...form.register('previousSchool')} />
          <FormField error={form.formState.errors.feePlan?.message} label="Fee plan preference (optional)" name="feePlan">
            <select id="feePlan" {...form.register('feePlan')}>
              <option value="Standard">Standard</option><option value="Scholarship">Scholarship</option><option value="Sibling plan">Sibling plan</option>
            </select>
          </FormField>
        </div>
      </section>

      <section className="admission-form-section">
        <h3>Parent / guardian information</h3>
        <div className="student-form-grid">
          <FormField error={form.formState.errors.fatherName?.message} label="Father name *" maxLength={160} {...form.register('fatherName')} />
          <FormField label="Mother name (optional)" maxLength={160} {...form.register('motherName')} />
          <FormField label="Primary guardian full name (optional)" maxLength={160} {...form.register('guardianName')} />
          <FormField label="Relationship (optional)" name="guardianRelationship">
            <select id="guardianRelationship" {...form.register('guardianRelationship')}>
              <option value="father">Father</option><option value="mother">Mother</option><option value="guardian">Guardian</option><option value="other">Other</option>
            </select>
          </FormField>
          <FormField label="Guardian mobile number (optional)" type="tel" maxLength={40} {...form.register('guardianPhone')} />
          <FormField error={form.formState.errors.guardianEmail?.message} label="Guardian email (optional)" type="email" maxLength={254} {...form.register('guardianEmail')} />
          <FormField label="Guardian CNIC (optional)" maxLength={40} {...form.register('guardianCnic')} />
        </div>
      </section>

      <section className="admission-form-section">
        <h3>Residential address</h3>
        <div className="student-form-grid">
          <FormField label="Address line 1 (optional)" maxLength={160} {...form.register('addressLine1')} />
          <FormField label="Address line 2 (optional)" maxLength={160} {...form.register('addressLine2')} />
          <FormField label="City (optional)" maxLength={100} {...form.register('city')} />
          <FormField label="Province / region (optional)" maxLength={100} {...form.register('region')} />
          <FormField label="Postal code (optional)" maxLength={30} {...form.register('postalCode')} />
          <FormField label="Country (optional)" maxLength={100} {...form.register('country')} />
        </div>
      </section>

      <section className="admission-form-section">
        <h3>Supporting documents (optional)</h3>
        <p className="muted-copy">Upload clear PDF or image scans. Each file can be up to 10 MB. Documents are verified by admissions staff before confirmation.</p>
        <div className="student-form-grid">
          <FormField label="Document type" name="documentType">
            <select id="documentType" value={documentType} onChange={(event) => setDocumentType(event.target.value)}>
              {admissionDocumentTypes.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </FormField>
          <FormField label="Choose document" name="documentFile">
            <input id="documentFile" type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp" onChange={(event) => setDocumentFile(event.target.files?.[0] ?? null)} />
          </FormField>
        </div>
        <div className="button-row">
          <Button type="button" variant="secondary" disabled={!documentFile || documents.length >= 12} onClick={() => {
            if (documentFile) setDocuments((current) => [...current, { documentType, file: documentFile }]);
            setDocumentFile(null);
          }}>Add document</Button>
        </div>
        {documents.length > 0 && (
          <ul className="admission-selected-documents">
            {documents.map((item, index) => (
              <li key={item.documentType + item.file.name + index}>
                <span>{admissionDocumentTypes.find((type) => type.value === item.documentType)?.label}: {item.file.name}</span>
                <button type="button" onClick={() => setDocuments((current) => current.filter((_, itemIndex) => itemIndex !== index))}>Remove</button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {saveError && <p className="form-error" role="alert">{saveError}</p>}
      <Button disabled={isSaving} type="submit" variant="primary">
        {isSaving ? 'Submitting…' : 'Submit application'}
      </Button>
    </form>
  );
}
