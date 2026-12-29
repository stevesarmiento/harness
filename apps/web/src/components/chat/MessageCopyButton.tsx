import { useMessages, useGT } from "gt-react";
import { memo, useRef, type ComponentType } from "react";
// Fork: Forma message actions use the SF-style glyph set.
import { IconCheckmark as CheckIcon } from "symbols-react";
import { Button } from "../ui/button";
import { useCopyToClipboard } from "~/hooks/useCopyToClipboard";
import {
  ANCHORED_COPY_TOAST_TIMEOUT_MS,
  showAnchoredCopyErrorToast,
} from "../ui/anchoredCopyToast";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";
import { MessageCopyIcon } from "../icons/custom";

export const MessageCopyButton = memo(function MessageCopyButton({
  text,
  label: labelProp,
  icon: Icon = MessageCopyIcon,
  extraFlavors,
  size = "xs",
  variant = "outline",
  className,
}: {
  text: string;
  label?: string;
  icon?: ComponentType<{ className?: string }>;
  extraFlavors?: Readonly<Record<string, string>>;
  size?: "xs" | "icon-xs";
  /** "subtle" is Forma's quiet outline for message actions. */
  variant?: "outline" | "ghost" | "subtle";
  className?: string;
}) {
  const m = useMessages();
  const gt = useGT();
  const idleLabel = labelProp ?? gt`Copy message`;
  const ref = useRef<HTMLButtonElement>(null);
  const { copyToClipboard, isCopied } = useCopyToClipboard<void>({
    onError: (error: Error) => showAnchoredCopyErrorToast(ref, error, m),
    timeout: ANCHORED_COPY_TOAST_TIMEOUT_MS,
    ...(extraFlavors ? { extraFlavors } : {}),
  });
  const label = isCopied ? gt`Copied` : idleLabel;

  return (
    <SharedTooltipTrigger
      render={
        <Button
          aria-label={label}
          onClick={() => copyToClipboard(text)}
          ref={ref}
          type="button"
          size={size}
          variant={
            variant === "ghost" ? "ghost-muted" : variant === "subtle" ? "subtle-outline" : variant
          }
          className={className}
        />
      }
      label={
        <>
          <p>{label}</p>
        </>
      }
    >
      {isCopied ? (
        <CheckIcon className="size-3 fill-success text-success" />
      ) : (
        <Icon className="size-3 fill-current" />
      )}
    </SharedTooltipTrigger>
  );
});
