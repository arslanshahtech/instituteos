import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Camera,
  UploadCloud,
} from 'lucide-react';
import { getOrganizationAccessContext } from '../tenancy/tenancy-api.js';
import { getCampuses } from '../organizations/organizations-api.js';
import {
  listAcademicYears,
  listAcademicClasses,
  listAcademicSections,
} from '../academics/academics-api.js';
import { enrollStudent, getEnrollmentIdentifiers } from './students-api.js';
import type { EnrollmentWizardInput } from './students-api.js';
import {
  LoadingState,
  ErrorState,
  PermissionDeniedState,
} from '../components/ui/States.js';
import { useToast } from '../components/ui/ToastProvider.js';
import './enrollment-wizard.css';

const empty = {
  fullName: '',
  fatherName: '',
  registrationNumber: '',
  registrationMode: 'auto',
  fatherPhone: '',
  secondaryNumber: '',
  admissionType: 'single',
  familyNumber: '',
  familyNumberMode: 'auto',
  familyName: '',
  academicYearId: '',
  campusId: '',
  classId: '',
  sectionId: '',
  dateOfBirth: '',
  placeOfBirth: '',
  nationality: 'Pakistani',
  gender: '',
  religion: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  region: '',
  postalCode: '',
  country: 'Pakistan',
  admissionFee: '0',
  registrationFee: '0',
  securityDeposit: '0',
  monthlyFee: '0',
  discountCategory: 'none',
  discountType: 'fixed',
  discountValue: '0',
  previousSchool: '',
  leavingReason: '',
  fatherCnic: '',
  fatherEmail: '',
  fatherOccupation: '',
  fatherIncome: '',
  motherName: '',
  motherPhone: '',
  motherCnic: '',
  motherEmail: '',
  motherOccupation: '',
  motherIncome: '',
  guardianName: '',
  guardianRelationship: 'guardian',
  guardianPhone: '',
  guardianCnic: '',
  guardianEmail: '',
  guardianOccupation: '',
  guardianIncome: '',
};
type Values = typeof empty;
const isValidPakistanMobile = (value: string) => {
  const digits = value.replace(/\D/g, '');
  return /^(03\d{9}|923\d{9})$/.test(digits);
};
const splitName = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return { firstName: parts.shift() ?? '', lastName: parts.join(' ') || '-' };
};
const steps = [
  'Basic Information',
  'Personal Details',
  'Family contact Details',
] as const;

