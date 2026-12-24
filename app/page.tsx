import { redirect } from "next/navigation";
import { requireAdminPage } from "@/lib/auth";
import { getActiveSessionId } from "@/lib/data";

// The start page plays the session marked active in the admin.
export default async function Home() {
  await requireAdminPage();
  const id = await getActiveSessionId();
  redirect(id ? `/play/${id}` : "/admin");
}
