"use client";

import { buttonVariants } from "@repo/ui/components/button";
import Link from "next/link";
import { useSignedIn } from "../../../lib/auth/client";

/**
 * Botón de cuenta del header: "Ingresar" sin sesión, "Mi cuenta" con sesión. Lee la sesión en el navegador para no
 * volver dinámicas todas las páginas (leer cookies en el layout las sacaría del prerender).
 */
export function AccountLink({ href, signInLabel, accountLabel }: { href: string; signInLabel: string; accountLabel: string }) {
  const signedIn = useSignedIn();
  return (
    <Link href={href} className={buttonVariants({ variant: "outline" })}>
      {signedIn ? accountLabel : signInLabel}
    </Link>
  );
}
