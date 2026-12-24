import { notFound } from "next/navigation";
import { loadSession } from "@/lib/data";
import CategoryEditor from "@/app/admin/components/category-editor";

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ id: string; categoryId: string }>;
}) {
  const { id, categoryId } = await params;
  const session = await loadSession(id);
  const category = session?.categories.find((c) => c.id === categoryId);
  if (!session || !category) notFound();

  return (
    <CategoryEditor
      key={category.id}
      sessionId={session.id}
      sessionName={session.name}
      category={category}
      questions={session.questions.filter((q) => q.categoryId === category.id)}
    />
  );
}
