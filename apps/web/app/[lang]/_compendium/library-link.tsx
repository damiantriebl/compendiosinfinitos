"use client";

import { buttonVariants } from "@repo/ui/components/button";
import Link from "next/link";
import { useSignedIn } from "../../../lib/auth/client";

/**
 * Link a la biblioteca del header. Solo con sesión: sin cuenta no hay nada guardado. Como `AccountLink`, lee la
 * sesión en el navegador para que el layout siga siendo estático.
 */
export function LibraryLink({ href, label }: { href: string; label: string }) {
  const signedIn = useSignedIn();
  if (!signedIn) return null;
  return (
    <Link href={href} className={buttonVariants({ variant: "nav", size: "inline" })}>
      {label}
    </Link>
  );
}
