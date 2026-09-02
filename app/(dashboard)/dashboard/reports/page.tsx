import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function ReportsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-4">PDF Reports</h1>
      <p className="text-muted-foreground">
        Download PDF reports from your saved project results pages.
      </p>
    </div>
  );
}
