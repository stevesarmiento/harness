import { T, useGT, useMessages } from "gt-react";
import { useFormattingLocale } from "~/i18n/I18nProvider";
import { Button } from "../ui/button";
import type { ContextWindowSnapshot } from "@t3tools/client-runtime/state/context-window";
import { formatContextWindowTokens } from "~/lib/contextWindow";
import { Popover, PopoverPopup, PopoverTrigger } from "../ui/popover";
import { formatContextWindowCompactionMessage } from "./compaction.logic";
import { Minimize2Icon } from "lucide-react";
import { composerFloatingLayerProps } from "./composerEventScope";
import { cn } from "~/lib/utils";

export function formatContextWindowCost(cost: {
  readonly amount: number;
  readonly currency: string;
}): string {
  const fractionDigits = Math.abs(cost.amount) > 0 && Math.abs(cost.amount) < 0.01 ? 4 : 2;
  return `${cost.currency} ${cost.amount.toFixed(fractionDigits)}`;
}

function formatPercentage(value: number | null): string | null {
  if (value === null || !Number.isFinite(value)) {
    return null;
  }
  if (value < 10) {
    return `${value.toFixed(1).replace(/\.0$/, "")}%`;
  }
  return `${Math.round(value)}%`;
}

export function ContextWindowMeter(props: {
  usage: ContextWindowSnapshot;
  variant?: "icon" | "labeled";
  onCompact?: (() => void) | undefined;
  compactDisabled?: boolean | undefined;
  compactDisabledReason?: string | null | undefined;
}) {
  const { usage, onCompact, compactDisabled, compactDisabledReason } = props;
  const gt = useGT();
  const m = useMessages();
  const locale = useFormattingLocale();
  const variant = props.variant ?? "icon";
  const usedPercentage = formatPercentage(usage.usedPercentage);
  const normalizedPercentage = Math.max(0, Math.min(100, usage.usedPercentage ?? 0));
  const radius = 9.75;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - normalizedPercentage / 100);
  const totalProcessedTokens = usage.totalProcessedTokens ?? null;
  const showTotalProcessed = totalProcessedTokens !== null && totalProcessedTokens > 0;
  const isOverloaded = normalizedPercentage > 90;
  const usageColor = isOverloaded
    ? "var(--color-red-500)"
    : variant === "labeled"
      ? "var(--color-primary)"
      : "color-mix(in oklab, var(--color-muted-foreground) 72%, transparent)";
  const visibleLabel = usedPercentage ?? formatContextWindowTokens(usage.usedTokens, locale);
  const isLabeled = variant === "labeled";

  return (
    <Popover>
      <PopoverTrigger
        openOnHover
        delay={150}
        closeDelay={onCompact ? 150 : 0}
        render={
          <button
            type="button"
            className={cn(
              "inline-flex cursor-pointer items-center justify-center border border-transparent text-muted-foreground outline-none transition-colors",
              isLabeled ? "h-7 gap-1 rounded-md px-1.5" : "size-7 rounded-full",
              "hover:bg-accent data-[pressed]:bg-accent",
              "focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
            )}
            aria-label={
              usage.maxTokens !== null && usedPercentage
                ? gt`Context window ${{ percentage: usedPercentage }} used`
                : gt`Context window ${{ tokens: formatContextWindowTokens(usage.usedTokens, locale) }} tokens used`
            }
          >
            <span
              className={cn(
                "relative flex items-center justify-center",
                isLabeled ? "size-5" : "size-6",
              )}
            >
              <svg
                viewBox="0 0 24 24"
                className="-rotate-90 absolute inset-0 size-full transform-gpu mx-0!"
                aria-hidden="true"
              >
                <circle
                  cx="12"
                  cy="12"
                  r={radius}
                  fill="none"
                  className="stroke-muted-foreground/24"
                  strokeWidth="3"
                />
                <circle
                  cx="12"
                  cy="12"
                  r={radius}
                  fill="none"
                  stroke={usageColor}
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  className="transition-[stroke-dashoffset,stroke] duration-ui ease-motion-out motion-reduce:transition-none"
                />
              </svg>
              {!isLabeled ? (
                <span className="relative flex size-[15px] items-center justify-center rounded-full bg-background text-4xs font-medium text-muted-foreground">
                  {usage.usedPercentage !== null
                    ? Math.round(usage.usedPercentage)
                    : formatContextWindowTokens(usage.usedTokens, locale)}
                </span>
              ) : null}
            </span>
            {isLabeled ? (
              <span className="text-xs tabular-nums text-muted-foreground">{visibleLabel}</span>
            ) : null}
          </button>
        }
      />
      <PopoverPopup
        {...composerFloatingLayerProps}
        tooltipStyle
        side="top"
        align="end"
        padding="none"
        width="sm"
        className="text-left whitespace-normal"
      >
        <div className="flex flex-col gap-2 p-(--floating-content-inset)">
          <div className="flex items-center justify-between gap-3">
            <div className="font-medium text-muted-foreground text-xs">
              <T>Context Window</T>
            </div>
            {usage.maxTokens !== null && usedPercentage ? (
              <div className="text-2xs tabular-nums text-muted-foreground/70">
                <span>{usedPercentage}</span>
                <span className="mx-1">·</span>
                <span>
                  {formatContextWindowTokens(usage.usedTokens, locale)}/
                  {formatContextWindowTokens(usage.maxTokens ?? null, locale)}
                </span>
              </div>
            ) : (
              <div className="text-2xs tabular-nums text-muted-foreground/70">
                {formatContextWindowTokens(usage.usedTokens, locale)}
              </div>
            )}
          </div>
          {usage.maxTokens !== null ? (
            <div
              className="h-1.5 w-full overflow-hidden rounded-full bg-muted/60"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(normalizedPercentage)}
              aria-label={gt`Context window usage`}
            >
              <div
                className="h-full rounded-full transition-[width,background-color] duration-ui ease-motion-out motion-reduce:transition-none"
                style={{ width: `${normalizedPercentage}%`, backgroundColor: usageColor }}
              />
            </div>
          ) : null}
          {showTotalProcessed ? (
            <div className="flex items-center justify-between gap-3 text-2xs leading-4">
              <span className="text-muted-foreground/60">
                <T>Total processed</T>
              </span>
              <span className="font-medium tabular-nums text-muted-foreground/80">
                {formatContextWindowTokens(totalProcessedTokens, locale)}
              </span>
            </div>
          ) : null}
          {usage.cost != null ? (
            <div className="flex items-center justify-between gap-3 text-2xs leading-4">
              <span className="text-muted-foreground/60">
                <T>Cost</T>
              </span>
              <span className="font-medium tabular-nums text-muted-foreground/80">
                {formatContextWindowCost(usage.cost)}
              </span>
            </div>
          ) : null}
          {usage.compactsAutomatically ? (
            <div className="mt-1 text-pretty text-2xs font-medium text-muted-foreground/70">
              {formatContextWindowCompactionMessage(usage.autoCompactThreshold, m, locale)}
            </div>
          ) : null}
          {onCompact ? (
            <>
              <Button
                size="xs"
                variant="outline"
                className="mt-1 w-full justify-center"
                disabled={compactDisabled}
                onClick={onCompact}
              >
                <Minimize2Icon aria-hidden="true" />
                <T>Compact context</T>
              </Button>
              {compactDisabled && compactDisabledReason ? (
                <div className="text-pretty text-secondary-label text-2xs">
                  {compactDisabledReason}
                </div>
              ) : null}
            </>
          ) : null}
        </div>
      </PopoverPopup>
    </Popover>
  );
}
