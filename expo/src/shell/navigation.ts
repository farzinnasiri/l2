import { router, type Href } from 'expo-router';
import { CalendarCheck, Dumbbell, Home, Library } from 'lucide-react-native';

export const tabs = [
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

export function goToTab(href: Href) {
  if (router.canDismiss()) router.dismissTo(href);
  else router.navigate(href);
}

export function goBack(fallback: Href = '/home') {
  if (router.canGoBack()) router.back();
  else goToTab(fallback);
}

export const readingsHref: Href = { pathname: '/library', params: { tab: 'readings' } };
