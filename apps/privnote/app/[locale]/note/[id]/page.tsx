"use client";

import { useParams } from "next/navigation";
import { useFragment } from "@switch-to-eu/blocks/hooks/use-fragment";
import { NoteView, LoadingNote, IncompleteLink } from "@components/note-view";
import { normalizeKey } from "@/lib/crypto";

export default function ViewNotePage() {
  const { id } = useParams<{ id: string }>();
  const fragment = useFragment();
  const encryptionKey = normalizeKey(fragment.params.key);

  if (!fragment.ready) return <LoadingNote />;
  if (!encryptionKey) return <IncompleteLink />;

  // A corrected link in the same tab starts again with the new key.
  return <NoteView key={encryptionKey} noteId={id} encryptionKey={encryptionKey} />;
}
