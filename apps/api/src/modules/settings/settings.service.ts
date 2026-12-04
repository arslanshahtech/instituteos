import mongoose from 'mongoose';
import { AppError } from '../../errors/app-error.js';
import type {
  OrganizationSettingsInput,
  OrganizationSettingsRecord,
  OrganizationTheme,
  SettingsActor,
  SettingsRepository,
} from './settings.types.js';

const managerRoles = ['organization_owner', 'organization_admin'];
const organizationThemes = [
  'obsidian-gold',
  'midnight-sapphire',
  'teal-ocean',
] as const;

function isOrganizationTheme(value: unknown): value is OrganizationTheme {
  return typeof value === 'string' && organizationThemes.some((theme) => theme === value);
}

function validateOrganizationId(organizationId: string): void {
  if (!mongoose.isValidObjectId(organizationId)) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Select a valid organization.');
  }
}

function defaultSettings(
  organizationId: string,
  now: Date,
): OrganizationSettingsRecord {
  const timestamp = now.toISOString();
  return {
    organizationId,
    branding: { primaryColor: '#0f766e' },
    contact: {},
    localization: {
      timezone: 'Asia/Karachi',
      currency: 'PKR',
      dateFormat: 'YYYY-MM-DD',
    },
    notifications: {
      emailAlerts: true,
      smsAlerts: false,
      autoAttendanceAlerts: false,
    },
    navigation: { layout: 'top' },
    appearance: { theme: 'teal-ocean' },
    staffSetup: {
      departments: [],
      designations: [],
      employmentTypes: [],
      workShifts: [],
      qualifications: [],
      documentTypes: [],
    },
    teacherSelfAttendance: {
      viewOwnAttendance: true,
      selfMarkingEnabled: false,
      allowedStatuses: ['present'],
    },
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

function mergeSettingsWithDefaults(
  existing: OrganizationSettingsRecord,
  defaults: OrganizationSettingsRecord,
): OrganizationSettingsRecord {
  const record = existing as Partial<OrganizationSettingsRecord>;
  return {
    ...defaults,
    ...record,
    branding: { ...defaults.branding, ...record.branding },
    contact: { ...defaults.contact, ...record.contact },
    localization: { ...defaults.localization, ...record.localization },
    notifications: { ...defaults.notifications, ...record.notifications },
    teacherSelfAttendance: {
      ...defaults.teacherSelfAttendance,
      ...record.teacherSelfAttendance,
      allowedStatuses:
        record.teacherSelfAttendance?.allowedStatuses ??
        defaults.teacherSelfAttendance.allowedStatuses,
    },
    staffSetup: { ...defaults.staffSetup, ...record.staffSetup },
    navigation: { ...defaults.navigation, ...record.navigation },
    appearance: {
      ...defaults.appearance,
      ...record.appearance,
      theme: isOrganizationTheme(record.appearance?.theme)
        ? record.appearance.theme
        : defaults.appearance.theme,
    },
  };
}

function validateInput(input: OrganizationSettingsInput): void {
  const sections = [
    'branding',
    'contact',
    'localization',
    'notifications',
    'teacherSelfAttendance',
    'staffSetup',
    'navigation',
    'appearance',
  ] as const;
  let hasValue = false;
  for (const section of sections) {
    const values = input[section];
    if (!values) continue;
    const allowed = {
      branding: ['logoUrl', 'primaryColor', 'tagLine'],
      contact: ['email', 'phone', 'address', 'website'],
      localization: ['timezone', 'currency', 'dateFormat'],
      notifications: ['emailAlerts', 'smsAlerts', 'autoAttendanceAlerts'],
      teacherSelfAttendance: [
        'viewOwnAttendance',
        'selfMarkingEnabled',
        'allowedStatuses',
      ],
      navigation: ['layout'],
      appearance: ['theme'],
      staffSetup: [
        'departments',
        'designations',
        'employmentTypes',
        'workShifts',
        'qualifications',
        'documentTypes',
      ],
    }[section];
    const optionalTextFields = [
      'logoUrl',
      'tagLine',
      'email',
      'phone',
      'address',
      'website',
    ];
    for (const [key, value] of Object.entries(values)) {
      hasValue = true;
      if (!allowed.includes(key)) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Settings contain an unsupported field.',
        );
      }
      if (section === 'navigation') {
        if (key !== 'layout' || !['top', 'sidebar'].includes(String(value))) {
          throw new AppError(400, 'VALIDATION_ERROR', 'Select a valid navigation layout.');
        }
      } else if (section === 'appearance') {
        if (key !== 'theme' || !isOrganizationTheme(value)) {
          throw new AppError(400, 'VALIDATION_ERROR', 'Select an available organization theme.');
        }
      } else if (section === 'staffSetup') {
        if (
          !Array.isArray(value) ||
          value.length > 100 ||
          value.some(
            (item) =>
              !item ||
              typeof item !== 'object' ||
              typeof (item as { id?: unknown }).id !== 'string' ||
              typeof (item as { name?: unknown }).name !== 'string' ||
              !(item as { name: string }).name.trim() ||
              (item as { name: string }).name.length > 120 ||
              typeof (item as { isActive?: unknown }).isActive !== 'boolean',
          )
        ) {
          throw new AppError(
            400,
            'VALIDATION_ERROR',
            `Enter valid ${key} entries.`,
          );
        }
      } else if (
        section === 'notifications' ||
        section === 'teacherSelfAttendance'
      ) {
        if (key === 'allowedStatuses') {
          if (
            !Array.isArray(value) ||
            value.length === 0 ||
            value.some(
              (status) =>
                !['present', 'absent', 'half-day', 'on-leave'].includes(
                  String(status),
                ),
            )
          ) {
            throw new AppError(
              400,
              'VALIDATION_ERROR',
              'Select valid teacher self-attendance statuses.',
            );
          }
        } else if (typeof value !== 'boolean') {
          throw new AppError(400, 'VALIDATION_ERROR', `Select a valid ${key}.`);
        }
      } else if (
        typeof value !== 'string' ||
        (value.length === 0 && !optionalTextFields.includes(key)) ||
        (key === 'tagLine' && value.length > 160)
      ) {
        throw new AppError(400, 'VALIDATION_ERROR', `Enter a valid ${key}.`);
      }

      if (section === 'localization' && typeof value === 'string') {
        if (key === 'timezone') {
          try {
            new Intl.DateTimeFormat('en', { timeZone: value }).format();
          } catch {
            throw new AppError(
              400,
              'VALIDATION_ERROR',
              'Enter a valid IANA time zone.',
            );
          }
        }
        if (key === 'currency' && !/^[A-Z]{3}$/.test(value)) {
          throw new AppError(
            400,
            'VALIDATION_ERROR',
            'Enter a valid three-letter currency code.',
          );
        }
        if (
          key === 'dateFormat' &&
          !['YYYY-MM-DD', 'DD-MM-YYYY', 'MM-DD-YYYY', 'DD MMM YYYY'].includes(
            value,
          )
        ) {
          throw new AppError(
            400,
            'VALIDATION_ERROR',
            'Select a supported date format.',
          );
        }
      }

      if (
        section === 'branding' &&
        key === 'primaryColor' &&
        typeof value === 'string' &&
        !/^#[0-9a-f]{6}$/i.test(value)
      ) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Enter a valid six-digit brand color.',
        );
      }

      if (
        section === 'contact' &&
        key === 'email' &&
        typeof value === 'string' &&
        value.length > 0 &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
      ) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Enter a valid contact email address.',
        );
      }
    }
  }
  if (!hasValue) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Provide at least one settings value.',
    );
  }
}

