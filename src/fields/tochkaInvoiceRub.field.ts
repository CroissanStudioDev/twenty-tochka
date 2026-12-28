import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS } from "twenty-sdk/define";
export default defineField({
  universalIdentifier: "d1d5ab2c-5bdf-453a-a64c-a0d643e216fd",
  objectUniversalIdentifier: STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.opportunity.universalIdentifier,
  name: "tochkaInvoiceRub",
  label: "Сумма счёта в рублях",
  type: FieldType.TEXT,
});
