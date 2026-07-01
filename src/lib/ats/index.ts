import { AtsType, type Company } from "@prisma/client";
import { fetchGreenhouse } from "./greenhouse";
import { fetchLever } from "./lever";
import { fetchAshby } from "./ashby";
import { fetchFallback } from "./fallback";
import type { NormalizedJob } from "./types";

export type { NormalizedJob } from "./types";
export { detectAts } from "./detect";

// Dispatch to the right fetcher based on the company's configured ATS.
export async function fetchByAts(company: Pick<Company, "atsType" | "atsIdentifier" | "careersUrl">): Promise<NormalizedJob[]> {
  switch (company.atsType) {
    case AtsType.GREENHOUSE:
      return fetchGreenhouse(company.atsIdentifier);
    case AtsType.LEVER:
      return fetchLever(company.atsIdentifier);
    case AtsType.ASHBY:
      return fetchAshby(company.atsIdentifier);
    case AtsType.WORKDAY:
    case AtsType.CUSTOM:
    default:
      return fetchFallback(company.careersUrl);
  }
}
