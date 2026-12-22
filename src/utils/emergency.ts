import type { EmergencyRegion } from '../types/health';

export interface EmergencyDirectoryEntry {
  region: EmergencyRegion;
  country: string;
  primaryNumber: string;
  ambulanceNumber: string;
  ambulanceTel: string;
  ambulanceNote: string;
  mentalHealthNumber: string;
  mentalHealthLabel: string;
  helplineNote: string;
}

export const EMERGENCY_DIRECTORY: Record<EmergencyRegion, EmergencyDirectoryEntry> = {
  IN: {
    region: 'IN',
    country: 'India',
    primaryNumber: '112',
    ambulanceNumber: '108 / 102',
    ambulanceTel: '108',
    ambulanceNote: '108 (emergency medical) and 102 (maternal/child) availability varies by state; 112 works nationwide.',
    mentalHealthNumber: '14416',
    mentalHealthLabel: 'Tele-MANAS 14416',
    helplineNote: '24/7 Mental Health Support: Tele-MANAS 14416 · National Emergency: 112',
  },
  US: {
    region: 'US',
    country: 'United States & Canada',
    primaryNumber: '911',
    ambulanceNumber: '911',
    ambulanceTel: '911',
    ambulanceNote: '911 connects Police, Fire, and Emergency Medical Services.',
    mentalHealthNumber: '988',
    mentalHealthLabel: '988 Crisis Lifeline',
    helplineNote: '24/7 Suicide & Crisis Lifeline: 988 · Emergency Services: 911',
  },
  UK: {
    region: 'UK',
    country: 'United Kingdom',
    primaryNumber: '999',
    ambulanceNumber: '999 / 111',
    ambulanceTel: '999',
    ambulanceNote: 'Call 999 for life-threatening emergencies or 111 for urgent NHS medical advice.',
    mentalHealthNumber: '111',
    mentalHealthLabel: 'NHS 111 Mental Health',
    helplineNote: 'NHS 111 (select mental health option) · Emergency Services: 999',
  },
  EU: {
    region: 'EU',
    country: 'European Union',
    primaryNumber: '112',
    ambulanceNumber: '112',
    ambulanceTel: '112',
    ambulanceNote: '112 is the EU-wide emergency dispatch number.',
    mentalHealthNumber: '112',
    mentalHealthLabel: '112 EU Emergency / Local Crisis Line',
    helplineNote: 'EU Emergency Dispatch: 112 (contact local crisis services for non-emergency counseling)',
  },
};

export function getEmergencyDirectory(region?: EmergencyRegion | string): EmergencyDirectoryEntry {
  if (region === 'US' || region === 'UK' || region === 'EU' || region === 'IN') {
    return EMERGENCY_DIRECTORY[region];
  }
  return EMERGENCY_DIRECTORY.IN;
}