export function EnrollmentWizardPage() {
  const { organizationId = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [step, setStep] = useState(0);
  const [fatherPhoneError, setFatherPhoneError] = useState('');
  const [values, setValues] = useState<Values>(empty);
  const [photoName, setPhotoName] = useState('');
  const [photoPreview, setPhotoPreview] = useState('');
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const photoInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const [feesOpen, setFeesOpen] = useState(false);
  const [addressOpen, setAddressOpen] = useState(true);
  const access = useQuery({
    queryKey: ['organization-context', organizationId],
    queryFn: () => getOrganizationAccessContext(organizationId),
    enabled: Boolean(organizationId),
    retry: false,
  });
  const identifiers = useQuery({
    queryKey: ['student-enrollment-identifiers', organizationId],
    queryFn: () => getEnrollmentIdentifiers(organizationId),
    enabled: Boolean(access.data?.permissions.includes('student.create')),
    retry: false,
    staleTime: 0,
    refetchOnMount: 'always',
  });
  const campuses = useQuery({
    queryKey: ['organization-campuses', organizationId],
    queryFn: () => getCampuses(organizationId),
    enabled: Boolean(access.data?.permissions.includes('campus.read')),
    retry: false,
  });
  const years = useQuery({
    queryKey: ['academics', organizationId, 'academic-years'],
    queryFn: () => listAcademicYears(organizationId),
    enabled: Boolean(
      access.data?.permissions.includes('academics.read') ||
      access.data?.permissions.includes('academics.write'),
    ),
    retry: false,
  });
  const classes = useQuery({
    queryKey: ['academics', organizationId, 'classes'],
    queryFn: () => listAcademicClasses(organizationId),
    enabled: Boolean(
      access.data?.permissions.includes('academics.read') ||
      access.data?.permissions.includes('academics.write'),
    ),
    retry: false,
  });
  const sections = useQuery({
    queryKey: ['academics', organizationId, 'sections'],
    queryFn: () => listAcademicSections(organizationId),
    enabled: Boolean(
      access.data?.permissions.includes('academics.read') ||
      access.data?.permissions.includes('academics.write'),
    ),
    retry: false,
  });
  const mutation = useMutation({
    mutationFn: (input: EnrollmentWizardInput) =>
      enrollStudent(organizationId, input),
    onSuccess: async ({ student }) => {
      await queryClient.invalidateQueries({
        queryKey: ['students', organizationId],
      });
      await queryClient.invalidateQueries({
        queryKey: ['student-summary', organizationId],
      });
      showToast('Student enrolled successfully.');
      navigate(
        `/admin/organizations/${encodeURIComponent(organizationId)}/students/${encodeURIComponent(student.id)}`,
      );
    },
  });
  const set = (key: keyof Values, value: string) =>
    setValues((current) => ({ ...current, [key]: value }));
  useEffect(() => {
    if (!identifiers.data) return;
    setValues((current) => ({
      ...current,
      registrationNumber:
        current.registrationMode === 'auto'
          ? identifiers.data!.registrationNumber
          : current.registrationNumber,
      familyNumber:
        current.familyNumberMode === 'auto'
          ? identifiers.data!.familyNumber
          : current.familyNumber,
    }));
  }, [identifiers.data]);
  useEffect(
    () => () => {
      cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
    },
    [],
  );
  const choosePhoto = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select an image file.', 'info');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('Photo must be 5 MB or smaller.', 'info');
      return;
    }
    setPhotoName(file.name);
    setPhotoPreview(URL.createObjectURL(file));
  };
  const stopCamera = () => {
    cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
    cameraStreamRef.current = null;
    setCameraOpen(false);
  };
  const openCamera = async () => {
    setCameraError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        'Camera is not available in this browser or connection. Use Upload photo instead.',
      );
      setCameraOpen(true);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user' },
        audio: false,
      });
      cameraStreamRef.current = stream;
      setCameraOpen(true);
      window.setTimeout(() => {
        if (videoRef.current) videoRef.current.srcObject = stream;
      }, 0);
    } catch {
      setCameraError(
        'Camera permission was denied or no camera was found. You can upload a photo instead.',
      );
      setCameraOpen(true);
    }
  };
  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0);
    const data = canvas.toDataURL('image/jpeg', 0.88);
    setPhotoPreview(data);
    setPhotoName('Captured photo');
    stopCamera();
  };
  const availableClasses = useMemo(
    () =>
      (classes.data?.items ?? []).filter(
        (item) => !values.campusId || item.campusId === values.campusId,
      ),
    [classes.data, values.campusId],
  );
  const availableSections = useMemo(
    () =>
      (sections.data?.items ?? []).filter(
        (item) => item.classId === values.classId,
      ),
    [sections.data, values.classId],
  );
  useEffect(() => {
    const options = years.data?.items ?? [];
    const active = options.find((item) => item.status === 'active');
    if (!values.academicYearId && active) set('academicYearId', active.id);
    else if (!values.academicYearId && options.length === 1)
      set('academicYearId', options[0].id);
  }, [years.data, values.academicYearId]);
  useEffect(() => {
    const choices = campuses.data?.campuses ?? [];
    if (!values.campusId && choices.length === 1)
      set('campusId', choices[0].id);
  }, [campuses.data, values.campusId]);
  useEffect(() => {
    if (!values.classId && availableClasses.length === 1)
      set('classId', availableClasses[0].id);
  }, [availableClasses, values.classId]);
  useEffect(() => {
    if (
      availableSections.length === 1 &&
      values.sectionId !== availableSections[0].id
    )
      set('sectionId', availableSections[0].id);
  }, [availableSections, values.sectionId]);
  if (access.isPending)
    return <LoadingState message="Checking enrollment access..." />;
  if (access.isError || !access.data)
    return (
      <ErrorState
        title="Organization unavailable"
        description="Enrollment access could not be loaded."
        onRetry={() => void access.refetch()}
      />
    );
  if (!access.data.permissions.includes('student.create'))
    return <PermissionDeniedState />;
  const campusChoices = campuses.data?.campuses ?? [];
  const input = (
    key: keyof Values,
    label: string,
    type = 'text',
    required = false,
  ) => (
    <label className="enroll-field" key={key}>
      <span>
        {label}
        {required && <b> *</b>}
      </span>
      <input
        type={type}
        value={values[key]}
        onChange={(event) => set(key, event.target.value)}
        required={required}
      />
    </label>
  );
  const select = (
    key: keyof Values,
    label: string,
    options: Array<{ id: string; name: string }>,
    required = false,
  ) => (
    <label className="enroll-field" key={key}>
      <span>
        {label}
        {required && <b> *</b>}
      </span>
      <select
        value={values[key]}
        onChange={(event) => {
          set(key, event.target.value);
          if (key === 'campusId') {
            set('classId', '');
            set('sectionId', '');
          }
          if (key === 'classId') set('sectionId', '');
        }}
        required={required}
      >
        <option value="">Select {label.toLowerCase()}</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name}
          </option>
        ))}
      </select>
    </label>
  );
  const submit = () => {
    const studentName = splitName(values.fullName);
    const parents: EnrollmentWizardInput['parents'] = [];
    const father = splitName(values.fatherName);
    if (values.fatherName.trim())
      parents.push({
        ...father,
        relationship: 'father',
        phone: values.fatherPhone || undefined,
        email: values.fatherEmail || undefined,
        cnic: values.fatherCnic || undefined,
        occupation: values.fatherOccupation || undefined,
        monthlyIncome: values.fatherIncome
          ? Number(values.fatherIncome)
          : undefined,
        isPrimary: true,
      });
    if (values.motherName.trim())
      parents.push({
        ...splitName(values.motherName),
        relationship: 'mother',
        phone: values.motherPhone || undefined,
        email: values.motherEmail || undefined,
        cnic: values.motherCnic || undefined,
        occupation: values.motherOccupation || undefined,
        monthlyIncome: values.motherIncome
          ? Number(values.motherIncome)
          : undefined,
        isPrimary: parents.length === 0,
      });
    if (values.guardianName.trim())
      parents.push({
        ...splitName(values.guardianName),
        relationship: 'guardian',
        phone: values.guardianPhone || undefined,
        email: values.guardianEmail || undefined,
        cnic: values.guardianCnic || undefined,
        occupation: values.guardianOccupation || undefined,
        monthlyIncome: values.guardianIncome
          ? Number(values.guardianIncome)
          : undefined,
        isPrimary: parents.length === 0,
      });
    mutation.mutate({
      student: {
        ...studentName,
        registrationNumber: values.registrationNumber.trim(),
        fatherName: values.fatherName || undefined,
        motherName: values.motherName || undefined,
        parentMobile: values.fatherPhone || undefined,
        secondaryNumber: values.secondaryNumber || undefined,
        dateOfBirth: values.dateOfBirth || undefined,
        gender: values.gender || undefined,
        nationality: values.nationality || undefined,
        religion: values.religion || undefined,
        birthPlace: values.placeOfBirth || undefined,
        nationalId: values.fatherCnic || undefined,
        address: {
          line1: values.addressLine1 || undefined,
          line2: values.addressLine2 || undefined,
          city: values.city || undefined,
          region: values.region || undefined,
          postalCode: values.postalCode || undefined,
          country: values.country || undefined,
        },
      },
      parents,
      enrollment: {
        campusId: values.campusId,
        academicYearId: values.academicYearId,
        classId: values.classId,
        sectionId: values.sectionId,
        admissionFee: Number(values.admissionFee),
        registrationFee: Number(values.registrationFee),
        securityDeposit: Number(values.securityDeposit),
        monthlyFee: Number(values.monthlyFee),
        discountType: values.discountType as 'fixed' | 'percentage',
        discountValue: Number(values.discountValue),
        discountCategory: values.discountCategory,
        admissionType: values.admissionType,
        registrationMode: values.registrationMode as 'auto' | 'manual',
        familyNumber: values.familyNumber,
        familyNumberMode: values.familyNumberMode as 'auto' | 'manual',
        familyName: values.familyName,
        previousSchool: values.previousSchool || undefined,
        leavingReason: values.leavingReason || undefined,
      },
    });
  };
  const parentCard = (
    title: string,
    nameKey: keyof Values,
    phoneKey: keyof Values,
    cnicKey: keyof Values,
    emailKey: keyof Values,
    occupationKey: keyof Values,
    incomeKey: keyof Values,
    relationshipKey?: keyof Values,
  ) => (
    <section className="enroll-parent-card">
      <h3>{title}</h3>
      <div className="enroll-grid">
        {input(nameKey, 'Full name', 'text', title === 'Father')}
        {relationshipKey && (
          <label className="enroll-field">
            <span>Relationship</span>
            <select
              value={values[relationshipKey]}
              onChange={(e) => set(relationshipKey, e.target.value)}
            >
              <option value="guardian">Family contact</option>
              <option value="Uncle">Uncle</option>
              <option value="Aunt">Aunt</option>
              <option value="Other">Other</option>
            </select>
          </label>
        )}
        {input(phoneKey, 'Mobile number', 'tel')}
        {input(cnicKey, 'CNIC (optional)')}
        {input(emailKey, 'Email (optional)', 'email')}
        {input(occupationKey, 'Occupation (optional)')}
        {input(incomeKey, 'Monthly income (optional)', 'number')}
      </div>
    </section>
  );
  return (
    <main className="page-stack enrollment-page reference-live-module">
      <header className="enroll-heading">
        <div>
          <Link
            to={`/admin/organizations/${encodeURIComponent(organizationId)}/students`}
            className="enroll-back"
          >
            <ArrowLeft size={16} /> Back to students
          </Link>
          <p className="eyebrow">ADMISSIONS</p>
          <h1>Student Enrollment</h1>
          <p>Register a new student in three simple steps.</p>
        </div>
      </header>
      <section className="enroll-panel">
        <div className="enroll-stepper" aria-label="Enrollment steps">
          {steps.map((name, index) => (
            <button
              type="button"
              key={name}
              className={`enroll-step ${step === index ? 'active' : ''} ${step > index ? 'complete' : ''}`}
              onClick={() => step > index && setStep(index)}
            >
              <span>{step > index ? <Check size={15} /> : index + 1}</span>
              <b>{name}</b>
            </button>
          ))}
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (
              step === 0 &&
              (!values.fullName.trim() ||
                !values.fatherName.trim() ||
                !values.fatherPhone.trim() ||
                !values.academicYearId ||
                !values.classId ||
                !values.sectionId)
            ) {
              showToast(
                'Please complete the required student and academic fields.',
                'info',
              );
              return;
            }
            if (step === 0 && !isValidPakistanMobile(values.fatherPhone)) {
              setFatherPhoneError(
                'Enter a valid Pakistan mobile number, e.g. 03XXXXXXXXX or +923XXXXXXXXX.',
              );
              showToast('Please enter a valid father mobile number.', 'info');
              return;
            }
            if (step < 2) setStep(step + 1);
            else submit();
          }}
        >
          {step === 0 && (
            <div className="enroll-content">
              <div className="enroll-section-title">
                <div>
                  <h2>Basic Information</h2>
                </div>
              </div>
              <div className="enroll-photo-options">
                <label
                  className="enroll-photo-option"
                  htmlFor="enroll-photo-upload"
                >
                  <span className="enroll-photo-icon">
                    <UploadCloud size={21} />
                  </span>
                  <strong>Upload photo</strong>
                  <small>JPG or PNG, max 5 MB</small>
                  <input
                    ref={photoInputRef}
                    id="enroll-photo-upload"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => choosePhoto(e.target.files?.[0])}
                  />
                </label>
                <button
                  type="button"
                  className="enroll-photo-option"
                  onClick={() => void openCamera()}
                >
                  <span className="enroll-photo-icon">
                    <Camera size={21} />
                  </span>
                  <strong>Capture photo</strong>
                  <small>Use your device camera</small>
                </button>
              </div>
              {photoPreview && (
                <div className="enroll-photo-selected">
                  <img src={photoPreview} alt="Selected student" />
                  <span>{photoName}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoPreview('');
                      setPhotoName('');
                      if (photoInputRef.current)
                        photoInputRef.current.value = '';
                    }}
                  >
                    Remove photo
                  </button>
                </div>
              )}
              <div className="enroll-basic-group">
                <h3 className="enroll-basic-label">IDENTITY</h3>
                <div className="enroll-grid">
                  {input('fullName', 'Full Name', 'text', true)}
                  {input('fatherName', 'Father Name', 'text', true)}
                </div>
              </div>
              <div className="enroll-basic-group">
                <h3 className="enroll-basic-label">REGISTRATION & FAMILY</h3>
                <div className="enroll-number-heading enroll-registration-heading">
                  <label htmlFor="enroll-registration-number">
                    Registration Number
                  </label>
                  <div
                    className="enroll-mode-switch"
                    role="group"
                    aria-label="Registration number mode"
                  >
                    <button
                      type="button"
                      className={
                        values.registrationMode === 'auto' ? 'selected' : ''
                      }
                      onClick={() => {
                        set('registrationMode', 'auto');
                        set(
                          'registrationNumber',
                          identifiers.data?.registrationNumber ?? '',
                        );
                      }}
                    >
                      Auto
                    </button>
                    <button
                      type="button"
                      className={
                        values.registrationMode === 'manual' ? 'selected' : ''
                      }
                      onClick={() => set('registrationMode', 'manual')}
                    >
                      Manual
                    </button>
                  </div>
                </div>
                <div className="enroll-field enroll-registration">
                  <input
                    id="enroll-registration-number"
                    aria-label="Registration number"
                    value={values.registrationNumber}
                    placeholder={
                      identifiers.isPending
                        ? 'Loading next number…'
                        : identifiers.isError
                          ? 'Number unavailable'
                          : ''
                    }
                    onChange={(e) => set('registrationNumber', e.target.value)}
                    readOnly={values.registrationMode === 'auto'}
                    required
                  />
                  <small>
                    {identifiers.isPending
                      ? 'Checking existing student records…'
                      : identifiers.isError
                        ? 'Could not load the next number. Refresh the page before continuing.'
                        : 'Next available number; the backend verifies it again when you enroll.'}
                  </small>
                </div>
              </div>
              <div className="enroll-basic-group">
                <label className="enroll-field">
                  <span>
                    Father's Mobile Number <b>*</b>
                  </span>
                  <input
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    value={values.fatherPhone}
                    onChange={(event) => {
                      set('fatherPhone', event.target.value);
                      setFatherPhoneError('');
                    }}
                    onBlur={() =>
                      setFatherPhoneError(
                        values.fatherPhone.trim() &&
                          !isValidPakistanMobile(values.fatherPhone)
                          ? 'Enter a valid Pakistan mobile number, e.g. 03XXXXXXXXX or +923XXXXXXXXX.'
                          : '',
                      )
                    }
                    aria-invalid={Boolean(fatherPhoneError)}
                    aria-describedby="father-mobile-feedback"
                    required
                  />
                </label>
                {fatherPhoneError ? (
                  <small
                    id="father-mobile-feedback"
                    className="enroll-phone-error"
                    role="alert"
                  >
                    {fatherPhoneError}
                  </small>
                ) : (
                  <small
                    id="father-mobile-feedback"
                    className="enroll-field-help"
                  >
                    Enter a valid mobile number.
                  </small>
                )}
              </div>
              {values.fatherPhone.trim() && (
                <div className="enroll-basic-group">
                  <h3 className="enroll-basic-label">STUDENT TYPE</h3>
                  <div className="enroll-admission-options">
                    <label
                      className={`enroll-admission-choice ${values.admissionType === 'single' ? 'selected' : ''}`}
                    >
                      <input
                        type="radio"
                        name="admissionType"
                        checked={values.admissionType === 'single'}
                        onChange={() => set('admissionType', 'single')}
                      />
                      <span>
                        <strong>Single student</strong>
                        <small>
                          For a child with no siblings at this school.
                        </small>
                      </span>
                    </label>
                    <div
                      className={`enroll-family-choice ${values.admissionType === 'family' ? 'selected' : ''}`}
                    >
                      <label className="enroll-admission-choice">
                        <input
                          type="radio"
                          name="admissionType"
                          checked={values.admissionType === 'family'}
                          onChange={() => set('admissionType', 'family')}
                        />
                        <span>
                          <strong>Create a new family</strong>
                          <small>
                            For a child whose brothers or sisters will enrol
                            here too.
                          </small>
                        </span>
                      </label>
                      {values.admissionType === 'family' && (
                        <>
                          <div className="enroll-family-number">
                            <div className="enroll-number-heading">
                              <label className="enroll-field">
                                <span>Family number</span>
                              </label>
                              <div
                                className="enroll-mode-switch"
                                role="group"
                                aria-label="Family number mode"
                              >
                                <button
                                  type="button"
                                  className={
                                    values.familyNumberMode === 'auto'
                                      ? 'selected'
                                      : ''
                                  }
                                  onClick={() => {
                                    set('familyNumberMode', 'auto');
                                    set(
                                      'familyNumber',
                                      identifiers.data?.familyNumber ?? '',
                                    );
                                  }}
                                >
                                  Auto
                                </button>
                                <button
                                  type="button"
                                  className={
                                    values.familyNumberMode === 'manual'
                                      ? 'selected'
                                      : ''
                                  }
                                  onClick={() =>
                                    set('familyNumberMode', 'manual')
                                  }
                                >
                                  Manual
                                </button>
                              </div>
                            </div>
                            <input
                              aria-label="Family number"
                              value={values.familyNumber}
                              onChange={(e) =>
                                set('familyNumber', e.target.value)
                              }
                              readOnly={values.familyNumberMode === 'auto'}
                            />
                            <small>Estimated ? assigned when you enroll.</small>
                          </div>
                          <label className="enroll-field enroll-family-name">
                            <span>Family name (optional)</span>
                            <input
                              value={values.familyName}
                              onChange={(e) =>
                                set('familyName', e.target.value)
                              }
                              placeholder="e.g. Khan Family"
                            />
                          </label>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              )}
              <div className="enroll-basic-group">
                {input('secondaryNumber', 'Secondary Number (optional)', 'tel')}
                <small className="enroll-field-help">
                  Backup contact only. No parent account or login.
                </small>
              </div>
              <div className="enroll-basic-group">
                <h3 className="enroll-basic-label">ACADEMIC PLACEMENT</h3>
                <div className="enroll-grid">
                  {select(
                    'academicYearId',
                    'Academic session',
                    (years.data?.items ?? []).map((y) => ({
                      id: y.id,
                      name: y.name,
                    })),
                    true,
                  )}
                  {select(
                    'campusId',
                    'Campus',
                    campusChoices.map((c) => ({ id: c.id, name: c.name })),
                    true,
                  )}
                  {select(
                    'classId',
                    'Class',
                    availableClasses.map((c) => ({ id: c.id, name: c.name })),
                    true,
                  )}
                  {select(
                    'sectionId',
                    'Section',
                    availableSections.map((s) => ({ id: s.id, name: s.name })),
                    true,
                  )}
                </div>
              </div>
              {cameraOpen && (
                <div className="enroll-camera-backdrop" role="presentation">
                  <section
                    className="enroll-camera-dialog"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="enroll-camera-title"
                  >
                    <header>
                      <h2 id="enroll-camera-title">Capture student photo</h2>
                      <button
                        type="button"
                        onClick={stopCamera}
                        aria-label="Close camera"
                      >
                        ?
                      </button>
                    </header>
                    {cameraError ? (
                      <p className="enroll-camera-error">{cameraError}</p>
                    ) : (
                      <video ref={videoRef} autoPlay playsInline muted />
                    )}
                    <footer>
                      <button
                        type="button"
                        className="button button-secondary"
                        onClick={stopCamera}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        className="button button-primary"
                        onClick={capturePhoto}
                        disabled={Boolean(cameraError)}
                      >
                        Capture photo
                      </button>
                    </footer>
                  </section>
                </div>
              )}
            </div>
          )}
          {step === 1 && (
            <div className="enroll-content">
              <div className="enroll-section-title">
                <div>
                  <h2>Personal Details</h2>
                  <p>Personal information, address and fee setup.</p>
                </div>
              </div>
              <h3 className="enroll-subheading">General Information</h3>
              <div className="enroll-grid">
                {input('dateOfBirth', 'Date of birth', 'date')}
                {input('placeOfBirth', 'Place of birth')}
                {input('nationality', 'Nationality')}
                <label className="enroll-field">
                  <span>Gender</span>
                  <select
                    value={values.gender}
                    onChange={(e) => set('gender', e.target.value)}
                  >
                    <option value="">Select gender</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </label>
                <label className="enroll-field">
                  <span>Religion</span>
                  <select
                    value={values.religion}
                    onChange={(e) => set('religion', e.target.value)}
                  >
                    <option value="">Select religion</option>
                    <option>Islam</option>
                    <option>Christianity</option>
                    <option>Hinduism</option>
                    <option>Other</option>
                  </select>
                </label>
              </div>
              <section className="enroll-address">
                <button
                  type="button"
                  className="enroll-card-toggle"
                  onClick={() => setAddressOpen(!addressOpen)}
                >
                  Address Details{' '}
                  <ChevronDown
                    size={17}
                    className={addressOpen ? 'rotated' : ''}
                  />
                </button>
                {addressOpen && (
                  <div className="enroll-grid">
                    {input('addressLine1', 'House / Flat / Street')}
                    {input('addressLine2', 'Area / Locality')}
                    {input('city', 'City')}
                    {input('region', 'Province / Region')}
                    {input('postalCode', 'Postal code')}
                    {input('country', 'Country')}
                  </div>
                )}
              </section>
              <section className="enroll-address">
                <button
                  type="button"
                  className="enroll-card-toggle"
                  onClick={() => setFeesOpen(!feesOpen)}
                >
                  Fees & Discount{' '}
                  <ChevronDown
                    size={17}
                    className={feesOpen ? 'rotated' : ''}
                  />
                </button>
                {feesOpen && (
                  <>
                    <p className="enroll-hint">
                      School fee amounts enter karein. Discount category
                      optional hai.
                    </p>
                    <div className="enroll-grid">
                      {input('admissionFee', 'Admission fee', 'number')}
                      {input('registrationFee', 'Registration fee', 'number')}
                      {input('securityDeposit', 'Security deposit', 'number')}
                      {input('monthlyFee', 'Monthly fee', 'number')}
                      <label className="enroll-field">
                        <span>Discount category</span>
                        <select
                          value={values.discountCategory}
                          onChange={(e) =>
                            set('discountCategory', e.target.value)
                          }
                        >
                          <option value="none">No discount</option>
                          <option value="sibling">Sibling</option>
                          <option value="staff">Staff</option>
                          <option value="merit">Merit</option>
                          <option value="other">Other</option>
                        </select>
                      </label>
                      <label className="enroll-field">
                        <span>Discount type</span>
                        <select
                          value={values.discountType}
                          onChange={(e) => set('discountType', e.target.value)}
                        >
                          <option value="fixed">Fixed amount</option>
                          <option value="percentage">Percentage</option>
                        </select>
                      </label>
                      {input('discountValue', 'Discount value', 'number')}
                    </div>
                  </>
                )}
              </section>
              <h3 className="enroll-subheading">Previous School (if any)</h3>
              <div className="enroll-grid">
                {input('previousSchool', 'Previous school name')}
                {input('leavingReason', 'Reason for leaving')}
              </div>
            </div>
          )}
          {step === 2 && (
            <div className="enroll-content">
              <div className="enroll-section-title">
                <div>
                  <h2>Family contact Details</h2>
                  <p>
                    Father's contact is required. Other family details are
                    optional.
                  </p>
                </div>
              </div>
              {parentCard(
                'Father',
                'fatherName',
                'fatherPhone',
                'fatherCnic',
                'fatherEmail',
                'fatherOccupation',
                'fatherIncome',
              )}
              {parentCard(
                'Mother',
                'motherName',
                'motherPhone',
                'motherCnic',
                'motherEmail',
                'motherOccupation',
                'motherIncome',
              )}
              {parentCard(
                'Other Family contact (optional)',
                'guardianName',
                'guardianPhone',
                'guardianCnic',
                'guardianEmail',
                'guardianOccupation',
                'guardianIncome',
                'guardianRelationship',
              )}
            </div>
          )}
          {mutation.isError && (
            <p className="enroll-error" role="alert">
              {mutation.error instanceof Error
                ? mutation.error.message
                : 'Enrollment could not be saved. Please try again.'}
            </p>
          )}
          <footer className="enroll-footer">
            <button
              type="button"
              className="button button-secondary"
              onClick={() =>
                step === 0
                  ? navigate(
                      `/admin/organizations/${encodeURIComponent(organizationId)}/students`,
                    )
                  : setStep(step - 1)
              }
            >
              {step === 0 ? 'Cancel' : 'Back'}
            </button>
            <span>Step {step + 1} of 3</span>
            <button
              type="submit"
              className="button button-primary"
              disabled={mutation.isPending}
            >
              {mutation.isPending
                ? 'Saving...'
                : step === 2
                  ? 'Complete Enrollment'
                  : 'Next'}
              {step < 2 && <ArrowRight size={16} />}
            </button>
          </footer>
        </form>
      </section>
    </main>
  );
}
