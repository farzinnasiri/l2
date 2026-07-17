const DOCKLESS_ROUTES = [
  "/login",
  "/onboarding",
  "/commitment",
  "/sign-in",
  "/sign-up",
  "/verify-email",
];

export function shouldShowFloatingDock({
  pathname,
  authLoading,
  signedIn,
}: {
  pathname: string;
  authLoading: boolean;
  signedIn: boolean;
}) {
  if (authLoading || !signedIn) return false;
  return !DOCKLESS_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`));
}
