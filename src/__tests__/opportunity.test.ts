import { it, expect } from "vitest";
import { readDeal } from "../opportunity";
const record = (values: object) => ({ data: { opportunity: { id: "current", ...values } } });
const fields = {
  tochkaInvoiceNumber: "001",
  tochkaInvoiceDate: "2026-01-02",
  tochkaInvoiceRub: "150,25",
};
it("extracts only report fields", () =>
  expect(readDeal(record({ ...fields, name: "private" }), "current")).toEqual({
    payerInn: "",
    number: "001",
    issued: "2026-01-02",
    amount: "150,25",
  }));
it("rejects stale deal IDs", () => expect(() => readDeal(record(fields), "previous")).toThrow());
it("rejects missing permissions", () => expect(() => readDeal(record({}), "current")).toThrow());
it.each([
  { tochkaInvoiceNumber: "" },
  { tochkaInvoiceDate: "2026-02-29" },
  { tochkaInvoiceRub: "0" },
  { tochkaInvoiceRub: "1.234" },
])("rejects invalid metadata %j", (patch) =>
  expect(() => readDeal(record({ ...fields, ...patch }), "current")).toThrow(),
);
it("rejects malformed optional filters instead of broadening the report", () =>
  expect(() => readDeal(record({ ...fields, tochkaPayerInn: "bad" }), "current")).toThrow());
