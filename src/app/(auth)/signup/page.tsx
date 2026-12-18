import { Metadata } from "next";
import AuthCard from "@/components/auth/AuthCard";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("PageTitles");
  return { title: t("signUp") };
}

export default function Signup() {
  return <AuthCard mode="signup" />;
}
