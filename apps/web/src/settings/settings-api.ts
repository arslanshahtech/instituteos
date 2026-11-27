import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../api/client.js';
import { useToast } from '../components/ui/ToastProvider.js';

export interface StaffSetupItem {
  id: string;
  name: string;
  isActive: boolean;
}
export interface StaffSetup {
  departments: StaffSetupItem[];
  designations: StaffSetupItem[];
  employmentTypes: StaffSetupItem[];
  workShifts: StaffSetupItem[];
  qualifications: StaffSetupItem[];
  documentTypes: StaffSetupItem[];
}

export interface OrganizationSettings {
  organizationId: string;
  branding: {
    logoUrl?: string;
    primaryColor: string;
    tagLine?: string;
  };
  contact: {
    email?: string;
    phone?: string;
    address?: string;
    website?: string;
  };
  localization: {
    timezone: string;
    currency: string;
    dateFormat: string;
  };
  notifications: {
    emailAlerts: boolean;
    smsAlerts: boolean;
    autoAttendanceAlerts: boolean;
  };
  teacherSelfAttendance: {
    viewOwnAttendance: boolean;
    selfMarkingEnabled: boolean;
    allowedStatuses: Array<'present' | 'absent' | 'half-day' | 'on-leave'>;
  };
  staffSetup: StaffSetup;
  navigation: { layout: 'top' | 'sidebar' };
  appearance: { theme: 'obsidian-gold' | 'midnight-sapphire' | 'emerald-luxe' | 'royal-amethyst' | 'arctic-platinum' | 'champagne-ivory' | 'graphite-silver' | 'teal-ocean' | 'navy-elite' | 'sage-forest' | 'violet-mist' | 'jade-luxe' | 'coastal-blue' | 'plum-silk' | 'olive-stone' | 'iceberg' };
  createdAt: string;
  updatedAt: string;
}

export type OrganizationSettingsInput = Partial<
  Pick<
    OrganizationSettings,
    | 'branding'
    | 'contact'
    | 'localization'
    | 'notifications'
    | 'teacherSelfAttendance'
    | 'staffSetup'
    | 'navigation'
    | 'appearance'
  >
>;

const settingsQueryKey = (organizationId: string) =>
  ['organization-settings', organizationId] as const;

const settingsPath = (organizationId: string) =>
  `/organizations/${encodeURIComponent(organizationId)}/settings`;

export type OrganizationTheme = OrganizationSettings['appearance']['theme'];

export function getOrganizationTheme(organizationId: string) {
  return apiRequest<{ theme: OrganizationTheme }>(
    `/organizations/${encodeURIComponent(organizationId)}/theme`,
  );
}

export function useOrganizationTheme(organizationId: string, enabled = true) {
  return useQuery({
    queryKey: ['organization-theme', organizationId],
    queryFn: () => getOrganizationTheme(organizationId),
    enabled: Boolean(organizationId) && enabled,
    retry: false,
    staleTime: 60_000,
  });
}

export function getOrganizationSettings(organizationId: string) {
  return apiRequest<{ settings: OrganizationSettings }>(
    settingsPath(organizationId),
  );
}

export function updateOrganizationSettings(
  organizationId: string,
  input: OrganizationSettingsInput,
) {
  return apiRequest<{ settings: OrganizationSettings }>(
    settingsPath(organizationId),
    {
      method: 'PATCH',
      body: JSON.stringify(input),
    },
  );
}

export function useOrganizationSettings(
  organizationId: string,
  enabled = true,
) {
  return useQuery({
    queryKey: settingsQueryKey(organizationId),
    queryFn: () => getOrganizationSettings(organizationId),
    enabled: Boolean(organizationId) && enabled,
    retry: false,
  });
}

export function useUpdateOrganizationSettings(organizationId: string) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  return useMutation({
    mutationFn: (input: OrganizationSettingsInput) =>
      updateOrganizationSettings(organizationId, input),
    onSuccess: async (response) => {
      queryClient.setQueryData(settingsQueryKey(organizationId), response);
      queryClient.setQueryData(['organization-theme', organizationId], {
        theme: response.settings.appearance.theme,
      });
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: settingsQueryKey(organizationId),
        }),
        queryClient.invalidateQueries({
          queryKey: ['organization-theme', organizationId],
        }),
      ]);
      showToast('Organization settings saved.');
    },
  });
}
