"use client";

import { useEffect, useRef, useState } from "react";
import { useForm, Controller, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { addDays, startOfToday } from "date-fns";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@switch-to-eu/i18n/navigation";
import { Button } from "@switch-to-eu/ui/components/button";
import { Checkbox } from "@switch-to-eu/ui/components/checkbox";
import { Input } from "@switch-to-eu/ui/components/input";
import { Textarea } from "@switch-to-eu/ui/components/textarea";
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from "@switch-to-eu/ui/components/form";
import { LoadingButton } from "@switch-to-eu/ui/components/loading-button";
import { Calendar } from "@switch-to-eu/blocks/components/calendar";
import { useHydrated } from "@switch-to-eu/blocks/hooks/use-hydrated";
import {
  SectionCard,
  SectionHeader,
  SectionContent,
} from "@switch-to-eu/blocks/components/section-card";
import { PillRadioGroup } from "@components/ui/pill-radio-group";
import {
  RemovePill,
  StartTimePicker,
} from "@components/ui/start-time-picker";
import { formatDate, formatLongDate, toDateKey } from "@/lib/dates";
import { MAX_DAYS_AHEAD } from "@/lib/expiry";
import { createSingleFlight } from "@/lib/single-flight";
import { createPollSchema, type PollFormData } from "@/lib/schemas";
import { formatHours } from "@/lib/time-utils";

const DURATIONS = [0.5, 1, 1.5, 2, 3, 4];

interface PollFormProps {
  // eslint-disable-next-line no-unused-vars
  onSubmit: (data: PollFormData) => Promise<void>;
  isLoading: boolean;
  /** Only when you edit a poll: */
  onCancel?: () => void;
  title?: string;
  createdAt?: Date;
  initialData?: Omit<PollFormData, "acceptTerms">;
}

export function PollForm({
  onSubmit,
  onCancel,
  title,
  isLoading,
  createdAt,
  initialData,
}: PollFormProps) {
  const t = useTranslations("PollForm");
  const v = useTranslations("validation");
  const locale = useLocale();
  const isEdit = initialData !== undefined;
  const titleRef = useRef<HTMLHeadingElement>(null);
  const datesRef = useRef<HTMLHeadingElement>(null);
  const [submitOnce] = useState(createSingleFlight);
  // Until React runs, a submit would send this text to the server unencrypted
  const isHydrated = useHydrated();
  const [firstPollDay] = useState(() => createdAt ?? new Date());

  useEffect(() => titleRef.current?.focus(), []);

  const form = useForm<PollFormData>({
    resolver: zodResolver(
      createPollSchema(
        {
          required: v("required"),
          maxLength: v("maxLength"),
          arrayMinLength: v("arrayMinLength"),
          futureDate: v("futureDate"),
          termsRequired: v("termsRequired"),
          tooFarAhead: t("errors.tooFarAhead", { days: MAX_DAYS_AHEAD }),
          startTimeRequired: t("errors.startTimeRequired"),
        },
        {
          existingDates: initialData?.selectedDates,
          createdAt: firstPollDay,
          requireTerms: !isEdit,
        },
      ),
    ),
    defaultValues: {
      title: "",
      description: "",
      location: "",
      selectedDates: [],
      enableTimeSelection: false,
      fixedDuration: 1,
      selectedStartTimes: [],
      ...initialData,
      acceptTerms: false,
    },
  });

  const { control, watch, formState } = form;
  const errors: FieldErrors<PollFormData> = formState.errors;
  const enableTimeSelection = watch("enableTimeSelection");
  const fixedDuration = watch("fixedDuration");

  // An older poll can have a duration that is not in the list
  const durations = [
    ...new Set([...DURATIONS, initialData?.fixedDuration ?? 1]),
  ].sort((a, b) => a - b);
  const lastDay = addDays(firstPollDay, MAX_DAYS_AHEAD);

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit((data) => submitOnce(() => onSubmit(data)))}
        noValidate
        className="space-y-6"
      >
        {title && (
          <h2
            ref={titleRef}
            tabIndex={-1}
            className="scroll-mt-20 px-6 pt-4 font-heading text-3xl text-tool-primary uppercase outline-none sm:px-0"
          >
            {title}
          </h2>
        )}

        <SectionCard>
          <SectionHeader as={title ? "h3" : "h2"} title={t("event.title")} />
          <SectionContent className="space-y-5">
            <FormField
              control={control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("event.name")}</FormLabel>
                  <FormControl>
                    <Input
                      placeholder={t("event.namePlaceholder")}
                      {...field}
                      name={undefined}
                      readOnly={!isHydrated}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={control}
              name="location"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("event.location")}</FormLabel>
                  <FormControl>
                    <Input
                      placeholder={t("event.locationPlaceholder")}
                      {...field}
                      name={undefined}
                      readOnly={!isHydrated}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("event.description")}</FormLabel>
                  <FormControl>
                    <Textarea
                      rows={3}
                      {...field}
                      name={undefined}
                      readOnly={!isHydrated}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </SectionContent>
        </SectionCard>

        <SectionCard>
          <SectionHeader as={title ? "h3" : "h2"} title={t("dates.title")} />
          <SectionContent className="px-4 sm:px-6">
            <Controller
              name="selectedDates"
              control={control}
              render={({ field }) => {
                const dates = [...field.value].sort(
                  (a, b) => a.getTime() - b.getTime(),
                );
                return (
                  <div ref={field.ref} tabIndex={-1} className="outline-none">
                    <FieldError message={errors.selectedDates?.message} />
                    <div className="grid gap-6 lg:grid-cols-[auto_1fr] lg:gap-8">
                      <Calendar
                        mode="multiple"
                        selected={field.value}
                        onSelect={(selected) => field.onChange(selected ?? [])}
                        defaultMonth={initialData?.selectedDates[0]}
                        disabled={[{ before: startOfToday() }, { after: lastDay }]}
                        endMonth={lastDay}
                        className="mx-auto w-fit p-2 sm:mx-0 sm:p-3"
                      />
                      <div className="px-2 lg:px-0">
                        <h3
                          ref={datesRef}
                          tabIndex={-1}
                          className="mb-3 font-sans text-sm font-semibold outline-none"
                        >
                          {t("dates.chosen", { count: dates.length })}
                        </h3>
                        {dates.length > 0 ? (
                          <ul className="flex flex-wrap gap-2">
                            {dates.map((date) => (
                              <li key={toDateKey(date)}>
                                <RemovePill
                                  text={formatDate(date, locale, {
                                    weekday: "short",
                                    day: "numeric",
                                    month: "short",
                                  })}
                                  label={t("dates.remove", {
                                    date: formatLongDate(date, locale),
                                  })}
                                  onRemove={() => {
                                    field.onChange(
                                      field.value.filter((d) => d !== date),
                                    );
                                    datesRef.current?.focus();
                                  }}
                                />
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-sm">{t("dates.empty")}</p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              }}
            />
          </SectionContent>
        </SectionCard>

        <SectionCard>
          <SectionHeader as={title ? "h3" : "h2"} title={t("times.title")} />
          <SectionContent className="space-y-6">
            <Controller
              name="enableTimeSelection"
              control={control}
              render={({ field }) => (
                <PillRadioGroup
                  legend={t("times.title")}
                  hideLegend
                  options={[
                    { value: "day", label: t("times.wholeDay") },
                    { value: "times", label: t("times.setTimes") },
                  ]}
                  value={field.value ? "times" : "day"}
                  onChange={(value) => field.onChange(value === "times")}
                />
              )}
            />

            {enableTimeSelection && (
              <>
                <p className="text-sm">{t("times.help")}</p>
                <Controller
                  name="fixedDuration"
                  control={control}
                  render={({ field }) => (
                    <PillRadioGroup
                      legend={t("times.duration")}
                      options={durations.map((hours) => ({
                        value: hours,
                        label: t("times.hours", {
                          hours: formatHours(hours, locale),
                        }),
                      }))}
                      value={field.value}
                      onChange={field.onChange}
                    />
                  )}
                />
                <Controller
                  name="selectedStartTimes"
                  control={control}
                  render={({ field }) => (
                    <div ref={field.ref} tabIndex={-1} className="outline-none">
                      <FieldError message={errors.selectedStartTimes?.message} />
                      <StartTimePicker
                        value={field.value}
                        onChange={field.onChange}
                        duration={fixedDuration}
                      />
                    </div>
                  )}
                />
              </>
            )}
          </SectionContent>
        </SectionCard>

        {isEdit ? (
          <div className="flex justify-end gap-3 px-6 sm:px-0">
            <Button type="button" variant="secondary" onClick={onCancel}>
              {t("buttons.cancel")}
            </Button>
            <LoadingButton type="submit" loading={isLoading}>
              {t("buttons.saveChanges")}
            </LoadingButton>
          </div>
        ) : (
          <div className="space-y-5 px-6 sm:px-0">
            <FormField
              control={control}
              name="acceptTerms"
              render={({ field }) => (
                <FormItem>
                  <div className="flex items-start gap-3">
                    <FormControl>
                      <Checkbox
                        ref={field.ref}
                        checked={field.value}
                        onCheckedChange={(checked) =>
                          field.onChange(checked === true)
                        }
                        className="mt-0.5 bg-card"
                      />
                    </FormControl>
                    <FormLabel className="block cursor-pointer leading-normal font-normal">
                      {t.rich("terms", {
                        link: (chunks) => (
                          <Link
                            href="/privacy"
                            target="_blank"
                            className="text-tool-primary underline"
                          >
                            {chunks}
                          </Link>
                        ),
                      })}
                    </FormLabel>
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />
            <LoadingButton
              type="submit"
              size="lg"
              disabled={!isHydrated}
              loading={isLoading}
              loadingText={t("buttons.creating")}
              className="w-full sm:w-auto"
            >
              {t("buttons.createPoll")}
            </LoadingButton>
          </div>
        )}
      </form>
    </Form>
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="mb-4 text-sm font-medium text-destructive">
      {message}
    </p>
  );
}
