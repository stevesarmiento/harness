/* oxlint-disable eslint/no-restricted-imports -- This is the single styled adapter around Pierre's raw viewer. */
import {
  CodeView,
  type CodeViewHandle,
  type CodeViewProps,
  type ControlledCodeViewProps,
  type UncontrolledCodeViewProps,
} from "@pierre/diffs/react";
/* oxlint-enable eslint/no-restricted-imports */
import { useGT } from "gt-react";
import { type Ref, useEffect, useState } from "react";

import diffThemeCss from "~/lib/diffTheme.css?inline";
import diffLineLabelsCss from "./diffLineLabels.css?inline";
import { DiffTextSelection } from "./diffTextSelection";
import styledDiffCodeViewCss from "./styledDiffCodeView.css?inline";
import { DiffWorkerPoolProvider } from "../DiffWorkerPoolProvider";
import { isScopedSelectAllEvent } from "../files/fileSurfaceChrome";
import { isEditableOrSearchTarget } from "../files/sourceSelection";

const FORMA_DIFF_PALETTE_CSS = `
/* Fork: Forma diff palette (ported from DiffPanel's DIFF_PANEL_UNSAFE_CSS). */

[data-diffs-header],
[data-diff],
[data-file],
[data-error-wrapper],
[data-virtualizer-buffer] {
  --diffs-header-font-family: var(--font-sans) !important;
  --diffs-font-family: var(--font-mono) !important;
  --diffs-font-size: var(--app-code-editor-font-size, 13px) !important;
  --diffs-bg: color-mix(in srgb, var(--card) 90%, var(--background)) !important;
  --diffs-light-bg: color-mix(in srgb, var(--card) 90%, var(--background)) !important;
  --diffs-dark-bg: color-mix(in srgb, var(--card) 90%, var(--background)) !important;
  --diffs-token-light-bg: transparent;
  --diffs-token-dark-bg: transparent;

  --diffs-bg-context-override: color-mix(in srgb, var(--background) 97%, var(--foreground));
  --diffs-bg-hover-override: color-mix(in srgb, var(--background) 94%, var(--foreground));
  --diffs-bg-separator-override: color-mix(in srgb, var(--background) 95%, var(--foreground));
  --diffs-bg-buffer-override: color-mix(in srgb, var(--background) 90%, var(--foreground));

  --diffs-bg-addition-override: light-dark(
    color-mix(in srgb, var(--background) 50%, var(--success)),
    color-mix(in srgb, var(--background) 70%, var(--success))
  );
  --diffs-bg-addition-number-override: light-dark(
    color-mix(in srgb, var(--background) 35%, var(--success)),
    color-mix(in srgb, var(--background) 60%, var(--success))
  );
  --diffs-bg-addition-hover-override: color-mix(in srgb, var(--background) 85%, var(--success));
  --diffs-bg-addition-emphasis-override: color-mix(in srgb, var(--background) 80%, var(--success));

  --diffs-bg-deletion-override: light-dark(
    color-mix(in srgb, var(--background) 50%, var(--destructive)),
    color-mix(in srgb, var(--background) 70%, var(--destructive))
  );
  --diffs-bg-deletion-number-override: light-dark(
    color-mix(in srgb, var(--background) 35%, var(--destructive)),
    color-mix(in srgb, var(--background) 60%, var(--destructive))
  );
  --diffs-bg-deletion-hover-override: color-mix(in srgb, var(--background) 85%, var(--destructive));
  --diffs-bg-deletion-emphasis-override: color-mix(
    in srgb,
    var(--background) 80%,
    var(--destructive)
  );

  background-color: var(--diffs-bg) !important;
}

[data-diffs-header]:hover {
  background-color: color-mix(in srgb, var(--code-background) 97%, var(--code-foreground)) !important;
}

:is([data-separator="line-info"], [data-separator="line-info-basic"]) {
  height: 24px !important;
  margin-block: 0 !important;
  background-color: var(--code-background) !important;
}

:is([data-separator="line-info"], [data-separator="line-info-basic"])
  [data-separator-wrapper] {
  padding-inline: 8px 12px !important;
  background-color: transparent !important;
}

:is([data-separator="line-info"], [data-separator="line-info-basic"])
  [data-separator-content] {
  gap: 8px;
  padding-inline: 0 !important;
  background-color: transparent !important;
  color: color-mix(in srgb, var(--code-foreground) 52%, var(--code-background)) !important;
  font-family: var(--font-sans) !important;
  font-size: 11px !important;
  text-decoration: none !important;
}

:is([data-separator="line-info"], [data-separator="line-info-basic"])
  [data-unmodified-lines] {
  display: flex !important;
  min-width: 0;
  flex: 1 1 auto;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}

:is([data-separator="line-info"], [data-separator="line-info-basic"])
  [data-unmodified-lines]::before,
:is([data-separator="line-info"], [data-separator="line-info-basic"])
  [data-unmodified-lines]::after {
  width: auto;
  height: 1px;
  flex: 1 1 auto;
  content: "";
  background-color: color-mix(in srgb, var(--code-background) 92%, var(--code-foreground));
}

:is([data-separator="line-info"], [data-separator="line-info-basic"])[data-expand-index]
  [data-separator-wrapper] {
  grid-template-columns: 0 minmax(0, 1fr) !important;
}

:is([data-separator="line-info"], [data-separator="line-info-basic"])[data-expand-index]
  [data-separator-content] {
  grid-column: 2 !important;
}

:is([data-separator="line-info"], [data-separator="line-info-basic"])
  [data-expand-button] {
  display: none !important;
}

:is([data-separator="line-info"], [data-separator="line-info-basic"]):has(
    [data-expand-button]
  )
  [data-separator-content] {
  cursor: pointer;
}

:is([data-separator="line-info"], [data-separator="line-info-basic"]):has(
    [data-expand-button]
  ):hover
  [data-separator-content] {
  color: color-mix(in srgb, var(--code-foreground) 76%, var(--code-background)) !important;
}

:is([data-separator="line-info"], [data-separator="line-info-basic"]):has(
    [data-expand-button]
  ):hover
  [data-unmodified-lines]::before,
:is([data-separator="line-info"], [data-separator="line-info-basic"]):has(
    [data-expand-button]
  ):hover
  [data-unmodified-lines]::after {
  background-color: color-mix(in srgb, var(--code-background) 84%, var(--code-foreground));
}

[data-title] {
  cursor: pointer;
  transition:
    color 120ms ease,
    text-decoration-color 120ms ease;
  text-decoration: underline;
  text-decoration-color: transparent;
  text-underline-offset: 2px;
  font-family: var(--font-sans) !important;
}

[data-title]:hover {
  color: color-mix(in srgb, var(--code-foreground) 84%, var(--primary)) !important;
  text-decoration-color: currentColor;
}
`;

