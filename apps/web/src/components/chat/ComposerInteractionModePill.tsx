import type { ProviderInteractionMode } from "@t3tools/contracts/providerPolicy";
import { useGT, useMessages } from "gt-react";

import { cn } from "~/lib/utils";
import { composerInteractionModeConfig } from "./composerInteractionMode";

// Fork: Forma shows the interaction mode as a tinted pill beside the add-actions menu.
export function ComposerInteractionModePill(props: {
  interactionMode: ProviderInteractionMode;
  onClick?: () => void;
}) {
  const gt = useGT();
  const m = useMessages();
  const option = composerInteractionModeConfig[props.interactionMode];
  const label = m(option.label);
  const OptionIcon = option.icon;
  const className = cn(
    "mx-2 inline-flex h-6.5 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-sm shadow-xs/5",
    props.onClick &&
      "cursor-pointer transition-opacity duration-(--motion-duration-micro) hover:opacity-90 focus-visible:outline-2 focus-visible:outline-ring/60 active:scale-[0.97]",
    option.pillClassName,
  );
  const contents = (
    <>
      <OptionIcon className="size-3 shrink-0 fill-current" />
      <span className="truncate font-medium">{label}</span>
    </>
  );

  if (!props.onClick) {
    return (
      <div className={className} data-composer-interaction-mode-pill={props.interactionMode}>
        {contents}
      </div>
    );
  }

  return (
    <button
      type="button"
      className={className}
      data-composer-interaction-mode-pill={props.interactionMode}
      aria-label={gt`Mode: ${{ label }}. ${{ description: m(option.description) }}`}
      onClick={props.onClick}
    >
      {contents}
    </button>
  );
}
