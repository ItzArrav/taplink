/**
 * A guest session is only reusable when it is still open and belongs to the
 * exact table in the URL. Reusing a session from another table would blend two
 * parties' orders, and reusing a settled one would hide the new visit.
 */
export function isReusableGuestSession(
  existing: { status: string; tableId: string } | null | undefined,
  tableId: string,
) {
  return Boolean(
    existing && existing.status === "open" && existing.tableId === tableId,
  );
}
