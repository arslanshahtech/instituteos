export interface OrganizationSettingsBranding {
  logoUrl?: string;
  primaryColor: string;
  tagLine?: string;
}

export interface OrganizationSettingsContact {
  email?: string;
  phone?: string;
  address?: string;
  website?: string;
}

export interface OrganizationSettingsLocalization {
  timezone: string;
  currency: string;
  dateFormat: string;
}

export interface OrganizationSettingsNotifications {
  emailAlerts: boolean;
  smsAlerts: boolean;
  autoAttendanceAlerts: boolean;
}

export type TeacherSelfAttendanceStatus =
  'present' | 'absent' | 'half-day' | 'on-leave';

export interface TeacherSelfAttendancePolicy {
  viewOwnAttendance: boolean;
  selfMarkingEnabled: boolean;
  allowedStatuses: TeacherSelfAttendanceStatus[];
}

export interface StaffSetupItem {
  id: string;
  name: string;
  isActive: boolean;
}
export interface StaffSetupRecord {
  departments: StaffSetupItem[];
  designations: StaffSetupItem[];
  employmentTypes: StaffSetupItem[];
  workShifts: StaffSetupItem[];
  qualifications: StaffSetupItem[];
  documentTypes: StaffSetupItem[];
}

export type OrganizationTheme =
  | 'obsidian-gold'
  | 'midnight-sapphire'
  | 'emerald-luxe'
  | 'royal-amethyst'
  | 'arctic-platinum'
  | 'champagne-ivory'
  | 'graphite-silver'
  | 'teal-ocean'
  | 'navy-elite'
  | 'sage-forest'
  | 'violet-mist'
  | 'jade-luxe'
  | 'coastal-blue'
  | 'plum-silk'
  | 'olive-stone'
  | 'iceberg';

export interface OrganizationSettingsInput {
  branding?: Partial<OrganizationSettingsBranding>;
  contact?: Partial<OrganizationSettingsContact>;
  localization?: Partial<OrganizationSettingsLocalization>;
  notifications?: Partial<OrganizationSettingsNotifications>;
  teacherSelfAttendance?: Partial<TeacherSelfAttendancePolicy>;
  staffSetup?: Partial<StaffSetupRecord>;
  navigation?: { layout?: 'top' | 'sidebar' };
  appearance?: { theme?: OrganizationTheme };
}

export interface OrganizationSettingsRecord {
  organizationId: string;
  branding: OrganizationSettingsBranding;
  contact: OrganizationSettingsContact;
  localization: OrganizationSettingsLocalization;
  notifications: OrganizationSettingsNotifications;
  teacherSelfAttendance: TeacherSelfAttendancePolicy;
  staffSetup: StaffSetupRecord;
  navigation: { layout: 'top' | 'sidebar' };
  appearance: { theme: OrganizationTheme };
  createdAt: string;
  updatedAt: string;
}

export interface SettingsActor {
  userId: string;
  role: string;
}

export interface SettingsRepository {
  findSettings(
    organizationId: string,
  ): Promise<OrganizationSettingsRecord | null>;
  updateSettings(
    organizationId: string,
    input: OrganizationSettingsInput,
  ): Promise<OrganizationSettingsRecord>;
  createSettingsAuditLog(
    organizationId: string,
    actorId: string,
  ): Promise<void>;
}