export const DIFF_VIEW_UNSAFE_CSS =
  diffThemeCss + "\n" + styledDiffCodeViewCss + "\n" + FORMA_DIFF_PALETTE_CSS;

const codeViewCss = DIFF_VIEW_UNSAFE_CSS + "\n" + diffLineLabelsCss;

const SCREEN_READER_MAX_LINE_CHARS = 100_000;

/**
 * With an assistive app running, Chromium describes every row of a wrapped line before it paints:
 * a one-line file of 3 MB froze the window for 50 s. Such a line leaves a note on its number instead.
 */
export function useLongLineNotes(lineKinds: Readonly<Record<string, string>> = {}) {
  const gt = useGT();
  const note = gt`This line is too long for screen readers. Disable line wrapping to read it.`;
  return (container: HTMLElement) => {
    const pre = container.shadowRoot?.querySelector("pre");
    const wraps = pre?.dataset.overflow === "wrap";
    for (const line of pre?.querySelectorAll<HTMLElement>("[data-line]") ?? []) {
      const tooLong = wraps && (line.textContent?.length ?? 0) > SCREEN_READER_MAX_LINE_CHARS;
      // Rows are reused, so a line that is short again, or no longer wrapped, is given back.
      if (!tooLong && line.ariaHidden === null) continue;
      const hidden = tooLong ? "true" : null;
      if (line.ariaHidden !== hidden) line.ariaHidden = hidden;
      const kind = lineKinds[line.dataset.lineType ?? ""];
      const label = tooLong ? (kind ? `${kind}. ${note}` : note) : null;
      const number = line.parentElement?.previousElementSibling?.querySelector(
        `[data-line-index="${line.dataset.lineIndex}"]`,
      );
      if (!number || number.ariaLabel === label) continue;
      number.role = tooLong ? "note" : null;
      number.ariaLabel = label;
    }
  };
}

