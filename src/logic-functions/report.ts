import { defineLogicFunction } from "twenty-sdk/define";
import type { RoutePayload } from "twenty-sdk/logic-function";
import { report } from "../report";
export default defineLogicFunction({
  universalIdentifier: "2345133d-01bb-4306-9da8-14bc875e29e7",
  name: "tochka-report",
  timeoutSeconds: 25,
  handler: async (event: RoutePayload) => report(event.body),
  httpRouteTriggerSettings: {
    path: "/croissan/tochka/report",
    httpMethod: "POST",
    isAuthRequired: true,
  },
});
