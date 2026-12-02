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
      <header className="sticky top-0 z-40 flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-primary/10 bg-white/75 px-5 py-3 shadow-xs backdrop-blur-xl">
        <Link href="/" className="flex items-center gap-2.5 group">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-accent shadow-sm ring-1 ring-primary/20 transition-transform duration-200 group-hover:scale-105">
            <svg viewBox="0 0 24 24" fill="none" className="h-4.5 w-4.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2L3 7v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V7l-9-5z" />
              <path d="M9 12l2 2 4-4" />
            </svg>
          </span>
          <div className="flex flex-col leading-tight">
            <span className="text-sm font-bold tracking-tight text-primary">Cebuana All-Here</span>
            <span className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
              Cebuana Lhuillier · AML
            </span>
          </div>
        </Link>

        <nav className="flex flex-1 flex-wrap items-center gap-1 text-sm">
          {NAV.filter((item) => item.roles.includes(staff.role)).map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-lg px-3 py-1.5 font-medium text-muted-foreground transition-colors hover:bg-primary/8 hover:text-primary"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2.5">
          <span className="hidden text-xs text-muted-foreground sm:inline">{staff.email}</span>
          <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary capitalize">
            {staff.role}
          </span>
          <form action={signOut}>
            <Button type="submit" variant="outline" size="sm" className="border-primary/15 bg-white/60 hover:bg-primary/5">
              Sign out
            </Button>
          </form>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 p-4 md:p-6">{children}</main>
    </>
  );
}
