"use client";
import { Screen } from "./screen";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <Screen path="/error" reset={reset} />;
}
