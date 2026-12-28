import { fail, getBody, obj, optionalFilter } from "./common";

const dayMs = 86400000;
const day = (t: number) => new Date(t).toISOString().slice(0, 10);
const validDay = (v: unknown): v is string =>
  typeof v === "string" &&
  /^\d{4}-\d\d-\d\d$/u.test(v) &&
  Number.isFinite(Date.parse(v)) &&
  day(Date.parse(v)) === v;
const minor = (v: unknown) => {
  if (typeof v !== "number" && typeof v !== "string") return fail();
  const m = /^(-?)(\d{1,12})(?:[.,](\d{1,2}))?$/u.exec(String(v));
  if (!m) return fail();
  return (m[1] ? -1 : 1) * (Number(m[2]) * 100 + Number((m[3] ?? "").padEnd(2, "0")));
};
const sum = (a: number, b: number) => (Number.isSafeInteger(a + b) ? a + b : fail());
const id = (s: unknown) => (typeof s === "string" && s.trim() !== "" ? s : fail());

export const reconcile = (
  raw: unknown,
  number: string,
  issued: string,
  expected: number,
  payerInn = "",
) => {
  const s = obj(raw);
  let balance = minor(s.startDateBalance);
  const list = s.Transaction ?? [];
  if (!Array.isArray(list)) return fail();
  const matches: { day: string; minor: number }[] = [];
  const ops = new Set<string>(),
    payments = new Set<string>();
  let other = 0,
    review = 0,
    received = 0;
  for (const item of list) {
    const t = obj(item),
      value = obj(t.Amount),
      amount = minor(value.amount);
    const direction = t.creditDebitIndicator;
    if (
      t.status !== "Booked" ||
      value.currency !== "RUB" ||
      amount <= 0 ||
      (direction !== "Credit" && direction !== "Debit") ||
      /мемориальн/iu.test(String(t.transactionTypeCode))
    )
      return fail();
    const date = t.documentProcessDate;
    if (!validDay(date) || date < id(s.startDateTime) || date > id(s.endDateTime)) return fail();
    balance = sum(balance, direction === "Credit" ? amount : -amount);
    if (direction !== "Credit") continue;
    const purpose = String(t.description ?? "");
    const ref =
      /(?:^|[^\p{L}\d])сч[её]т(?:у|а)?\s*(?:на\s+оплату\s*)?(?:№|#|n(?:o)?\.?)?\s*([\p{L}\d_/-]+)\s+от\s+(\d\d)\.(\d\d)\.(\d{4}|\d{2})\b/iu.exec(
        purpose,
      );
    const op = t.transactionId,
      payment = t.paymentId;
    if (typeof op !== "string" || !op.trim() || typeof payment !== "string" || !payment.trim()) {
      review++;
      continue;
    }
    if (ops.has(op) || payments.has(payment)) return fail();
    ops.add(op);
    payments.add(payment);
    if (
      !ref ||
      (purpose.match(/сч[её]т/giu) ?? []).length !== 1 ||
      (purpose.match(/[№#]/gu) ?? []).length > 1 ||
      /возврат|возмещ|сторно|между своими|перевод собственных|(?:и|,|;)\s*(?:№|#)?\s*\d+\s+от/iu.test(
        purpose,
      )
    ) {
      review++;
      continue;
    }
    const issuedDate = [ref[4].length === 2 ? "20" + ref[4] : ref[4], ref[3], ref[2]].join("-");
    if (ref[1].toUpperCase() !== number || issuedDate !== issued) {
      other++;
      continue;
    }
    if (payerInn && (!t.DebtorParty || obj(t.DebtorParty).inn !== payerInn)) {
      review++;
      continue;
    }
    if (date < issued) {
      review++;
      continue;
    }
    received = sum(received, amount);
    matches.push({ day: date, minor: amount });
  }
  if (balance !== minor(s.endDateBalance)) return fail();
  return { received, expected, review, other, matches };
};

export const report = async (body: unknown) => {
  const token = process.env.TOCHKA_TOKEN?.trim(),
    account = process.env.TOCHKA_ACCOUNT?.trim();
  if (!token || !account || !/^407\d{17}\/\d{9}$/u.test(account))
    return { error: "Укажите личный ключ и счёт компании в настройках приложения." };
  const end = day(Date.now() + 10800000);
  let payerInn: string, number: string, issued: string, start: string, expected: number;
  try {
    const b = obj(body);
    payerInn = optionalFilter(b.payerInn);
    number = id(b.number).trim().toUpperCase();
    issued = id(b.issued);
    start = id(b.start);
    expected = minor(b.amount);
    if (
      !/^[\p{L}\d_/-]{1,60}$/u.test(number) ||
      !validDay(issued) ||
      issued > end ||
      !validDay(start) ||
      start > end ||
      Date.parse(end) - Date.parse(start) > 30 * dayMs ||
      expected <= 0
    )
      fail();
  } catch {
    return {
      error: "Проверьте ИНН, номер, даты и сумму. Период до сегодняшнего дня — не более 31 дня.",
    };
  }
  const bounds = { accountId: account, startDateTime: start, endDateTime: end };
  const signal = AbortSignal.timeout(19000);
  const request = async (path: string, data?: object) =>
    getBody(
      await fetch("https://enter.tochka.com/uapi/open-banking/v1.0/" + path, {
        method: data ? "POST" : "GET",
        headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
        redirect: "error",
        signal,
        body: data ? JSON.stringify(data) : undefined,
      }),
    );
  try {
    const init = obj(
      obj(obj(await request("statements", { Data: { Statement: bounds } })).Data).Statement,
    );
    const sid = id(init.statementId);
    if (init.accountId !== account || !/^[\w-]+$/u.test(sid)) return fail();
    for (const wait of [0, 1500, 3000, 5000]) {
      if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
      const response = obj(await request("accounts/" + account + "/statements/" + sid));
      const rows = obj(response.Data).Statement;
      if (!Array.isArray(rows) || rows.length !== 1) return fail();
      const s = obj(rows[0]);
      if (
        s.accountId !== account ||
        (s.statementId !== undefined && s.statementId !== sid) ||
        s.startDateTime !== start ||
        s.endDateTime !== end
      )
        return fail();
      if (s.status === "Ready") {
        if (obj(response.Meta).totalPages !== 1) return fail();
        return {
          result: {
            start,
            end,
            payerChecked: !!payerInn,
            ...reconcile(s, number, issued, expected, payerInn),
          },
        };
      }
      if (s.status !== "Created" && s.status !== "Processing") return fail();
    }
    return { error: "Банк ещё готовит выписку. Повторите проверку позже." };
  } catch {
    return { error: "Выписку не удалось проверить. Проверьте доступ, период и остатки в банке." };
  }
};
