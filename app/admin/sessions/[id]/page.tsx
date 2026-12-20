import { notFound } from "next/navigation";
import { getActiveSessionId, loadSession } from "@/lib/data";
import SessionEditor from "@/app/admin/components/session-editor";

export default async function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [session, activeId] = await Promise.all([loadSession(id), getActiveSessionId()]);
  if (!session) notFound();

  const questionCounts: Record<string, number> = {};
  for (const q of session.questions) {
    questionCounts[q.categoryId] = (questionCounts[q.categoryId] ?? 0) + 1;
  }

  return (
    <SessionEditor
      session={{ ...session, questions: [] }}
      questionCounts={questionCounts}
      isActive={activeId === session.id}
    />
  );
}
