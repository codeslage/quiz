import type { Wish } from '../../domain/heroes/requests.ts';

export const wishNames: Record<Wish, string> = {
  community: 'Community',
  mentoring: 'Mentoring',
  'offer-guidance': 'Begleitung anbieten',
  'seek-guidance': 'Begleitung suchen',
};
