import { useAuth } from '@clerk/expo';
import { Redirect } from 'expo-router';
import LandingPage from '@/components/landing-page/landing-page';
import '@/theme/paper-colors.css';

export default function LandingRoute() {
  const { isSignedIn } = useAuth();
  return isSignedIn ? <Redirect href="/home" /> : <LandingPage />;
}
