import LoginForm from "./login-form";

export const metadata = { title: "Anmelden · Dreh am Rad" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  return (
    <div className="min-h-screen flex items-center justify-center bg-linear-to-b from-indigo-800 to-sky-700 p-4">
      <LoginForm next={typeof next === "string" ? next : ""} />
    </div>
  );
}
