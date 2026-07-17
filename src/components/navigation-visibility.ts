const DOCKLESS_ROUTES = [
  "/login",
  "/onboarding",
  "/sign-in",
  "/sign-up",
  "/verify-email",
  "/landing1",
  "/landing2",
  "/landing3",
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
