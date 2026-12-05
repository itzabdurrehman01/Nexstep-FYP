/**
 * Records that the signed-in student opened, saved or compared a catalogue item, so the admin's
 * "most viewed" lists reflect real use. Same endpoint as the website (utils/usageTracker.js).
 * The server looks the item up by id and ignores anything it does not find in the catalogue.
 */
import { apiClient } from '../api/client';

export type UsageKind = 'career_search' | 'university_view' | 'scholarship_view' | 'course_view';

const recent = new Map<string, number>();

export function trackUsage(kind: UsageKind, entityId: string | number | null | undefined) {
  const id = entityId == null ? '' : String(entityId);
  if (!id) return;
  const key = `${kind}:${id}`;
  const now = Date.now();
  if ((recent.get(key) ?? 0) > now - 60_000) return;
  recent.set(key, now);
  apiClient.post('/api/usage/track', { kind, entityId: id }).catch(() => {});
}
