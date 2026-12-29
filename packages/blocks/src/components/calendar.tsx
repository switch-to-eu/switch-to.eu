"use client"

import * as React from "react"
import { DayPicker, getDefaultClassNames } from "react-day-picker";
import { enGB, nl, pt } from "react-day-picker/locale";
import "react-day-picker/style.css";
import { useLocale } from "next-intl";

import { cn } from "@switch-to-eu/ui/lib/utils"

// British English for the date order. weekStartsOn below sets Monday for all.
const dayPickerLocales = { en: enGB, nl, pt };

const navButton =
  "relative z-10 flex size-11 cursor-pointer items-center justify-center rounded-full text-white hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-white aria-disabled:opacity-50";

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  ...props
}: React.ComponentProps<typeof DayPicker>) {
  const defaultClassNames = getDefaultClassNames();
  const locale = useLocale();

  return (
    <DayPicker
      locale={dayPickerLocales[locale as keyof typeof dayPickerLocales] ?? enGB}
      weekStartsOn={1}
      showOutsideDays={showOutsideDays}
      disabled={{ before: new Date() }}
      className={cn("p-3", className)}
      classNames={{
        root: `${defaultClassNames.root} rounded-3xl border border-black/10 bg-card`,
        months: `${defaultClassNames.months} space-y-4`,
        month: `${defaultClassNames.month} space-y-4`,
        month_caption: `${defaultClassNames.month_caption} relative mb-4 flex h-11 items-center justify-center rounded-full bg-tool-primary`,
        caption_label: `${defaultClassNames.caption_label} text-sm font-medium text-white`,
        nav: `${defaultClassNames.nav} flex h-11 w-full items-center justify-between`,
        button_previous: navButton,
        button_next: navButton,
        chevron: "size-5 fill-current",
        month_grid: `${defaultClassNames.month_grid} w-full border-collapse space-y-1`,
        weekdays: `${defaultClassNames.weekdays} flex`,
        weekday: `${defaultClassNames.weekday} text-muted-foreground w-10 sm:w-9 font-normal text-[0.8rem] py-2`,
        week: `${defaultClassNames.week} flex w-full mt-2`,
        day: "size-10 sm:size-9 text-center text-sm p-0 relative focus-within:relative focus-within:z-20 [&:has([aria-selected])]:bg-transparent",
        day_button: "focus-ring size-10 cursor-pointer sm:size-9 p-0 font-normal rounded-full transition-colors hover:bg-tool-surface/20 hover:text-tool-primary flex items-center justify-center",
        range_end: "day-range-end [&>button]:!rounded-full",
        selected: "[&>button]:!bg-tool-primary [&>button]:!text-white [&>button]:!rounded-full",
        today: "[&>button]:bg-tool-surface/20 [&>button]:text-tool-primary [&>button]:font-semibold [&>button]:border [&>button]:border-tool-accent",
        outside: "day-outside text-muted-foreground aria-selected:bg-accent/50 aria-selected:text-muted-foreground aria-selected:opacity-30",
        disabled: "text-muted-foreground/50 opacity-50 pointer-events-none",
        range_middle: "[&>button]:!bg-tool-primary [&>button]:!text-white [&>button]:!rounded-full",
        range_start: "[&>button]:!bg-tool-primary [&>button]:!text-white [&>button]:!rounded-full",
        hidden: "invisible",
        ...classNames,
      }}
      {...props}
    />
  )
}

export { Calendar }
