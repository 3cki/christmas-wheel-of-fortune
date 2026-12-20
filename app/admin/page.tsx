import { getActiveSessionId, listSessions } from "@/lib/data";
import SessionList from "./components/session-list";

export default async function AdminHome() {
  const [sessions, activeId] = await Promise.all([listSessions(), getActiveSessionId()]);
  return (
    <SessionList
      activeId={activeId}
      sessions={sessions.map((s) => ({
        id: s.id,
        name: s.name,
        createdAt: s.createdAt.toISOString(),
        categoryCount: s.categoryCount,
        participantCount: s.participantCount,
      }))}
    />
  );
}
