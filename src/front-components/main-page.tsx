import {
  defineFrontComponent,
  PageLayoutType,
  STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS,
} from "twenty-sdk/define";
import {
  MAIN_PAGE_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER,
  APP_DISPLAY_NAME,
  APP_DESCRIPTION,
} from "../constants/universal-identifiers";
import { DealWidget, ReportView } from "../report-view";
import { useSelectedObjectMetadata, useSelectedRecordIds } from "twenty-sdk/front-component";
const MainPage = () => {
  const ids = useSelectedRecordIds();
  const meta = useSelectedObjectMetadata();
  return meta?.nameSingular === "opportunity" || ids.length > 0 ? <DealWidget /> : <ReportView />;
};
export default defineFrontComponent({
  universalIdentifier: MAIN_PAGE_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER,
  name: APP_DISPLAY_NAME,
  description: APP_DESCRIPTION,
  component: MainPage,
  widgetAvailability: {
    pageLayoutType: PageLayoutType.RECORD_PAGE,
    objectUniversalIdentifiers: [
      STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.opportunity.universalIdentifier,
    ],
  },
});
