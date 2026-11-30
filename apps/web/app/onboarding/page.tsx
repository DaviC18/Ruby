import type { Metadata } from "next";
import { BusinessForm } from "@/components/onboarding/business-form";

export const metadata: Metadata = { title: "Primeiros passos · Ruby" };

// Step 1 of onboarding: the business itself. Hours and services come next,
// on their settings pages.
export default function OnboardingPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-16 sm:px-6">
      <h1 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
        Vamos configurar seu negócio
      </h1>
      <p className="mt-2 text-muted-foreground">
        Comece pelo nome e pelo fuso horário. Depois você cadastra horários e
        serviços.
      </p>
      <BusinessForm />
    </main>
  );
}