export type StyledDiffCodeViewOptions<LAnnotation> = Omit<
  NonNullable<CodeViewProps<LAnnotation, undefined>["options"]>,
  "unsafeCSS" | "itemMetrics" | "layout"
>;

type StyledDiffCodeViewProps<LAnnotation> = (
  | Omit<ControlledCodeViewProps<LAnnotation, undefined>, "options">
  | Omit<UncontrolledCodeViewProps<LAnnotation, undefined>, "options">
) & {
  readonly options?: StyledDiffCodeViewOptions<LAnnotation>;
  readonly viewerRef?: Ref<CodeViewHandle<LAnnotation, undefined>>;
  readonly unsafeCSSExtra?: string;
};

export function StyledDiffCodeView<LAnnotation = undefined>({
  options,
  viewerRef,
  className,
  unsafeCSSExtra,
  ...props
}: StyledDiffCodeViewProps<LAnnotation>) {
  const gt = useGT();
  const removed = gt({ context: "diff line, read by screen readers" })`Removed`;
  const added = gt({ context: "diff line, read by screen readers" })`Added`;
  const noteLongLines = useLongLineNotes({ "change-deletion": removed, "change-addition": added });
  // Typed once for files and once for diffs, and a wrapper is called with either.
  const onPostRender = options?.onPostRender as ((...args: unknown[]) => unknown) | undefined;
  const [selection] = useState(() => new DiffTextSelection<LAnnotation>());
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- drops the document listeners a press added
  useEffect(() => () => selection.stop(), [selection]);
  return (
    <div
      className="contents"
      onKeyDown={(event) => {
        if (!isScopedSelectAllEvent(event) || isEditableOrSearchTarget(event.nativeEvent)) return;
        if (selection.selectAll(event.currentTarget)) event.preventDefault();
      }}
      onPointerDown={(event) => selection.press(event.currentTarget, event.nativeEvent)}
    >
      <DiffWorkerPoolProvider>
        <CodeView<LAnnotation>
          {...props}
          style={{
            ...props.style,
            ["--diff-removed-label" as string]: JSON.stringify(removed),
            ["--diff-added-label" as string]: JSON.stringify(added),
          }}
          {...(viewerRef ? { ref: viewerRef } : {})}
          className={
            className
              ? `diff-render-surface [--code-background:var(--background)] outline-none ${className}`
              : "diff-render-surface [--code-background:var(--background)] outline-none"
          }
          options={{
            ...options,
            onPostRender: (container, instance, phase) => {
              noteLongLines(container);
              if ("fileDiff" in instance) selection.onPostRender(container, instance, phase);
              return onPostRender?.(container, instance, phase);
            },
            unsafeCSS: unsafeCSSExtra ? codeViewCss + "\n" + unsafeCSSExtra : codeViewCss,
            itemMetrics: {
              diffHeaderHeight: 32,
              hunkSeparatorHeight: 24,
              // Zero both spacing and paddingTop; Pierre's expanded-file fallback otherwise adds an 8px header
              // gap.
              spacing: 0,
              paddingTop: 0,
              // Include Pierre's 8px --diffs-gap-fallback in metrics or each expanded file loses a scrollable
              // row.
              paddingBottom: 8,
            },
            layout: { paddingTop: 0, paddingBottom: 0, gap: 0 },
          }}
        />
      </DiffWorkerPoolProvider>
    </div>
  );
}
