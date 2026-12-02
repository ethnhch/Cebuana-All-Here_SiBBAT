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
      <header className="sticky top-0 z-40 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-black/5 bg-white/85 px-4 py-3 backdrop-blur-md sm:px-6">
        <Link href="/" className="font-semibold tracking-tight text-foreground transition-opacity hover:opacity-80">
          Cebuana All-Here
        </Link>
        <nav className="flex flex-1 flex-wrap items-center gap-1 text-sm">
          {NAV.filter((item) => item.roles.includes(staff.role)).map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-lg px-2.5 py-1.5 text-muted-foreground transition-colors duration-150 hover:bg-secondary hover:text-foreground"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2.5">
          <span className="hidden text-xs text-muted-foreground sm:inline">{staff.email} · {staff.role}</span>
          <form action={signOut}>
            <Button type="submit" variant="outline" size="sm" className="transition-colors">Sign out</Button>
          </form>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">{children}</main>
    </>
  );
}
