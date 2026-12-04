import { CalendarDays, ChevronDown } from "lucide-react";
import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import {
  DATE_RANGE_PRESET_LABELS,
  DATE_RANGE_PRESETS,
  formatDayRange,
  type DateRangePreset,
} from "@/domain/date-ranges";
import { eatDayKey } from "@/domain/dates";

import {
  MAX_CUSTOM_DAYS,
  type DateRangeChange,
  type DateRangeSelection,
} from "../lib/date-range-params";

// The reporting period (DESIGN_SYSTEM.md §9.6): EAT presets, custom days and "compare with the
// previous period". Pair it with useDateRange(), which keeps the choice in the URL.

const MAX_SPAN_MESSAGE = `Choose at most ${MAX_CUSTOM_DAYS} days.`;

function CustomRange({
  initial,
  onApply,
}: {
  initial: { from: string; to: string };
  onApply: (range: { from: string; to: string }) => void;
}) {
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [error, setError] = useState<string | null>(null);
  const today = eatDayKey(new Date());
  const fromId = useId();
  const toId = useId();
  const errorId = useId();

  return (
    <form
      className="flex flex-col gap-3"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!from || !to) return setError("Choose both days.");
        if (from > to) return setError("The first day must come before the last.");
        if (to > today) return setError("Reports can't cover days that haven't happened yet.");
        const span = (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1;
        if (span > MAX_CUSTOM_DAYS) return setError(MAX_SPAN_MESSAGE);
        setError(null);
        onApply({ from, to });
      }}
    >
      <div className="flex flex-col gap-3">
        {(
          [
            [fromId, "From", from, setFrom],
            [toId, "To", to, setTo],
          ] as const
        ).map(([id, label, value, setValue]) => (
          <div key={id} className="flex min-w-0 flex-col gap-1">
            <label htmlFor={id} className="text-sm font-medium text-ink-900">
              {label}
            </label>
            <input
              id={id}
              type="date"
              value={value}
              max={today}
              onChange={(event) => setValue(event.target.value)}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errorId : undefined}
              className="h-11 w-full min-w-0 rounded-md border border-input bg-white px-2 text-base text-ink-900 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            />
          </div>
        ))}
      </div>
      {error ? (
        <p id={errorId} role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      <Button type="submit" size="sm" variant="outline">
        Apply dates
      </Button>
    </form>
  );
}

export function DateRangePicker({
  value,
  onChange,
  allowComparison = true,
}: {
  value: DateRangeSelection;
  onChange: (change: DateRangeChange) => void;
  allowComparison?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const label = value.preset === "custom" ? "Custom dates" : DATE_RANGE_PRESET_LABELS[value.preset];
  const dates = formatDayRange(value.range);
  const groupName = useId();
  const compareId = useId();

  function choose(change: DateRangeChange) {
    onChange(change);
    if (!("compare" in change)) setOpen(false);
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" className="max-w-full">
            <CalendarDays aria-hidden="true" />
            <span className="truncate">
              {label}
              <span className="font-normal text-ink-600 max-sm:sr-only">, {dates}</span>
            </span>
            <ChevronDown aria-hidden="true" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          // Scrolls within the space below (or above) the button on short screens.
          className="max-h-(--radix-popover-content-available-height) overflow-y-auto"
        >
          <div className="flex flex-col gap-4">
            <fieldset className="flex flex-col gap-0.5">
              <legend className="mb-1 text-sm font-semibold text-ink-900">Period</legend>
              {DATE_RANGE_PRESETS.map((preset: DateRangePreset) => (
                <label
                  key={preset}
                  className="flex min-h-10 cursor-pointer items-center gap-3 rounded-md px-2 text-sm text-ink-900 hover:bg-accent"
                >
                  <input
                    type="radio"
                    name={groupName}
                    value={preset}
                    checked={value.preset === preset}
                    onChange={() => choose({ preset })}
                    className="size-4 accent-forest-800"
                  />
                  {DATE_RANGE_PRESET_LABELS[preset]}
                </label>
              ))}
            </fieldset>
            <div className="flex flex-col gap-2 border-t border-line pt-4">
              <p className="text-sm font-semibold text-ink-900">Custom dates</p>
              <CustomRange initial={value.range} onApply={(range) => choose({ custom: range })} />
            </div>
            {allowComparison ? (
              <div className="flex items-center justify-between gap-3 border-t border-line pt-4">
                <label htmlFor={compareId} className="text-sm font-medium text-ink-900">
                  Compare with previous period
                </label>
                <Switch
                  id={compareId}
                  checked={value.comparison !== null}
                  onCheckedChange={(compare) => choose({ compare })}
                />
              </div>
            ) : null}
          </div>
        </PopoverContent>
      </Popover>
      {value.comparison ? (
        <p className="text-xs text-ink-600">
          Compared with {formatDayRange(value.comparison.range)}
        </p>
      ) : null}
    </div>
  );
}