function changedSettings(
  current: OrganizationSettingsRecord,
  input: OrganizationSettingsInput,
): boolean {
  for (const section of [
    'branding',
    'contact',
    'localization',
    'notifications',
    'teacherSelfAttendance',
    'staffSetup',
    'navigation',
    'appearance',
  ] as const) {
    const values = input[section];
    if (!values) continue;
    for (const [key, value] of Object.entries(values)) {
      if (
        JSON.stringify(
          current[section][key as keyof (typeof current)[typeof section]],
        ) !== JSON.stringify(value)
      ) {
        return true;
      }
    }
  }
  return false;
}

export class SettingsService {
  constructor(
    private readonly repository: SettingsRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async getSettings(
    organizationId: string,
  ): Promise<OrganizationSettingsRecord> {
    validateOrganizationId(organizationId);
    const defaults = defaultSettings(organizationId, this.now());
    const existing = await this.repository.findSettings(organizationId);
    return existing ? mergeSettingsWithDefaults(existing, defaults) : defaults;
  }

  async updateSettings(
    organizationId: string,
    input: OrganizationSettingsInput,
    actor: SettingsActor,
  ): Promise<OrganizationSettingsRecord> {
    validateOrganizationId(organizationId);
    if (!mongoose.isValidObjectId(actor.userId)) {
      throw new AppError(
        401,
        'AUTHENTICATION_REQUIRED',
        'Sign in to continue.',
      );
    }
    if (!managerRoles.includes(actor.role)) {
      throw new AppError(
        403,
        'ROLE_REQUIRED',
        'Your organization role does not allow this action.',
      );
    }
    validateInput(input);

    const existing =
      (await this.repository.findSettings(organizationId)) ??
      defaultSettings(organizationId, this.now());
    const updated = await this.repository.updateSettings(organizationId, input);
    if (changedSettings(existing, input)) {
      await this.repository.createSettingsAuditLog(
        organizationId,
        actor.userId,
      );
    }
    return updated;
  }
}
