export function isTamilScript(text?: string | null): boolean {
  if (!text) return false;
  return /[\u0B80-\u0BFF]/.test(text);
}

export interface PartyNameDisplay {
  primary: string;
  secondary?: string;
}

export function getPartyDisplayName(
  party: { name?: string; nameTamil?: string; tamilName?: string },
  searchQuery?: string
): PartyNameDisplay {
  if (!party) return { primary: "Unnamed" };

  const tamil = party.nameTamil || party.tamilName;
  const english = party.name;
  const hasTamil = Boolean(tamil);
  const hasEnglish = Boolean(english);

  // If user searched in Tamil and Tamil name is available, prioritize Tamil as primary
  if (searchQuery && isTamilScript(searchQuery) && hasTamil) {
    return {
      primary: tamil!,
      secondary: hasEnglish && english !== tamil ? english : undefined,
    };
  }

  // Otherwise, default English primary with Tamil secondary subtitle
  if (hasEnglish) {
    return {
      primary: english!,
      secondary: hasTamil && tamil !== english ? tamil : undefined,
    };
  }

  // If only Tamil is present
  if (hasTamil) {
    return {
      primary: tamil!,
      secondary: undefined,
    };
  }

  return { primary: "Unnamed" };
}

export function partyMatchesQuery(
  party: { name?: string; nameTamil?: string; tamilName?: string; phone?: string; gstin?: string },
  query?: string
): boolean {
  if (!query) return true;
  const search = query.trim().toLowerCase();
  if (!search) return true;

  const nameMatch = party.name?.toLowerCase().includes(search) || false;
  const nameTamilMatch = (party.nameTamil || party.tamilName)?.toLowerCase().includes(search) || false;
  const phoneMatch = party.phone?.includes(search) || false;
  const gstinMatch = party.gstin?.toLowerCase().includes(search) || false;

  return nameMatch || nameTamilMatch || phoneMatch || gstinMatch;
}
