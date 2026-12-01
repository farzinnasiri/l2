import { useAuth } from '@clerk/expo';
import { Redirect } from 'expo-router';
import LandingPage from '@l2/components/landing-page/landing-page';
import '@l2/platform/browser/paper-colors.css';

export default function LandingRoute() {
  const { isSignedIn } = useAuth();
  return isSignedIn ? <Redirect href="/home" /> : <LandingPage />;
}
