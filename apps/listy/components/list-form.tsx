"use client";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useTranslations, useLocale } from "next-intl";
import { toast } from "sonner";

import { Input } from "@switch-to-eu/ui/components/input";
import { Textarea } from "@switch-to-eu/ui/components/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@switch-to-eu/ui/components/select";
import { LoadingButton } from "@switch-to-eu/ui/components/loading-button";
import { Field, FieldLabel, FieldContent, FieldError } from "@switch-to-eu/ui/components/field";

import { orpc } from "@/lib/rpc-client";
import { useHydrated } from "@switch-to-eu/blocks/hooks/use-hydrated";
import { generateEncryptionKey, encryptData } from "@switch-to-eu/db/crypto";
import { generateAdminUrl } from "@switch-to-eu/db/admin-url";
import { ListTypePicker } from "@components/list-type-picker";
import {
  LIST_PRESETS,
  createListSchema,
  type CreateListFormData,
  type ListPreset,
} from "@/lib/schemas";
import { createSingleFlight } from "@/lib/single-flight";
import type { DecryptedListData } from "@/lib/types";

const EXPIRATION_DAYS = [1, 3, 7, 14, 30, 90] as const;

export function ListForm({ preset }: { preset: ListPreset }) {
  const t = useTranslations("CreatePage");
  const v = useTranslations("validation");
  const locale = useLocale();
  const router = useRouter();

  const { control, handleSubmit } = useForm<CreateListFormData>({
    resolver: zodResolver(
      createListSchema({
        required: v("required"),
        maxLength: v("maxLength"),
        min: v("min"),
        max: v("max"),
      }),
    ),
    defaultValues: {
      preset,
      title: "",
      description: "",
      expirationDays: 30,
    },
    mode: "onTouched",
  });

  const [submitOnce] = useState(createSingleFlight);
  // Until React runs, a submit would send this text to the server unencrypted
  const isHydrated = useHydrated();
  const createMutation = useMutation(orpc.list.create.mutationOptions());

  const onSubmit = async (data: CreateListFormData) => {
    try {
      const encryptionKey = await generateEncryptionKey();

      const listData: DecryptedListData = {
        title: data.title.trim(),
        description: data.description?.trim() || undefined,
      };
      const encryptedData = await encryptData(listData, encryptionKey);

      const result = await createMutation.mutateAsync({
        encryptedData,
        preset: data.preset,
        expirationDays: data.expirationDays,
      });

      const adminUrl = generateAdminUrl(
        `/${locale}/list`,
        result.list.id,
        result.adminToken,
        encryptionKey,
      );

      router.push(adminUrl);
    } catch {
      toast.error(t("error"));
    }
  };

  return (
    <form
      onSubmit={handleSubmit((data) => submitOnce(() => onSubmit(data)))}
      noValidate
      className="space-y-7"
    >
      <Controller
        name="preset"
        control={control}
        render={({ field }) => (
          <ListTypePicker
            name={field.name}
            label={t("presetLabel")}
            options={LIST_PRESETS.map((type) => ({
              type,
              title: t(`presets.${type}.title`),
              description: t(`presets.${type}.description`),
            }))}
            value={field.value}
            onChange={field.onChange}
          />
        )}
      />

      {/* Title */}
      <Controller
        name="title"
        control={control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name} className="text-base font-semibold">
              {t("titleLabel")}
            </FieldLabel>
            <FieldContent>
              <Input
                {...field}
                id={field.name}
                name={undefined}
                readOnly={!isHydrated}
                aria-invalid={fieldState.invalid}
                placeholder={t("titlePlaceholder")}
                maxLength={200}
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </FieldContent>
          </Field>
        )}
      />

      {/* Description */}
      <Controller
        name="description"
        control={control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name} className="text-base font-semibold">
              {t("descriptionLabel")}
              <span className="ml-1 text-sm font-normal text-muted-foreground">
                ({t("optional")})
              </span>
            </FieldLabel>
            <FieldContent>
              <Textarea
                {...field}
                id={field.name}
                name={undefined}
                readOnly={!isHydrated}
                aria-invalid={fieldState.invalid}
                placeholder={t("descriptionPlaceholder")}
                maxLength={500}
                rows={2}
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </FieldContent>
          </Field>
        )}
      />

      {/* Expiration */}
      <Controller
        name="expirationDays"
        control={control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name} className="text-base font-semibold">
              {t("expirationLabel")}
            </FieldLabel>
            <FieldContent>
              <Select
                name={field.name}
                value={String(field.value)}
                onValueChange={(v) => field.onChange(Number(v))}
              >
                <SelectTrigger id={field.name} aria-invalid={fieldState.invalid} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {EXPIRATION_DAYS.map((days) => (
                    <SelectItem key={days} value={String(days)} className="max-md:min-h-11">
                      {t(`expiration.${days}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </FieldContent>
          </Field>
        )}
      />

      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">{t("linkNotice")}</p>
        <LoadingButton
          type="submit"
          disabled={!isHydrated}
          // Stays off after success, until the list page opens
          loading={createMutation.isPending || createMutation.isSuccess}
          loadingText={t("creating")}
          className="w-full"
          size="lg"
        >
          {t("submit")}
        </LoadingButton>
      </div>
    </form>
  );
}
