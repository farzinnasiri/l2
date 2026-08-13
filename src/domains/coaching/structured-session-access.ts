export function shouldClearStructuredSessionAfterAccessChange({
  hasAvailabilitySnapshot,
  fullCoachAccess,
  structuredSessionActive,
  structuredSessionStarted,
}: {
  hasAvailabilitySnapshot: boolean;
  fullCoachAccess: boolean;
  structuredSessionActive: boolean;
  structuredSessionStarted: boolean;
}) {
  return hasAvailabilitySnapshot
    && !fullCoachAccess
    && structuredSessionActive
    && !structuredSessionStarted;
}
