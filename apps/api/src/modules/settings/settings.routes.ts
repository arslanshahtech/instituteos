import { Router } from 'express';
import { env } from '../../config/env.js';
import { AppError } from '../../errors/app-error.js';
import { asyncHandler } from '../../middleware/async-handler.js';
import { authEmailDelivery } from '../auth/auth.email.js';
import { createAuthenticationMiddleware } from '../auth/auth.middleware.js';
import { MongoAuthRepository } from '../auth/auth.repository.js';
import { AuthService } from '../auth/auth.service.js';
import { MongoOrganizationAccessRepository } from '../tenancy/tenancy.repository.js';
import type { OrganizationAccessRepository } from '../tenancy/tenancy.types.js';
import {
  createOrganizationContextMiddleware,
  requireOrganizationMethodPermission,
  requireOrganizationRole,
} from '../tenancy/tenant-context.middleware.js';
import { MongoSettingsRepository } from './settings.repository.js';
import { SettingsService } from './settings.service.js';
import type { OrganizationSettingsInput } from './settings.types.js';

const organizationManagers = [
  'organization_owner',
  'organization_admin',
] as const;
const optionalTextFields = [
  'logoUrl',
  'tagLine',
  'email',
  'phone',
  'address',
  'website',
];

function bodyObject(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'A valid JSON object is required.',
    );
  }
  return value as Record<string, unknown>;
}

function parseSettingsInput(value: unknown): OrganizationSettingsInput {
  const body = bodyObject(value);
  const result: OrganizationSettingsInput = {};
  const definitions = {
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
  } as const;

  for (const [section, keys] of Object.entries(definitions)) {
    const rawSection = body[section];
    if (rawSection === undefined) continue;
    const values = bodyObject(rawSection);
    const parsed: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(values)) {
      if (!(keys as readonly string[]).includes(key)) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Settings contain an unsupported field.',
        );
      }
      if (section === 'staffSetup') {
        if (
          !Array.isArray(item) ||
          item.length > 100 ||
          item.some(
            (entry) =>
              !entry ||
              typeof entry !== 'object' ||
              typeof (entry as { id?: unknown }).id !== 'string' ||
              typeof (entry as { name?: unknown }).name !== 'string' ||
              !(entry as { name: string }).name.trim() ||
              (entry as { name: string }).name.length > 120 ||
              typeof (entry as { isActive?: unknown }).isActive !== 'boolean',
          )
        ) {
          throw new AppError(
            400,
            'VALIDATION_ERROR',
            `Enter valid ${key} entries.`,
          );
        }
        parsed[key] = item;
      } else if (
        section === 'notifications' ||
        section === 'teacherSelfAttendance'
      ) {
        if (key === 'allowedStatuses') {
          if (
            !Array.isArray(item) ||
            item.length === 0 ||
            item.some(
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
          parsed[key] = item as unknown as string;
        } else {
          if (typeof item !== 'boolean') {
            throw new AppError(
              400,
              'VALIDATION_ERROR',
              `Select a valid ${key}.`,
            );
          }
          parsed[key] = item;
        }
      } else {
        if (
          typeof item !== 'string' ||
          (item.trim().length === 0 && !optionalTextFields.includes(key))
        ) {
          throw new AppError(400, 'VALIDATION_ERROR', `Enter a valid ${key}.`);
        }
        if (key === 'tagLine' && item.trim().length > 160) {
          throw new AppError(400, 'VALIDATION_ERROR', 'Enter a valid tagLine.');
        }
        parsed[key] = item.trim();
      }
    }
    (result as Record<string, unknown>)[section] = parsed;
  }
  for (const key of Object.keys(body)) {
    if (!(key in definitions)) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Settings contain an unsupported section.',
      );
    }
  }
  return result;
}

function defaultAuthenticate() {
  const service = new AuthService(
    new MongoAuthRepository(),
    authEmailDelivery,
    {
      sessionTtlDays: env.authSessionTtlDays,
      requireEmailVerification: env.authRequireEmailVerification,
      webAppUrl: env.authWebAppUrl,
    },
  );
  return createAuthenticationMiddleware(service);
}

export function createSettingsRouter(
  service = new SettingsService(new MongoSettingsRepository()),
  accessRepository: OrganizationAccessRepository = new MongoOrganizationAccessRepository(),
  authenticate = defaultAuthenticate(),
) {
  const router = Router();
  const resolveOrganization =
    createOrganizationContextMiddleware(accessRepository);
  const protect = [
    authenticate,
    resolveOrganization,
    requireOrganizationRole(organizationManagers),
    requireOrganizationMethodPermission(
      'organization.read',
      'organization.update',
    ),
  ] as const;

  // Every authenticated organization member receives only the active theme,
  // so the organization's visual identity is consistent across all roles.
  router.get(
    '/:organizationId/theme',
    authenticate,
    resolveOrganization,
    asyncHandler(async (_request, response) => {
      const context = response.locals.organizationContext as {
        organizationId: string;
      };
      const settings = await service.getSettings(context.organizationId);
      response.status(200).json({ theme: settings.appearance.theme });
    }),
  );

  router.get(
    '/:organizationId/settings',
    ...protect,
    asyncHandler(async (_request, response) => {
      const context = response.locals.organizationContext as {
        organizationId: string;
      };
      response.status(200).json({
        settings: await service.getSettings(context.organizationId),
      });
    }),
  );

  router.patch(
    '/:organizationId/settings',
    ...protect,
    asyncHandler(async (request, response) => {
      const context = response.locals.organizationContext as {
        organizationId: string;
        userId: string;
        role: string;
      };
      response.status(200).json({
        settings: await service.updateSettings(
          context.organizationId,
          parseSettingsInput(request.body),
          { userId: context.userId, role: context.role },
        ),
      });
    }),
  );

  return router;
}

export const settingsRouter = createSettingsRouter();
