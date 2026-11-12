import { SignUp } from "@clerk/nextjs";
import { AuthShell, L2_AUTH_APPEARANCE } from "@/domains/identity/ui/auth-shell";

export default function SignUpPage() {
  return (
    <AuthShell title="Start with L2" subtitle="A few minutes of setup, then your first conversation.">
      <SignUp appearance={L2_AUTH_APPEARANCE} />
    </AuthShell>
  );
}
