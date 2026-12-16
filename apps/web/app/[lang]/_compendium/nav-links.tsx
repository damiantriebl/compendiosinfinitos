"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSignedIn } from "../../../lib/auth/client";

export type NavItem = { href: string; label: string; signedInOnly?: boolean };

/**
 * Links del menú de tomos. El activo (la ruta actual empieza con el suyo) va en oxblood con la cinta colgando.
 * Es cliente solo para leer la ruta y la sesión: así el layout sigue siendo estático.
 */
export function NavLinks({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  const signedIn = useSignedIn();
  return (
    <>
      {items
        .filter((item) => !item.signedInOnly || signedIn)
        .map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className="ci-nav__link">
              {item.label}
            </Link>
          );
        })}
    </>
  );
}
