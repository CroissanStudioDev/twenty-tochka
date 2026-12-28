import { obj, fail, optionalFilter } from "./common";
export const readDeal = (raw: unknown, id: string) => {
  const row = obj(obj(obj(raw).data).opportunity);
  if (row.id !== id) return fail();
  const field = (key: string) => {
    const value = row[key];
    if (typeof value !== "string" || !value.trim()) return fail();
    return value.trim();
  };
  const number = field("tochkaInvoiceNumber"),
    issued = field("tochkaInvoiceDate"),
    amount = field("tochkaInvoiceRub");
  if (
    !/^[\p{L}\d_/-]{1,60}$/u.test(number) ||
    !/^\d{4}-\d{2}-\d{2}$/u.test(issued) ||
    !Number.isFinite(Date.parse(issued)) ||
    new Date(issued).toISOString().slice(0, 10) !== issued ||
    !/^\d{1,12}([.,]\d{1,2})?$/u.test(amount) ||
    Number(amount.replace(",", ".")) <= 0
  )
    return fail();
  return { payerInn: optionalFilter(row.tochkaPayerInn), number, issued, amount };
};
