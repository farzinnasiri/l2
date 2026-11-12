import { SignIn } from "@clerk/nextjs";
import { AuthShell, L2_AUTH_APPEARANCE } from "@/domains/identity/ui/auth-shell";

export default function SignInPage() {
  return (
    <AuthShell title="Welcome back" subtitle="Pick up where you left off.">
      <SignIn appearance={L2_AUTH_APPEARANCE} />
    </AuthShell>
  );
}
