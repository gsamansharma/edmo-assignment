import { Suspense } from "react";
import { Workspace } from "@/components/Workspace";
import { getSessionUser } from "@/lib/auth/rbac";

async function WorkspaceLoader() {
  const user = await getSessionUser();
  return <Workspace initialUser={user} />;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
          Loading Connected University Workspace...
        </div>
      }
    >
      <WorkspaceLoader />
    </Suspense>
  );
}
