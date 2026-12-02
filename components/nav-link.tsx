'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

/** Header tab that shows which screen you are on. usePathname() already excludes the base path. */
export function NavLink({ href, children }: { href: string; children: ReactNode }) {
  const pathname = usePathname();
  const active = pathname === href || pathname.startsWith(`${href}/`);
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={
        active
          ? 'rounded-lg bg-foreground px-3 py-1.5 font-medium text-background shadow-sm'
          : 'rounded-lg px-3 py-1.5 text-muted-foreground transition-colors duration-150 hover:bg-secondary hover:text-foreground'
      }
    >
      {children}
    </Link>
  );
}
