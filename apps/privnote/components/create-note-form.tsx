"use client";

import { useEffect, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { generateEncryptionKey, encryptData } from "@switch-to-eu/db/crypto";
import { mainSiteUrl } from "@switch-to-eu/blocks/data/main-site";
import { buildKeyLink } from "@switch-to-eu/blocks/lib/fragment";
import { getPathname, Link } from "@switch-to-eu/i18n/navigation";

import { api } from "@/lib/trpc-client";
import { deriveKeyCheck, hashPassword } from "@/lib/crypto";
import { useHydrated } from "@switch-to-eu/blocks/hooks/use-hydrated";
import {
  createNoteSchema,
  EXPIRY_OPTIONS,
  MAX_NOTE_LENGTH,
  type CreateNoteFormData,
} from "@/lib/schemas";
import { cn } from "@switch-to-eu/ui/lib/utils";
import { Button } from "@switch-to-eu/ui/components/button";
import { Textarea } from "@switch-to-eu/ui/components/textarea";
import { Input } from "@switch-to-eu/ui/components/input";
import { Checkbox } from "@switch-to-eu/ui/components/checkbox";
import {
  Field,
  FieldLabel,
  FieldContent,
  FieldError,
  FieldDescription,
} from "@switch-to-eu/ui/components/field";

const COUNTER_FROM = 40_000;

const EMPTY_FORM: CreateNoteFormData = {
  content: "",
  expiry: "24h",
  burnAfterReading: true,
  password: "",
  termsAccepted: false,
};

// A change of language mounts the form again. This keeps the text. It is a
// secret, so it stays in memory and never goes to browser storage. The server
// renders this file too, but only the browser sets this value.
let draft: CreateNoteFormData | null = null;

export function CreateNoteForm() {
  const t = useTranslations("CreatePage");
  const format = useFormatter();
  const locale = useLocale();
  const v = useTranslations("validation");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<"too_many" | "failed" | null>(null);
  const isHydrated = useHydrated();
  const busy = useRef(false);

  const { control, handleSubmit, watch, getValues, reset } =
    useForm<CreateNoteFormData>({
      resolver: zodResolver(
        createNoteSchema({
          required: v("required"),
          maxLength: v("maxLength"),
          termsRequired: v("termsRequired"),
        }),
      ),
      defaultValues: draft ?? EMPTY_FORM,
    });

  // Save on each change: the new form mounts before this one unmounts.
  useEffect(() => {
    const subscription = watch(() => {
      draft = getValues();
    });
    return () => subscription.unsubscribe();
  }, [watch, getValues]);

  const contentLength = watch("content").length;

  const createNote = api.note.create.useMutation({ networkMode: "always" });

  const onSubmit = async (data: CreateNoteFormData) => {
    if (busy.current) return;
    busy.current = true;
    setIsSubmitting(true);
    setError(null);

    try {
      const key = await generateEncryptionKey();
      const result = await createNote.mutateAsync({
        encryptedContent: await encryptData(data.content, key),
        expiry: data.expiry,
        burnAfterReading: data.burnAfterReading,
        keyCheck: await deriveKeyCheck(key),
        ...(data.password && {
          passwordHash: await hashPassword(data.password, key),
          passwordVersion: 2 as const,
        }),
      });

      // The Back button can restore this page from memory. Do not show the
      // note again then.
      window.addEventListener(
        "pageshow",
        () => {
          reset(EMPTY_FORM);
          busy.current = false;
          setIsSubmitting(false);
        },
        { once: true },
      );

      const sharePath = getPathname({
        href: `/note/${result.noteId}/share`,
        locale,
      });
      const details = new URLSearchParams({
        expires: result.expiresAt,
        burn: String(result.burnAfterReading),
        ...(data.password && { pw: "1" }),
      });
      const shareUrl = buildKeyLink(`${window.location.origin}${sharePath}`, {
        key,
      });
      // A full page load, so that the note does not stay in memory.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.href = `${shareUrl}&${details}`;
    } catch (cause) {
      const code = (cause as { data?: { code?: string } | null }).data?.code;
      setError(code === "TOO_MANY_REQUESTS" ? "too_many" : "failed");
      busy.current = false;
      setIsSubmitting(false);
    }
  };

  const consentLink =
    "text-tool-primary underline underline-offset-2 hover:no-underline";

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-7">
      <Controller
        name="content"
        control={control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>{t("contentLabel")}</FieldLabel>
            <FieldContent>
              <Textarea
                {...field}
                // No name: the browser must never put the note in a request itself.
                name={undefined}
                // Text typed before React runs would be lost.
                readOnly={!isHydrated}
                id={field.name}
                aria-invalid={fieldState.invalid}
                aria-describedby={
                  fieldState.invalid ? "content-error" : undefined
                }
                placeholder={t("contentPlaceholder")}
                className="max-h-[50vh] min-h-48 overflow-y-auto font-mono"
              />
              {fieldState.invalid && (
                <FieldError id="content-error" errors={[fieldState.error]} />
              )}
              {contentLength >= COUNTER_FROM && (
                <p
                  className={cn(
                    "text-right text-sm tabular-nums",
                    contentLength > MAX_NOTE_LENGTH
                      ? "text-destructive"
                      : "text-muted-foreground",
                  )}
                >
                  {t("characterCount", {
                    count: format.number(contentLength),
                    max: format.number(MAX_NOTE_LENGTH),
                  })}
                </p>
              )}
            </FieldContent>
          </Field>
        )}
      />

      <Controller
        name="expiry"
        control={control}
        render={({ field }) => (
          <fieldset>
            <legend className="mb-3 text-sm font-medium">
              {t("expiryLabel")}
            </legend>
            <div className="flex flex-wrap gap-2">
              {EXPIRY_OPTIONS.map((option) => (
                <label
                  key={option}
                  className="flex h-(--control-height) cursor-pointer items-center rounded-full border border-input bg-card px-4 text-sm font-medium transition-colors hover:bg-black/5 has-checked:border-tool-primary has-checked:bg-tool-primary has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
                >
                  <input
                    type="radio"
                    name={field.name}
                    value={option}
                    checked={field.value === option}
                    disabled={!isHydrated}
                    onChange={() => field.onChange(option)}
                    className="sr-only"
                  />
                  {t(`expiryOptions.${option}`)}
                </label>
              ))}
            </div>
          </fieldset>
        )}
      />

      <Controller
        name="burnAfterReading"
        control={control}
        render={({ field }) => (
          <Field orientation="horizontal">
            <Checkbox
              id={field.name}
              checked={field.value}
              onCheckedChange={field.onChange}
              aria-describedby="burn-description"
            />
            <FieldContent>
              <FieldLabel htmlFor={field.name}>
                {t("burnAfterReading")}
              </FieldLabel>
              <FieldDescription id="burn-description">
                {field.value ? t("burnOn") : t("burnOff")}
              </FieldDescription>
            </FieldContent>
          </Field>
        )}
      />

      <Controller
        name="password"
        control={control}
        render={({ field }) => (
          <Field>
            <FieldLabel htmlFor={field.name}>{t("passwordLabel")}</FieldLabel>
            <FieldContent>
              <Input
                {...field}
                name={undefined}
                readOnly={!isHydrated}
                id={field.name}
                type="password"
                autoComplete="new-password"
                aria-describedby="password-description"
              />
              <FieldDescription id="password-description">
                {t("passwordDescription")}
              </FieldDescription>
            </FieldContent>
          </Field>
        )}
      />

      <Controller
        name="termsAccepted"
        control={control}
        render={({ field, fieldState }) => (
          <div className="flex items-start gap-3">
            <Checkbox
              id={field.name}
              ref={field.ref}
              checked={field.value}
              onCheckedChange={field.onChange}
              aria-invalid={fieldState.invalid}
              aria-describedby={fieldState.invalid ? "terms-error" : undefined}
              className="mt-0.5"
            />
            <div className="flex flex-col gap-1">
              <label
                htmlFor={field.name}
                className="cursor-pointer text-sm text-muted-foreground"
              >
                {t.rich("termsLabel", {
                  // New tabs, so that the note in this form stays.
                  privacy: (chunks) => (
                    <Link
                      href="/privacy"
                      target="_blank"
                      className={consentLink}
                    >
                      {chunks}
                    </Link>
                  ),
                  terms: (chunks) => (
                    <a
                      href={mainSiteUrl(locale, "/terms")}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={consentLink}
                    >
                      {chunks}
                    </a>
                  ),
                })}
              </label>
              {fieldState.error && (
                <FieldError id="terms-error" errors={[fieldState.error]} />
              )}
            </div>
          </div>
        )}
      />

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error === "too_many" ? t("tooMany") : t("createError")}
        </p>
      )}

      <Button
        type="submit"
        size="lg"
        className="w-full aria-disabled:opacity-60"
        aria-disabled={isSubmitting}
        disabled={!isHydrated}
      >
        {isSubmitting ? t("creatingButton") : t("createButton")}
      </Button>
    </form>
  );
}
