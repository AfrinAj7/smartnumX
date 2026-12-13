import { DbLoader } from "@/components/ui/DbLoader";

export default function StudentDashboardLoading() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center">
      <DbLoader label="Loading dashboard..." />
    </div>
  );
}
