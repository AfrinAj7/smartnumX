import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { PhoneQrScanLandingView } from "@/web-client/views/PhoneQrScanLandingView";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Scan Attendance | SmartNum",
};

export default async function AttendanceScanPage({
  searchParams,
}: {
  searchParams: Promise<{ t?: string }>;
}) {
  const { t } = await searchParams;
  const token = (t ?? "").trim();

  const session = await auth();
  if (!session?.user) {
    const callback = token ? `/attendance/scan?t=${encodeURIComponent(token)}` : "/dashboard/attendance";
    redirect(`/sign-in?callbackUrl=${encodeURIComponent(callback)}`);
  }

  return <PhoneQrScanLandingView token={token} />;
}
