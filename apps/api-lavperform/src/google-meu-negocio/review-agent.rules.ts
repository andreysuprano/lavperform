const STAR_MAP: Record<string, number> = {
  ONE: 1,
  TWO: 2,
  THREE: 3,
  FOUR: 4,
  FIVE: 5,
};

export type ReviewSentiment = 'positive' | 'complaint' | 'unclear';

export function starCount(starRating: string | null | undefined) {
  return starRating ? (STAR_MAP[starRating] ?? 0) : 0;
}

export function needsHumanByStars(starRating: string | null | undefined) {
  const stars = starCount(starRating);
  return stars > 0 && stars <= 3;
}

export function isNewReview(
  createTime: string | Date | null | undefined,
  enabledAt: Date | null | undefined,
) {
  if (!createTime || !enabledAt) return false;
  const created = createTime instanceof Date ? createTime : new Date(createTime);
  if (Number.isNaN(created.getTime())) return false;
  return created.getTime() > enabledAt.getTime();
}

export function parseSentiment(raw: string): ReviewSentiment {
  try {
    const parsed = JSON.parse(raw) as { sentiment?: string };
    if (parsed.sentiment === 'positive' || parsed.sentiment === 'complaint') {
      return parsed.sentiment;
    }
  } catch {
    const match = raw.match(/"sentiment"\s*:\s*"(positive|complaint)"/);
    if (match?.[1] === 'positive' || match?.[1] === 'complaint') {
      return match[1];
    }
  }
  return 'unclear';
}
