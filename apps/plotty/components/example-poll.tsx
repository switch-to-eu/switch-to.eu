import { useTranslations } from "next-intl";
import { cn } from "@switch-to-eu/ui/lib/utils";
import { AnswerMark } from "@components/answer-mark";
import { SlotHeading } from "@components/slot-heading";
import { countYes, getAnswer } from "@/lib/slots";

const DATES = ["2027-05-13", "2027-05-14", "2027-05-15"];
const PEOPLE = [
  { name: "Anna", yes: [true, true, false] },
  { name: "Tom", yes: [false, true, true] },
  { name: "Sofia", yes: [false, true, false] },
  { name: "Max", yes: [true, false, true] },
].map(({ name, yes }) => ({
  name,
  availability: Object.fromEntries(DATES.map((date, i) => [date, yes[i]!])),
}));
const BEST = "2027-05-14";

/** A picture of the voting grid for the landing page. The people are made up. */
export function ExamplePoll() {
  const t = useTranslations("HomePage.example");
  const gridT = useTranslations("AvailabilityGrid");

  return (
    <figure className="overflow-clip rounded-3xl border border-black/10 bg-card text-foreground">
      <figcaption className="flex items-center justify-between gap-3 px-5 py-4">
        <span className="font-heading text-xl font-extrabold text-tool-primary uppercase">
          {t("title")}
        </span>
        <span className="rounded-full border border-black/20 px-3 py-0.5 text-xs font-medium">
          {t("label")}
        </span>
      </figcaption>
      <table className="w-full border-separate border-spacing-0 text-sm">
        <thead>
          <tr>
            <td className="border-t border-black/10" />
            {DATES.map((date) => (
              <th
                key={date}
                scope="col"
                className={cn(
                  "border-t border-black/10 px-1 py-3",
                  date === BEST && "bg-tool-surface/20",
                )}
              >
                <SlotHeading
                  date={date}
                  count={countYes(PEOPLE, date)}
                  isBest={date === BEST}
                  countLabel={gridT("yesCount", {
                    count: countYes(PEOPLE, date),
                  })}
                />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {PEOPLE.map((person) => (
            <tr key={person.name}>
              <th
                scope="row"
                className="border-t border-black/10 px-5 text-left font-medium"
              >
                {person.name}
              </th>
              {DATES.map((date) => {
                const answer = getAnswer(person.availability, date);
                return (
                  <td
                    key={date}
                    className={cn(
                      "h-12 border-t border-black/10",
                      date === BEST && "bg-tool-surface/20",
                    )}
                  >
                    <AnswerMark answer={answer} className="mx-auto" />
                    <span className="sr-only">
                      {gridT(`answers.${answer}`)}
                    </span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
