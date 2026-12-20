import Link from "next/link";
import { requireAdminPage } from "@/lib/auth";
import { logoutAction } from "@/app/login/actions";

export const metadata = { title: "Admin · Dreh am Rad" };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdminPage();
  return (
    <div className="min-h-screen bg-default-50">
      <header className="bg-indigo-800 text-white">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-4 p-4">
          <Link href="/admin" className="text-xl font-bold">
            🎄 Dreh am Rad · Admin
          </Link>
          <nav className="flex items-center gap-4">
            <Link href="/" className="hover:underline">
              Zum Spiel
            </Link>
            <form action={logoutAction}>
              <button type="submit" className="hover:underline cursor-pointer">
                Abmelden
              </button>
            </form>
          </nav>
        </div>
      </header>
      <main className="max-w-5xl mx-auto p-4 flex flex-col gap-6">{children}</main>
    </div>
  );
}
