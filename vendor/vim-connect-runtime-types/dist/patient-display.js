// Leaf module — zero imports, so any surface (the extension's side panel, the
// demo app, a third-party app) can take it without the zod schema graph.
//
// The one reader of a `patient` context payload's display fields. The
// extraction engine stores fields nested (`fields.demographics.firstName`) or
// as flat dotted keys (`fields['demographics.firstName']`) depending on the
// collection, and some collections say `dob` / `sex` where others say
// `dateOfBirth` / `gender`. Everything that shows who the patient is reads it
// here, so the side panel and the apps never disagree.
//
// PHI: nothing here logs or stores what it reads.
const text = (v) => (typeof v === "string" && v.trim() ? v.trim() : undefined);
/** `path` read nested first, then as one flat dotted key. */
function read(fields, path) {
    let node = fields;
    for (const part of path.split(".")) {
        node = node !== null && typeof node === "object" ? node[part] : undefined;
    }
    return text(node) ?? text(fields[path]);
}
function first(fields, paths) {
    for (const p of paths) {
        const v = read(fields, p);
        if (v !== undefined)
            return v;
    }
    return undefined;
}
/**
 * The patient's name, date of birth, sex and compact address from a context
 * payload's `fields`. Null when the fields name no patient (no first or last
 * name), or aren't an object.
 */
export function patientDisplayOf(fields) {
    if (fields === null || typeof fields !== "object")
        return null;
    const f = fields;
    const firstName = read(f, "demographics.firstName");
    const lastName = read(f, "demographics.lastName");
    if (firstName === undefined && lastName === undefined)
        return null;
    const address = {};
    const city = first(f, ["address.city", "demographics.address.city"]);
    const state = first(f, ["address.state", "demographics.address.state"]);
    const zip = first(f, ["address.zipCode", "address.zip", "demographics.address.zipCode", "demographics.address.zip"]);
    if (city)
        address.city = city;
    if (state)
        address.state = state;
    if (zip)
        address.zip = zip;
    const out = { firstName, lastName };
    const middleName = read(f, "demographics.middleName");
    if (middleName)
        out.middleName = middleName;
    const dateOfBirth = first(f, ["demographics.dateOfBirth", "demographics.dob"]);
    if (dateOfBirth)
        out.dateOfBirth = dateOfBirth;
    const sex = first(f, ["demographics.gender", "demographics.sex"]);
    if (sex)
        out.sex = sex;
    if (city || state || zip)
        out.address = address;
    return out;
}
/** "First Middle Last" from whichever parts are known; empty when none is. */
export function patientDisplayName(p) {
    return [p.firstName, p.middleName, p.lastName]
        .map(text)
        .filter((part) => part !== undefined)
        .join(" ");
}
//# sourceMappingURL=patient-display.js.map