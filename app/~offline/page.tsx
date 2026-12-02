export const metadata = { title: 'Offline' };

export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-xl font-semibold">Connection needed</h1>
      <p>The app is open, but this screen needs a connection. Verify the claim manually and try again when you are back online.</p>
      <p className="text-sm text-neutral-500">Counter Check never answers from saved data.</p>
    </main>
  );
}
