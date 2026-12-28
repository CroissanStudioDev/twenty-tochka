import { beforeEach, afterEach, it, expect, vi } from "vitest";
import { report, reconcile } from "../report";
const end = new Date(Date.now() + 10800000).toISOString().slice(0, 10);
const account = "407" + "0".repeat(17) + "/000000000";
const input = { start: end, number: "001", issued: "2026-01-01", amount: "170,50" };
const tx = {
  Amount: { amount: 170.5, currency: "RUB" },
  creditDebitIndicator: "Credit",
  documentProcessDate: end,
  status: "Booked",
  transactionId: "A",
  paymentId: "P",
  description: "Оплата по счёту №001 от 01.01.2026",
};
const statement = {
  accountId: account,
  statementId: "S",
  status: "Ready",
  startDateTime: end,
  endDateTime: end,
  startDateBalance: 0,
  endDateBalance: 170.5,
  Transaction: [tx],
};
const check = (patch: Partial<typeof statement>) =>
  reconcile({ ...statement, ...patch }, "001", input.issued, 17050);
const mock = vi.fn<typeof fetch>();
beforeEach(() => {
  vi.stubEnv("TOCHKA_TOKEN", "fixture");
  vi.stubEnv("TOCHKA_ACCOUNT", account);
  vi.stubGlobal("fetch", mock);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  mock.mockReset();
});
const ready = (pages = 1) =>
  mock
    .mockResolvedValueOnce(
      Response.json({ Data: { Statement: { accountId: account, statementId: "S" } } }),
    )
    .mockResolvedValueOnce(
      Response.json({ Data: { Statement: [statement] }, Meta: { totalPages: pages } }),
    );
it("requests only statements and strips identifiers", async () => {
  ready();
  const result = await report(input);
  expect(result.result?.received).toBe(17050);
  expect(result.result?.matches).toEqual([{ day: end, minor: 17050 }]);
  expect(JSON.stringify(result)).not.toContain("paymentId");
  expect(
    mock.mock.calls.map(([url, options]) => [
      new URL(String(url)).hostname,
      options?.method,
      options?.redirect,
    ]),
  ).toEqual([
    ["enter.tochka.com", "POST", "error"],
    ["enter.tochka.com", "GET", "error"],
  ]);
});
it("does not silently accept partial pages", async () => {
  ready(2);
  expect((await report(input)).error).toBeTruthy();
});
it("requires credentials and valid invoice amounts", async () => {
  expect((await report({ ...input, amount: "1.234" })).error).toBeTruthy();
  vi.stubEnv("TOCHKA_TOKEN", "");
  expect((await report(input)).error).toBeTruthy();
  expect(mock).not.toHaveBeenCalled();
});
it("keeps leading zeroes", () =>
  expect(check({ Transaction: [{ ...tx, description: "Счет №1 от 01.01.2026" }] }).other).toBe(1));
it.each([
  "Возврат по счету №001 от 01.01.2026",
  "Счет №001 от 01.01.2026 и №2 от 02.01.2026",
  "Пополнение",
  "Счет №001 от 01.01.2026 и 2 от 02.01.2026",
])("requests review for %s", (description) => {
  expect(check({ Transaction: [{ ...tx, description }] })).toMatchObject({
    review: 1,
    received: 0,
  });
});
it("checks totals and duplicate ids", () => {
  expect(() => check({ endDateBalance: 1 })).toThrow();
  expect(() => check({ Transaction: [tx, tx], endDateBalance: 341 })).toThrow();
  expect(() => check({ Transaction: [{ ...tx, status: "Pending" }] })).toThrow();
});
it("sums parts, excluding outgoing payments", () => {
  const part = {
    ...tx,
    transactionId: "B",
    paymentId: "Z",
    Amount: { amount: 0.01, currency: "RUB" },
  };
  expect(
    check({ Transaction: [tx, part, { ...part, creditDebitIndicator: "Debit" }] }).received,
  ).toBe(17051);
});
it("does not echo upstream errors", async () => {
  mock.mockRejectedValueOnce(new Error("private-fixture"));
  expect(JSON.stringify(await report(input))).not.toContain("private-fixture");
});

it("checks payer without returning taxpayer details", async () => {
  const payerInn = "1234567890";
  readyWithPayer();
  function readyWithPayer() {
    mock
      .mockResolvedValueOnce(
        Response.json({ Data: { Statement: { accountId: account, statementId: "S" } } }),
      )
      .mockResolvedValueOnce(
        Response.json({
          Data: {
            Statement: [{ ...statement, Transaction: [{ ...tx, DebtorParty: { inn: payerInn } }] }],
          },
          Meta: { totalPages: 1 },
        }),
      );
  }
  const result = await report({ ...input, payerInn });
  expect(result.result).toMatchObject({ payerChecked: true, received: 17050 });
  expect(JSON.stringify(result)).not.toContain(payerInn);
  expect(JSON.stringify(mock.mock.calls)).not.toContain(payerInn);
});
it.each([{}, { inn: "9876543210" }])("excludes unverified payer %j", (DebtorParty) => {
  expect(
    reconcile(
      { ...statement, Transaction: [{ ...tx, DebtorParty }] },
      "001",
      input.issued,
      17050,
      "1234567890",
    ),
  ).toMatchObject({ received: 0, review: 1, matches: [] });
});
it("rejects partial taxpayer ID before bank access", async () => {
  expect((await report({ ...input, payerInn: "123" })).error).toBeTruthy();
  expect(mock).not.toHaveBeenCalled();
});
