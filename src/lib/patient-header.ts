/**
 * The open patient, as the in-app Patient Header shows it: name, date of birth, sex and a
 * compact address, read with the shared `patientDisplayOf` (the same reader the extension's
 * side panel uses). PHI: nothing here logs or stores it.
 */
import type { PatientApi } from "@vimconnect/app-sdk";
import { patientDisplayName, patientDisplayOf, type PatientAddress } from "@vim-connect/ui";

export interface PatientHeaderData {
  name: string;
  dateOfBirth?: string;
  sex?: string;
  address?: PatientAddress;
}

/** The patient one open context names: its EHR id when known, and the fields it carries. */
export interface PatientSource {
  id: string | null;
  fields: unknown;
}

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => v !== null && typeof v === "object";
const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);

/** Null when the fields name no patient (no first or last name). */
export function patientHeaderOfFields(fields: unknown): PatientHeaderData | null {
  const p = patientDisplayOf(fields);
  if (p === null) return null;
  return {
    name: patientDisplayName(p),
    ...(p.dateOfBirth ? { dateOfBirth: p.dateOfBirth } : {}),
    ...(p.sex ? { sex: p.sex } : {}),
    ...(p.address ? { address: p.address } : {}),
  };
}

function sourceIdOf(patient: unknown): string | null {
  const ids = isObj(patient) ? patient.identifiers : undefined;
  return (isObj(ids) && str(ids.sourceId)) || null;
}

/**
 * The patient a context payload names. `chart_open:patient` (bare `patient` in the dev preview
 * SDK) is the patient itself; any other entity context, such as `encounter_open:encounter`,
 * names it in its `patient` field. `<event>:patient` keys of other events are ignored. The id
 * is `identifiers.sourceId`, the value `patient.getPatient` takes as `patientId`.
 */
export function patientSourceOf(contextKey: string, contextData: unknown): PatientSource | null {
  if (!isObj(contextData)) return null;
  const fields = contextData.fields;
  if (contextKey === "chart_open:patient" || contextKey === "patient") {
    return { id: sourceIdOf(fields), fields };
  }
  if (contextKey.endsWith(":patient")) return null;
  const patient = isObj(fields) ? fields.patient : undefined;
  if (!isObj(patient)) return null;
  const id = sourceIdOf(patient);
  if (id === null && patientDisplayOf(patient) === null) return null;
  return { id, fields: patient };
}

/**
 * One header from every open source, newest first: each part comes from the first source
 * that has it. Null when no source names the patient.
 */
export function mergePatientHeaders(headers: readonly (PatientHeaderData | null | undefined)[]): PatientHeaderData | null {
  const known = headers.filter((h): h is PatientHeaderData => !!h);
  if (known.length === 0) return null;
  const pick = <K extends keyof PatientHeaderData>(k: K) => known.find((h) => h[k])?.[k];
  const city = known.find((h) => h.address?.city)?.address?.city;
  const state = known.find((h) => h.address?.state)?.address?.state;
  const zip = known.find((h) => h.address?.zip)?.address?.zip;
  const dateOfBirth = pick("dateOfBirth");
  const sex = pick("sex");
  return {
    name: pick("name") ?? "",
    ...(dateOfBirth ? { dateOfBirth } : {}),
    ...(sex ? { sex } : {}),
    ...(city || state || zip ? { address: { ...(city ? { city } : {}), ...(state ? { state } : {}), ...(zip ? { zip } : {}) } } : {}),
  };
}

/** True when the header still lacks a part `getPatient` can supply. */
export function needsPatientLookup(header: PatientHeaderData | null): boolean {
  return !header || !header.name || !header.dateOfBirth || !header.sex || !header.address;
}

export interface OpenPatientHeader {
  /** The open patient's `identifiers.sourceId`; null when no open context names one. */
  id: string | null;
  /** What the open contexts say about that patient alone. */
  fromContext: PatientHeaderData | null;
  /** `fromContext` completed by that patient's `getPatient` result; `{ name: "" }` when nothing names them. */
  header: PatientHeaderData;
}

/**
 * The header for the newest open context's patient. Only sources with that same id are
 * merged; when the newest source has no id, it is the header's only source.
 * `sources` is newest first. Null when no context is open.
 */
export function openPatientHeader(
  sources: readonly PatientSource[],
  lookups: ReadonlyMap<string, PatientHeaderData>,
): OpenPatientHeader | null {
  if (sources.length === 0) return null;
  const id = sources[0].id;
  const fromContext = mergePatientHeaders(
    (id === null ? [sources[0]] : sources.filter((src) => src.id === id)).map((src) => patientHeaderOfFields(src.fields)),
  );
  const header = mergePatientHeaders([fromContext, id ? lookups.get(id) : null]) ?? { name: "" };
  return { id, fromContext, header };
}

/** The patient's header from `getPatient`; null when the call is missing, fails or names no one. */
export async function fetchPatientHeader(
  api: Pick<PatientApi, "getPatient"> | undefined,
  patientId: string,
): Promise<PatientHeaderData | null> {
  if (!api || typeof api.getPatient !== "function") return null;
  const result = await api.getPatient({ patientId });
  return result?.success ? patientHeaderOfFields(result.data) : null;
}
