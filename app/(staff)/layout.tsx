import Link from 'next/link';
import { signOut } from '@/app/(auth)/login/actions';
import { Button } from '@/components/ui/button';
import { requireRole, type Role } from '@/lib/auth';

const NAV: { href: string; label: string; roles: Role[] }[] = [
  { href: '/counter', label: 'Counter Check', roles: ['teller', 'admin'] },
  { href: '/queue', label: 'Queue', roles: ['investigator', 'admin'] },
  { href: '/network', label: 'Network', roles: ['investigator', 'hq', 'admin'] },
  { href: '/dashboard', label: 'Dashboard', roles: ['hq', 'admin'] },
  { href: '/results', label: 'Results', roles: ['admin'] },
];

export default async function StaffLayout({ children }: LayoutProps<'/'>) {
  const staff = await requireRole('teller', 'investigator', 'hq', 'admin');

  return (
    <>
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-4 py-3">
        <span className="font-semibold">Cebuana All-Here</span>
        <nav className="flex flex-1 flex-wrap gap-3 text-sm">
          {NAV.filter((item) => item.roles.includes(staff.role)).map((item) => (
            <Link key={item.href} href={item.href} className="text-muted-foreground hover:text-foreground">
              {item.label}
            </Link>
          ))}
        </nav>
        <span className="text-xs text-muted-foreground">{staff.email} · {staff.role}</span>
        <form action={signOut}>
          <Button type="submit" variant="outline" size="sm">Sign out</Button>
        </form>
      </header>
      <main className="flex-1 p-4">{children}</main>
    </>
  );
}
