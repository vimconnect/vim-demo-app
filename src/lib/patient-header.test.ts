import { describe, it, expect, vi } from "vitest";
import { fetchPatientHeader, mergePatientHeaders, needsPatientLookup, openPatientHeader, patientHeaderOfFields, patientSourceOf, type PatientHeaderData } from "./patient-header";

describe("patientHeaderOfFields", () => {
  it("reads nested fields: name, DOB, sex and the address", () => {
    expect(
      patientHeaderOfFields({
        demographics: { firstName: "Maria", lastName: "Lopez", dateOfBirth: "1962-03-14", gender: "female" },
        address: { city: "Austin", state: "TX", zipCode: "78701", address1: "1 Main St" },
      }),
    ).toEqual({
      name: "Maria Lopez",
      dateOfBirth: "1962-03-14",
      sex: "female",
      address: { city: "Austin", state: "TX", zip: "78701" },
    });
  });

  it("reads flat dotted keys, dob and the demographics address", () => {
    expect(
      patientHeaderOfFields({
        "demographics.firstName": "James",
        "demographics.lastName": "Carter",
        "demographics.dob": "11/02/1985",
        "demographics.sex": "M",
        "demographics.address.city": "Brooklyn",
      }),
    ).toEqual({ name: "James Carter", dateOfBirth: "11/02/1985", sex: "M", address: { city: "Brooklyn" } });
  });

  it("includes the middle name, as the side panel does", () => {
    expect(patientHeaderOfFields({ demographics: { firstName: "Maria", middleName: "Ana", lastName: "Lopez" } })?.name).toBe("Maria Ana Lopez");
  });

  it("leaves out an address it has no part of, and returns null with no name", () => {
    expect(patientHeaderOfFields({ demographics: { firstName: "Alex" } })).toEqual({ name: "Alex" });
    expect(patientHeaderOfFields({ demographics: {} })).toBeNull();
    expect(patientHeaderOfFields(null)).toBeNull();
    expect(patientHeaderOfFields(undefined)).toBeNull();
  });
});

describe("patientSourceOf", () => {
  it("reads chart_open:patient as the patient, with identifiers.sourceId as its id", () => {
    const fields = { identifiers: { sourceId: "s-1", ehrPatientId: "e-1" }, demographics: { firstName: "Alice" } };
    expect(patientSourceOf("chart_open:patient", { id: "ctx-1", type: "patient", fields })).toEqual({ id: "s-1", fields });
  });

  it("keeps an open chart with no fields, so the header can say Unknown patient", () => {
    expect(patientSourceOf("chart_open:patient", { fields: {} })).toEqual({ id: null, fields: {} });
  });

  it("reads the patient an entity context embeds", () => {
    const patient = { identifiers: { sourceId: "p-9" } };
    expect(patientSourceOf("encounter_open:encounter", { id: "enc-1", fields: { patient } })).toEqual({ id: "p-9", fields: patient });
    const named = { identifiers: { sourceId: "p-2" }, demographics: { firstName: "Edith", lastName: "Grant" } };
    expect(patientSourceOf("claim_open:claim", { fields: { patient: named } })).toEqual({ id: "p-2", fields: named });
  });

  it("uses only identifiers.sourceId as the id", () => {
    expect(patientSourceOf("order_open:order", { fields: { patient: { identifiers: { ehrPatientId: "e-1" } } } })).toBeNull();
    expect(patientSourceOf("chart_open:patient", { fields: { identifiers: { ehrPatientId: "e-1" } } })?.id).toBeNull();
  });

  it("ignores the duplicate <event>:patient keys and entity contexts with no patient", () => {
    expect(patientSourceOf("encounter_open:patient", { id: "p-1", fields: { demographics: { firstName: "Bob" } } })).toBeNull();
    expect(patientSourceOf("referral_open:referral", { id: "r-1", fields: { basicInformation: {} } })).toBeNull();
    expect(patientSourceOf("order_open:order", { fields: { patient: {} } })).toBeNull();
    expect(patientSourceOf("chart_open:patient", null)).toBeNull();
  });
});

