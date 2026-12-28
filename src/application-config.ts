import { defineApplication } from "twenty-sdk/define";

import {
  APP_DESCRIPTION,
  APP_DISPLAY_NAME,
  APPLICATION_UNIVERSAL_IDENTIFIER,
} from "src/constants/universal-identifiers";

export default defineApplication({
  universalIdentifier: APPLICATION_UNIVERSAL_IDENTIFIER,
  author: "Croissan Studio",
  logo: "public/logo.svg",
  galleryImages: ["public/report.png"],
  websiteUrl: "https://github.com/CroissanStudioDev/twenty-tochka",
  displayName: APP_DISPLAY_NAME,
  description: APP_DESCRIPTION,
  applicationVariables: {
    TOCHKA_ACCOUNT: {
      label: "Account / BIC",
      universalIdentifier: "8ac7ee33-391b-414c-95ea-9c35f7e6e41c",
      isSecret: true,
      isRequired: true,
      scope: "USER",
    },
    TOCHKA_TOKEN: {
      label: "ReadStatements JWT",
      universalIdentifier: "1080f98a-c078-4e96-9be4-eb28cdd365f1",
      isSecret: true,
      isRequired: true,
      scope: "USER",
    },
  },
});
