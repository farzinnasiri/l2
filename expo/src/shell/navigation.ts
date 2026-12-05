import { router, type Href } from 'expo-router';
import { BookOpen, CalendarCheck, Dumbbell, Home, Library } from 'lucide-react-native';
import { FEATURES } from '@backend/platform/features';

/**
 * The app has two levels of navigation:
 *
 * - Tabs (`app/(app)/(tabs)`): Home, Practice, Library and Plan, plus Read with
 *   daily delivery. They are peers. Switching tabs never pushes a screen and
 *   keeps each tab's state. Each tab has one job: Home is where you talk with
 *   L2, Practice is everything you can choose to do, Library is what you have
 *   saved, and Plan is what L2 has planned and how it is going.
 *
 *   The Practice tab lives at `/explore` because `/practice` is the review
 *   session, an address the backend and older clients link to.
 * - The root stack (`app/(app)`): everything opened from a tab — a conversation,
 *   a Term, a Reading, Practice, Settings — is pushed above the tabs and closes
 *   with the platform's back gesture.
 *
 * Code that leaves a pushed screen for a tab must use `goToTab`, which returns
 * to the existing tabs instead of stacking another copy of them.
 */
export const tabs = [
  ...(FEATURES.DAILY_DELIVERY_ENABLED ? [{
    name: 'feed', href: '/feed', label: 'Read', Icon: BookOpen,
    sf: { default: 'book', selected: 'book.fill' }, md: 'menu_book',
  }] as const : []),
  {
    name: 'home', href: '/home', label: 'Home', Icon: Home,
    sf: { default: 'house', selected: 'house.fill' }, md: 'home',
  },
  {
    name: 'explore', href: '/explore', label: 'Practice', Icon: Dumbbell,
    sf: { default: 'dumbbell', selected: 'dumbbell.fill' }, md: 'exercise',
  },
  {
    name: 'library', href: '/library', label: 'Library', Icon: Library,
    sf: { default: 'books.vertical', selected: 'books.vertical.fill' }, md: 'library_books',
  },
  {
    name: 'plan', href: '/plan', label: 'Plan', Icon: CalendarCheck,
    sf: { default: 'checklist', selected: 'checklist' }, md: 'event_available',
  },
] as const;

export type { TabName } from './route-policy';
export { isImmersivePath, tabForPath } from './route-policy';

/**
 * Go to a tab, dismissing any screens pushed above the tabs. From a tab
 * screen nothing is pushed, and `dismissTo` would send its stack-only
 * `POP_TO` to the tab navigator, which ignores it — so switch tabs directly.
 */
export function goToTab(href: Href) {
  if (router.canDismiss()) router.dismissTo(href);
  else router.navigate(href);
}

/** Close the current pushed screen, or go to a tab when nothing is underneath. */
export function goBack(fallback: Href = '/home') {
  if (router.canGoBack()) router.back();
  else goToTab(fallback);
}

/** Where Readings live: the Read tab, or Library's Readings section without daily delivery. */
export const readingsHref: Href = FEATURES.DAILY_DELIVERY_ENABLED ? '/feed' : { pathname: '/library', params: { tab: 'readings' } };
