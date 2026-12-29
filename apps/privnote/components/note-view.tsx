"use client";

import { useRef, useState, type Dispatch, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { CalendarClock, Eye, Flame } from "lucide-react";
import { Link } from "@switch-to-eu/i18n/navigation";
import { Button } from "@switch-to-eu/ui/components/button";
import { Input } from "@switch-to-eu/ui/components/input";
import { decryptData } from "@switch-to-eu/db/crypto";
import { CopyButton } from "@components/copy-button";
import { NoteCard, NoteScreen, Notice } from "@components/note-screen";
import { api, type RouterOutputs } from "@/lib/trpc-client";
import { deriveKeyCheck, hashPassword, hashPasswordV1 } from "@/lib/crypto";
import { useFormatExpiry } from "@/lib/use-format-expiry";
import { useLeaveWarning } from "@/lib/use-leave-warning";

interface OpenNote {
  id: string;
  content: string;
  destroyed: boolean;
  expiresAt: string | null;
}

type Outcome = "gone" | "wrong_key" | "wrong_key_deleted";
type ReadError = "password" | "too_many" | "no_answer";

// A change of language mounts the page again. This keeps the opened note, which
// can be the only copy. It is in memory only and set in the browser only.
let openNote: OpenNote | null = null;

export function LoadingNote() {
  const t = useTranslations("ViewNote");
  return (
    <NoteScreen title={t("title")}>
      <p role="status" className="text-muted-foreground">
        {t("checking")}
      </p>
    </NoteScreen>
  );
}

function WriteNoteLink() {
  const t = useTranslations("ViewNote");
  return (
    <Button asChild variant="secondary">
      <Link href="/create">{t("writeNote")}</Link>
    </Button>
  );
}

export function IncompleteLink() {
  const t = useTranslations("ViewNote");
  return (
    <NoteScreen
      focusTitle
      title={t("incompleteTitle")}
      description={t("incompleteText")}
    />
  );
}

export function NoteView({
  noteId,
  encryptionKey,
}: {
  noteId: string;
  encryptionKey: string;
}) {
  const t = useTranslations("ViewNote");
  const [note, setNote] = useState(() =>
    openNote?.id === noteId ? openNote : null,
  );
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  const existsQuery = api.note.exists.useQuery(
    { id: noteId },
    {
      retry: false,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      // Without this, a call without a connection waits and shows no error.
      networkMode: "always",
      enabled: !note && !outcome,
    },
  );

  const showNote = (opened: OpenNote) => {
    openNote = opened;
    setNote(opened);
  };

  if (note) return <RevealedNote note={note} />;

  if (outcome === "wrong_key" || outcome === "wrong_key_deleted") {
    return (
      <NoteScreen
        focusTitle
        title={t("wrongKeyTitle")}
        description={
          outcome === "wrong_key" ? t("wrongKeyText") : t("wrongKeyDeletedText")
        }
      />
    );
  }

  // The server refuses an id that is too long: a mistake in the address.
  const isInvalidId = existsQuery.error?.data?.code === "BAD_REQUEST";

  if (outcome === "gone" || existsQuery.data?.exists === false || isInvalidId) {
    return (
      <NoteScreen
        focusTitle
        title={t("goneTitle")}
        description={t("goneText")}
      >
        <WriteNoteLink />
      </NoteScreen>
    );
  }

  if (existsQuery.data) {
    return (
      <LockedNote
        noteId={noteId}
        encryptionKey={encryptionKey}
        info={existsQuery.data}
        onOpen={showNote}
        onFail={setOutcome}
      />
    );
  }

  if (existsQuery.error && !existsQuery.isFetching) {
    return (
      <NoteScreen
        focusTitle
        title={t("noConnectionTitle")}
        description={
          existsQuery.error.data?.code === "TOO_MANY_REQUESTS"
            ? t("tooMany")
            : t("noConnectionText")
        }
      >
        <Button onClick={() => void existsQuery.refetch()}>{t("retry")}</Button>
      </NoteScreen>
    );
  }

  return <LoadingNote />;
}

function LockedNote({
  noteId,
  encryptionKey,
  info,
  onOpen,
  onFail,
}: {
  noteId: string;
  encryptionKey: string;
  info: RouterOutputs["note"]["exists"];
  onOpen: Dispatch<OpenNote>;
  onFail: Dispatch<Outcome>;
}) {
  const t = useTranslations("ViewNote");
  const formatExpiry = useFormatExpiry();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<ReadError | null>(null);
  const [isOpening, setIsOpening] = useState(false);
  const passwordRef = useRef<HTMLInputElement>(null);
  // State changes too late for a double click, and a second read of a note that
  // the first one deleted would hide it.
  const busy = useRef(false);

  const readNote = api.note.read.useMutation({ networkMode: "always" });

  const handleReveal = async (event: FormEvent) => {
    event.preventDefault();
    if (busy.current) return;
    busy.current = true;
    setIsOpening(true);
    setError(null);

    try {
      const passwordHash = !info.hasPassword
        ? undefined
        : info.passwordVersion === 2
          ? await hashPassword(password, encryptionKey)
          : await hashPasswordV1(password);

      const data = await readNote.mutateAsync({
        id: noteId,
        passwordHash,
        keyCheck: await deriveKeyCheck(encryptionKey),
      });

      try {
        onOpen({
          id: noteId,
          content: await decryptData<string>(
            data.encryptedContent,
            encryptionKey,
          ),
          destroyed: data.destroyed,
          expiresAt: data.expiresAt,
        });
      } catch {
        // Only for a note without a key check, made before that existed.
        onFail(data.destroyed ? "wrong_key_deleted" : "wrong_key");
      }
    } catch (cause) {
      const code = (cause as { data?: { code?: string } | null }).data?.code;
      if (code === "NOT_FOUND") onFail("gone");
      else if (code === "FORBIDDEN") onFail("wrong_key");
      else if (code === "UNAUTHORIZED") {
        setError("password");
        passwordRef.current?.select();
      } else if (code === "TOO_MANY_REQUESTS") setError("too_many");
      else setError("no_answer");
    } finally {
      busy.current = false;
      setIsOpening(false);
    }
  };

  return (
    <NoteScreen title={t("title")}>
      <NoteCard>
        <form onSubmit={handleReveal} className="space-y-6">
          {info.burnAfterReading ? (
            <Notice icon={<Flame />}>{t("burnWarning")}</Notice>
          ) : (
            info.expiresAt && (
              <Notice icon={<CalendarClock />}>
                {t("availableUntil", { date: formatExpiry(info.expiresAt) })}
              </Notice>
            )
          )}

          {info.hasPassword && (
            <div className="space-y-2">
              <label
                htmlFor="note-password"
                className="block text-sm font-medium"
              >
                {t("passwordLabel")}
              </label>
              <Input
                ref={passwordRef}
                id="note-password"
                type="password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setError(null);
                }}
                autoComplete="off"
                aria-invalid={error === "password"}
                aria-describedby={
                  error === "password"
                    ? "note-password-error note-password-hint"
                    : "note-password-hint"
                }
              />
              {error === "password" && (
                <p
                  id="note-password-error"
                  role="alert"
                  className="text-sm text-destructive"
                >
                  {t("wrongPassword")}
                </p>
              )}
              <p
                id="note-password-hint"
                className="text-sm text-muted-foreground"
              >
                {t("passwordHint")}
              </p>
            </div>
          )}

          {error && error !== "password" && (
            <p role="alert" className="text-sm text-destructive">
              {error === "too_many"
                ? t("tooMany")
                : info.burnAfterReading
                  ? t("noAnswerBurn")
                  : t("noAnswer")}
            </p>
          )}

          <Button
            type="submit"
            size="lg"
            className="w-full aria-disabled:opacity-60"
            aria-disabled={isOpening}
            disabled={info.hasPassword && !password}
          >
            <Eye />
            {isOpening ? t("opening") : t("revealButton")}
          </Button>

          {info.burnAfterReading && info.expiresAt && (
            <p className="text-sm text-muted-foreground">
              {t("unopenedUntil", { date: formatExpiry(info.expiresAt) })}
            </p>
          )}
        </form>
      </NoteCard>
    </NoteScreen>
  );
}

function RevealedNote({ note }: { note: OpenNote }) {
  const t = useTranslations("ViewNote");
  const formatExpiry = useFormatExpiry();
  const [copied, setCopied] = useState(false);

  useLeaveWarning(note.destroyed && !copied, t("leaveConfirm"));

  return (
    <NoteScreen focusTitle title={t("revealedTitle")}>
      {note.destroyed ? (
        <Notice icon={<Flame />}>{t("deletedNotice")}</Notice>
      ) : (
        note.expiresAt && (
          <Notice icon={<CalendarClock />}>
            {t("availableUntil", { date: formatExpiry(note.expiresAt) })}
          </Notice>
        )
      )}

      <NoteCard>
        <pre className="font-mono text-sm leading-relaxed whitespace-pre-wrap text-foreground wrap-anywhere">
          {note.content}
        </pre>
      </NoteCard>

      <div className="flex flex-wrap items-center gap-3">
        <CopyButton
          text={note.content}
          label={t("copyContent")}
          copiedLabel={t("copiedContent")}
          failedLabel={t("copyFailed")}
          onCopied={() => setCopied(true)}
        />
        <WriteNoteLink />
      </div>
    </NoteScreen>
  );
}
