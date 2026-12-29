import { notFound } from "next/navigation";

// Unknown paths get the 404 page of the locale, inside its layout.
export default function UnknownPage() {
  notFound();
}
