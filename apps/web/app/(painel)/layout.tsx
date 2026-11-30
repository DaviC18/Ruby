import { Suspense } from "react";
import { Sidebar } from "@/components/painel/sidebar";
import { requireCurrentTenant } from "@/lib/current-tenant";

export default function PainelLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<PainelSkeleton />}>
      <Painel>{children}</Painel>
    </Suspense>
  );
}

// Nothing of the painel renders before the API confirms the session and the
// business: requireCurrentTenant() redirects to /entrar or /onboarding.
async function Painel({ children }: { children: React.ReactNode }) {
  const tenant = await requireCurrentTenant();
  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <Sidebar businessName={tenant.name} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

function PainelSkeleton() {
  return (
    <div aria-busy="true" className="flex min-h-dvh flex-col lg:flex-row">
      <div className="h-14 bg-sidebar lg:h-dvh lg:w-60" />
      <div className="min-w-0 flex-1" />
    </div>
  );
}
