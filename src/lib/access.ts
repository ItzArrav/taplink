export type AccessUser = {
  id: string;
  role: string;
  venueId?: string | null;
};

export type CardAccess = {
  ownerId: string | null;
  resellerId?: string | null;
};

export type VenueAccess = {
  id: string;
  ownerId: string;
};

/** Owners manage their cards; resellers can view (QR) their assigned cards. */
export function canAccessCard(
  user: AccessUser,
  card: CardAccess,
): boolean {
  if (user.role === "superadmin") return true;
  if (card.ownerId && card.ownerId === user.id) return true;
  return Boolean(card.resellerId && card.resellerId === user.id);
}

export function canManageCard(
  user: AccessUser,
  card: CardAccess,
): boolean {
  if (user.role === "superadmin") return true;
  return Boolean(card.ownerId && card.ownerId === user.id);
}

export function canAccessVenue(
  user: AccessUser,
  venue: VenueAccess,
): boolean {
  if (user.role === "superadmin") return true;
  if (user.role === "staff") return user.venueId === venue.id;
  return venue.ownerId === user.id;
}
