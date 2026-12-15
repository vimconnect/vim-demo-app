import type { ClinicalRole } from './account-settings';
import type { InstallationMember } from './installation-members';

const physician: ClinicalRole = { key: 'medical_doctor', label: 'Physician (MD, DO)' };
const np: ClinicalRole = { key: 'nurse_practitioner', label: 'NP / PA (APRN, PA-C)' };
const nurse: ClinicalRole = { key: 'nurse', label: 'Nurse (RN, LPN)' };
const ma: ClinicalRole = { key: 'medical_assistant', label: 'Medical Assistant (MA)' };
const frontOffice: ClinicalRole = { key: 'front_office', label: 'Front Office / Reception' };
const billing: ClinicalRole = { key: 'billing_team', label: 'Billing Team' };
const manager: ClinicalRole = { key: 'practice_manager', label: 'Practice / Office Manager' };
const coach: ClinicalRole = { key: null, label: 'Health coach' };

const member = (userId: string, name: string, clinicalRoles: ClinicalRole[]): InstallationMember => ({
  userId,
  name,
  email: `${name.split(' ')[0].toLowerCase()}@sunrise.example`,
  clinicalRoles,
});

/** Stand-in for the installation members API in local development (`SETTINGS_SAMPLE_MEMBERS=true`). */
export const SAMPLE_MEMBERS: InstallationMember[] = [
  member('sample-01', 'Amy Casker', [physician]),
  member('sample-02', 'Anahi Ramirez-Calderon', [physician, manager]),
  member('sample-03', 'Annalise Cawley', [np]),
  member('sample-04', 'April Goble', [nurse]),
  member('sample-05', 'Ashley Causby', [nurse]),
  member('sample-06', 'Aubre White', [nurse, billing]),
  member('sample-07', 'Bessie Hatt', [billing]),
  member('sample-08', 'Brittlin Owenby', [billing]),
  member('sample-09', 'Callie Cass', []),
  member('sample-10', 'Dana Levi', [nurse]),
  member('sample-11', 'Elena Park', [ma]),
  member('sample-12', 'Farah Haddad', [ma]),
  member('sample-13', 'Gil Mor', [ma, coach]),
  member('sample-14', 'Hannah Stone', [frontOffice]),
  member('sample-15', 'Ivan Petrov', [frontOffice]),
  member('sample-16', 'Jade Wilson', [manager]),
  member('sample-17', 'Kofi Mensah', [coach]),
  member('sample-18', 'Lior Ben-David', []),
];
