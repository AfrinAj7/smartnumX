import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { hasRole } from "@/lib/rbac";
import { BulkTuitionMappingView } from "@/admin/views/BulkTuitionMappingView";

export const metadata: Metadata = {
  title: "Bulk Tuition Mapping | SmartNum Admin",
  description: "Map offline centre students to tuition batches and delivery modes.",
};

export default async function BulkTuitionMappingPage() {
  const session = await auth();
  if (!session?.user || !hasRole(session.user, ["SUPER_ADMIN"])) {
    redirect("/admin");
  }

  return <BulkTuitionMappingView />;
}
