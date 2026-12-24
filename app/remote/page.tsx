import { redirect } from "next/navigation";
import { requireAdminPage } from "@/lib/auth";
import { getActiveSessionId } from "@/lib/data";

// Short address to type on the phone: controls the active session.
export default async function ActiveRemotePage() {
  await requireAdminPage();
  const id = await getActiveSessionId();
  redirect(id ? `/remote/${id}` : "/admin");
}
