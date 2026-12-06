/**
 * The open patient, as the in-app Patient Header shows it: name, date of birth, sex and a
 * compact address, read from the `patient` context payload with the shared
 * `patientDisplayOf` (the same reader the extension's side panel uses). PHI: nothing here
 * logs or stores it.
 */
import { patientDisplayName, patientDisplayOf, type PatientAddress } from "@vim-connect/ui";

export interface PatientHeaderData {
  name: string;
  dateOfBirth?: string;
  sex?: string;
  address?: PatientAddress;
}

/** Null when the payload names no patient (no first or last name). */
export function patientHeaderOf(contextData: unknown): PatientHeaderData | null {
  if (contextData === null || typeof contextData !== "object") return null;
  const p = patientDisplayOf((contextData as { fields?: unknown }).fields);
  if (p === null) return null;
  return {
    name: patientDisplayName(p),
    ...(p.dateOfBirth ? { dateOfBirth: p.dateOfBirth } : {}),
    ...(p.sex ? { sex: p.sex } : {}),
    ...(p.address ? { address: p.address } : {}),
  };
}
