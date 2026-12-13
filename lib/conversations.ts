import { supabase } from '@/lib/supabase';

export type ConversationRoomInfo = {
  id: string;
  owner_id: string;
  title: string;
  rent: number;
  area: string;
  city: string;
};

/**
 * Formats a room's rent and place into a concise single-line summary.
 */
export function formatRoomSummary(
  room: Pick<ConversationRoomInfo, 'rent' | 'area' | 'city'>
): string {
  const rentText = `₹${Number(room.rent).toLocaleString('en-IN')}/mo`;
  const place = [room.area, room.city].filter(Boolean).join(', ');
  return place ? `${rentText} • ${place}` : rentText;
}

/**
 * Fetches the most recent active listing for each owner ID provided.
 */
export async function fetchListingsForUsers(
  userIds: string[]
): Promise<Map<string, ConversationRoomInfo>> {
  const uniqueIds = Array.from(new Set(userIds.filter(Boolean)));
  const listingsByOwner = new Map<string, ConversationRoomInfo>();

  if (uniqueIds.length === 0) {
    return listingsByOwner;
  }

  const { data, error } = await supabase
    .from('listings')
    .select('id, owner_id, title, rent, area, city')
    .in('owner_id', uniqueIds)
    .eq('is_active', true)
    .order('created_at', { ascending: false });

  if (error || !data) {
    return listingsByOwner;
  }

  for (const row of data as ConversationRoomInfo[]) {
    if (!listingsByOwner.has(row.owner_id)) {
      listingsByOwner.set(row.owner_id, row);
    }
  }

  return listingsByOwner;
}

/**
 * Resolves the room associated with a conversation, preferring the other participant's listing.
 */
export function resolveConversationRoom(
  participantA: string,
  participantB: string,
  currentUserId: string,
  listingsByOwner: Map<string, ConversationRoomInfo>
): ConversationRoomInfo | null {
  const otherUserId =
    participantA === currentUserId ? participantB : participantA;

  return (
    listingsByOwner.get(otherUserId) ??
    listingsByOwner.get(currentUserId) ??
    null
  );
}