describe("mergePatientHeaders", () => {
  it("takes each part from the first header that has it", () => {
    expect(
      mergePatientHeaders([
        { name: "Edith Grant" },
        null,
        { name: "Edith Louise Grant", dateOfBirth: "1947-02-27", sex: "female", address: { city: "Springfield", zip: "62701" } },
        { name: "", address: { state: "IL" } },
      ]),
    ).toEqual({ name: "Edith Grant", dateOfBirth: "1947-02-27", sex: "female", address: { city: "Springfield", state: "IL", zip: "62701" } });
  });

  it("returns null when nothing names the patient", () => {
    expect(mergePatientHeaders([null, undefined])).toBeNull();
  });
});

describe("needsPatientLookup", () => {
  it("is true until name, DOB, sex and address are all known", () => {
    expect(needsPatientLookup(null)).toBe(true);
    expect(needsPatientLookup({ name: "Edith Grant" })).toBe(true);
    expect(needsPatientLookup({ name: "A B", dateOfBirth: "1985-03-15", sex: "female", address: { city: "Springfield" } })).toBe(false);
  });
});

describe("openPatientHeader", () => {
  const alice = { demographics: { firstName: "Alice", lastName: "Johnson", dateOfBirth: "1985-03-15", gender: "female" }, address: { city: "Springfield" } };
  const lookup = (id: string, h: PatientHeaderData) => new Map([[id, h]]);

  it("returns null with no open context", () => {
    expect(openPatientHeader([], new Map())).toBeNull();
  });

  it("never fills one patient's header from another patient's still-open context", () => {
    const open = openPatientHeader([{ id: "bob", fields: { identifiers: { sourceId: "bob" } } }, { id: "alice", fields: alice }], new Map());
    expect(open).toEqual({ id: "bob", fromContext: null, header: { name: "" } });
  });

  it("merges the newest patient's sources, then that patient's getPatient result", () => {
    const open = openPatientHeader(
      [
        { id: "edith", fields: { demographics: { firstName: "Edith", lastName: "Grant" } } },
        { id: "alice", fields: alice },
      ],
      new Map([...lookup("edith", { name: "Edith Louise Grant", dateOfBirth: "1947-02-27", sex: "female", address: { city: "Springfield", state: "IL", zip: "62701" } }), ...lookup("alice", { name: "x", sex: "male" })]),
    );
    expect(open?.fromContext).toEqual({ name: "Edith Grant" });
    expect(open?.header).toEqual({ name: "Edith Grant", dateOfBirth: "1947-02-27", sex: "female", address: { city: "Springfield", state: "IL", zip: "62701" } });
  });

  it("never merges an id-less source with another source", () => {
    const idless = { id: null, fields: alice };
    const bobNoId = { id: null, fields: { demographics: { firstName: "Bob", lastName: "Martinez", gender: "male" }, address: { state: "IL" } } };
    expect(openPatientHeader([idless, { id: "bob", fields: {} }], new Map())?.header.name).toBe("Alice Johnson");
    expect(openPatientHeader([{ id: "bob", fields: {} }, idless], new Map())?.header).toEqual({ name: "" });
    expect(openPatientHeader([idless, bobNoId], new Map())?.header).toEqual(openPatientHeader([idless], new Map())?.header);
  });
});

describe("fetchPatientHeader", () => {
  it("reads the header from a successful getPatient for that id", async () => {
    const getPatient = vi.fn().mockResolvedValue({ success: true, data: alicePatient() });
    await expect(fetchPatientHeader({ getPatient }, "p-1")).resolves.toEqual({ name: "Alice Johnson", sex: "female" });
    expect(getPatient).toHaveBeenCalledWith({ patientId: "p-1" });
  });

  it("returns null on success:false or a missing API, and lets a thrown error through", async () => {
    await expect(fetchPatientHeader({ getPatient: vi.fn().mockResolvedValue({ success: false, data: alicePatient() }) }, "p-1")).resolves.toBeNull();
    await expect(fetchPatientHeader(undefined, "p-1")).resolves.toBeNull();
    await expect(fetchPatientHeader({ getPatient: vi.fn().mockRejectedValue(new Error("boom")) }, "p-1")).rejects.toThrow("boom");
  });

  function alicePatient() {
    return { identifiers: { sourceId: "p-1" }, demographics: { firstName: "Alice", lastName: "Johnson", gender: "female" as const } };
  }
});
