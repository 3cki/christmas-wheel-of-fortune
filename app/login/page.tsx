import { Backdrop } from "@/app/components/backdrop";
import LoginForm from "./login-form";

export const metadata = { title: "Anmelden · Dreh am Rad" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Backdrop />
      <LoginForm next={typeof next === "string" ? next : ""} />
    </div>
  );
}
