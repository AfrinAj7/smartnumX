import { DbLoader } from "@/components/ui/DbLoader";

export default function AdminLoading() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center">
      <DbLoader label="Loading workspace..." />
    </div>
  );
}
