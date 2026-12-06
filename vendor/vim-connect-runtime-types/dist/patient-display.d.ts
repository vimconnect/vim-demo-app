export interface PatientDisplayAddress {
    city?: string;
    state?: string;
    zip?: string;
}
export interface PatientDisplay {
    firstName?: string;
    middleName?: string;
    lastName?: string;
    /** As the source gives it (`YYYY-MM-DD`, `M/D/YYYY`, …): format it with `date-of-birth`. */
    dateOfBirth?: string;
    /** Sex or gender, as the source gives it. */
    sex?: string;
    /** Present only when at least one part is known. */
    address?: PatientDisplayAddress;
}
/**
 * The patient's name, date of birth, sex and compact address from a context
 * payload's `fields`. Null when the fields name no patient (no first or last
 * name), or aren't an object.
 */
export declare function patientDisplayOf(fields: unknown): PatientDisplay | null;
/** "First Middle Last" from whichever parts are known; empty when none is. */
export declare function patientDisplayName(p: Pick<PatientDisplay, "firstName" | "middleName" | "lastName">): string;
//# sourceMappingURL=patient-display.d.ts.map