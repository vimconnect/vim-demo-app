import { describe, it, expect } from "vitest";
import { patientHeaderOf } from "./patient-header";

describe("patientHeaderOf", () => {
  it("reads nested fields: name, DOB, sex and the address", () => {
    expect(
      patientHeaderOf({
        fields: {
          demographics: { firstName: "Maria", lastName: "Lopez", dateOfBirth: "1962-03-14", gender: "female" },
          address: { city: "Austin", state: "TX", zipCode: "78701", address1: "1 Main St" },
        },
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
      patientHeaderOf({
        fields: {
          "demographics.firstName": "James",
          "demographics.lastName": "Carter",
          "demographics.dob": "11/02/1985",
          "demographics.sex": "M",
          "demographics.address.city": "Brooklyn",
        },
      }),
    ).toEqual({ name: "James Carter", dateOfBirth: "11/02/1985", sex: "M", address: { city: "Brooklyn", state: undefined, zip: undefined } });
  });

  it("includes the middle name, as the side panel does", () => {
    expect(patientHeaderOf({ fields: { demographics: { firstName: "Maria", middleName: "Ana", lastName: "Lopez" } } })?.name).toBe("Maria Ana Lopez");
  });

  it("leaves out an address it has no part of, and returns null with no name", () => {
    expect(patientHeaderOf({ fields: { demographics: { firstName: "Alex" } } })).toEqual({ name: "Alex", dateOfBirth: undefined, sex: undefined });
    expect(patientHeaderOf({ fields: { demographics: {} } })).toBeNull();
    expect(patientHeaderOf({ fields: null })).toBeNull();
    expect(patientHeaderOf(undefined)).toBeNull();
  });
});
