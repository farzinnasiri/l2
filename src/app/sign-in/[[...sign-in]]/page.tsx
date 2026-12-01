import { SignIn } from "@clerk/nextjs";
import Link from "next/link";
import { L2Mark } from "@/components/l2-mark";
import { AuthShell, L2_AUTH_APPEARANCE } from "@/domains/identity/ui/auth-shell";

export default function SignInPage() {
  return (
    <AuthShell mode="signIn" homeLink={<Link href="/" aria-label="L2 home"><L2Mark className="size-14" priority /></Link>}>
      <SignIn appearance={L2_AUTH_APPEARANCE} />
    </AuthShell>
  );
}
