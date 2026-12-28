import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS } from "twenty-sdk/define";
export default defineField({
  universalIdentifier: "1bce5456-86bc-451b-890d-d37a7f1cf203",
  objectUniversalIdentifier: STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.opportunity.universalIdentifier,
  name: "tochkaInvoiceDate",
  label: "Дата счёта (ГГГГ-ММ-ДД)",
  type: FieldType.TEXT,
});
