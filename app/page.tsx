import { redirect } from 'next/navigation';
import { getStaff, HOME } from '@/lib/auth';

export default async function Home() {
  const staff = await getStaff();
  redirect(staff ? HOME[staff.role] : '/login');
}
