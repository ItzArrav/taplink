export { getAdapter, samplePayload } from "./adapters";
export {
  buildMenuFeed,
  createAggregatorOrder,
  dispatchAggregatorStatus,
  publishMenuAvailability,
  updateMenuAvailabilityFromFeed,
} from "./service";
export type {
  AggregatorProvider,
  AggregatorStatus,
  NormalizedAggregatorOrder,
  ParseResult,
} from "./types";
