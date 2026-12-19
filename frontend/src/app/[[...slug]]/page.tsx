import { Screen } from "../screen";
import titles from "../titles.json";
import { notFound, redirect } from "next/navigation";
export function generateStaticParams() {
  return Object.keys(titles).map((p) => ({
    slug: p.split("/").filter(Boolean),
  }));
}
export default async function Page({
  params,
}: {
  params: Promise<{ slug?: string[] }>;
}) {
  const path = "/" + ((await params).slug || []).join("/");
  const legacy: Record<string, string> = {
    "/signup": "/sign-up",
    "/signin": "/sign-in",
    "/profile": "/settings",
    "/approvals": "/officer/approvals",
    "/alert-composer": "/officer/compose",
  };
  if (Object.hasOwn(legacy, path)) redirect(legacy[path]);
  if (!Object.hasOwn(titles, path)) notFound();
  return <Screen path={path as keyof typeof titles} />;
}
