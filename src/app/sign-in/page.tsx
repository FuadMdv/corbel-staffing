import { Waypoints } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignInForm } from "@/components/sign-in/SignInForm";
import { isDemo } from "@/server/session";

export const metadata: Metadata = { title: "Sign in | Corbel Staffing" };
export const dynamic = "force-dynamic";

/** Only a company with its own tables has accounts. The demo opens without them. */
export default function SignInPage() {
  if (isDemo()) redirect("/");
  return <SignInForm company="Corbel Staffing" mark={<Waypoints />} home="/" />;
}
