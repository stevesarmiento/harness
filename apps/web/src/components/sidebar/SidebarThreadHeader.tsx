// Fork: Forma's search pill above a label row that names the current scope, so
// the scope trigger keeps Forma's filter mark instead of a project favicon. The
// scope picker is passed in; `scopeAnchorRef` lands on the label row so its
// popup anchors to that width rather than to the small trigger.
import { useGT } from "gt-react";
import { PlusIcon, XIcon } from "lucide-react";
import {
  type ComponentProps,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { IconMagnifyingglass as SearchIcon } from "symbols-react";
import { useStore } from "zustand";

import { textDirection } from "~/textDirection";
import { NewThreadIcon } from "../icons/custom";
import { Button } from "../ui/button";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";
import {
  activeSearchResultIndex,
  searchResultElementId,
  type SearchHighlight,
} from "./SidebarSearchResults";

export interface SidebarThreadHeaderProps {
  /** Lands on the label row so the scope popup can anchor to its width. */
  scopeAnchorRef?: RefObject<HTMLDivElement | null>;
  /** Names the current scope: the scoped project, or "Projects". */
  scopeLabel: string;
  hasProjects: boolean;
  projectScope: ReactNode;
  /** Set while a project scope is on: shows the control that clears it. */
  onClearScope?: (() => void) | undefined;
  onNewProject: () => void;
  onNewThread: (event: ReactMouseEvent) => void;
  newThreadDisabled: boolean;
  newThreadShortcutLabel: string | null | undefined;
  newThreadInProjectShortcutLabel: string | null | undefined;
  showNewThreadInProjectHint: boolean;
  searchInputRef: RefObject<HTMLInputElement | null>;
  searchQuery: string;
  onSearchQueryChange: (value: string) => void;
  onSearchFocus: () => void;
  onSearchKeyDown: (event: ReactKeyboardEvent<HTMLInputElement>) => void;
  isSearching: boolean;
  searchResultKeys: ReadonlyArray<string>;
  searchHighlight: SearchHighlight;
  onClearSearch: () => void;
}

export function SidebarThreadHeader({
  scopeAnchorRef,
  scopeLabel,
  hasProjects,
  projectScope,
  onClearScope,
  onNewProject,
  onNewThread,
  newThreadDisabled,
  newThreadShortcutLabel,
  newThreadInProjectShortcutLabel,
  showNewThreadInProjectHint,
  searchInputRef,
  searchQuery,
  onSearchQueryChange,
  onSearchFocus,
  onSearchKeyDown,
  isSearching,
  searchResultKeys,
  searchHighlight,
  onClearSearch,
}: SidebarThreadHeaderProps) {
  const gt = useGT();
  const newThreadLabel = newThreadShortcutLabel
    ? gt`New thread (${{ shortcut: newThreadShortcutLabel }})`
    : gt`New thread`;

  return (
    <div className="isolate flex flex-col gap-1">
      <div className="flex h-9 min-w-0 items-center gap-2 rounded-xl border border-border/60 bg-accent/70 px-2.5 py-1.5 text-muted-foreground/70 shadow-sm/5 transition-colors focus-within:border-border hover:bg-accent/85 hover:text-foreground">
        <SearchIcon aria-hidden className="size-3.5 shrink-0 fill-current" />
        <SidebarSearchInput
          inputRef={searchInputRef}
          query={searchQuery}
          onQueryChange={onSearchQueryChange}
          onFocus={onSearchFocus}
          onKeyDown={onSearchKeyDown}
          isSearching={isSearching}
          resultKeys={searchResultKeys}
          highlight={searchHighlight}
        />
        {isSearching ? (
          <Button
            type="button"
            size="icon-micro"
            variant="ghost-muted"
            className="shrink-0"
            aria-label={gt`Clear thread search`}
            onClick={() => {
              onClearSearch();
              searchInputRef.current?.focus();
            }}
          >
            <XIcon className="size-3" />
          </Button>
        ) : null}
      </div>
      <div ref={scopeAnchorRef} className="mt-1 flex items-center justify-between gap-2 pl-2 pr-1">
        <span
          className="min-w-0 truncate text-ui-2xs font-medium uppercase tracking-wider text-muted-foreground/60"
          dir={textDirection(scopeLabel) ?? "auto"}
        >
          {scopeLabel}
        </span>
        <div className="flex shrink-0 items-center gap-1">
          {hasProjects ? (
            <>
              {onClearScope ? (
                <SidebarHeaderIconButton label={gt`Show all projects`} onClick={onClearScope}>
                  <XIcon className="size-3" />
                </SidebarHeaderIconButton>
              ) : null}
              {projectScope}
              <SidebarHeaderIconButton label={gt`Add project`} onClick={onNewProject}>
                <PlusIcon className="size-3.5" />
              </SidebarHeaderIconButton>
            </>
          ) : null}
          <SidebarHeaderIconButton
            label={gt`New thread`}
            tooltip={
              showNewThreadInProjectHint ? (
                <span className="flex flex-col gap-0.5">
                  <span>{newThreadLabel}</span>
                  <span className="text-muted-foreground">
                    {newThreadInProjectShortcutLabel
                      ? gt`New thread in current project: Shift+click (${{ shortcut: newThreadInProjectShortcutLabel }})`
                      : gt`New thread in current project: Shift+click`}
                  </span>
                </span>
              ) : (
                newThreadLabel
              )
            }
            disabled={newThreadDisabled}
            onClick={onNewThread}
          >
            <NewThreadIcon className="size-3.5" />
          </SidebarHeaderIconButton>
        </div>
      </div>
    </div>
  );
}

/** The part of the header that follows the highlighted result. */
function SidebarSearchInput({
  inputRef,
  ...props
}: {
  inputRef: RefObject<HTMLInputElement | null>;
  query: string;
  onQueryChange: (value: string) => void;
  onFocus: () => void;
  onKeyDown: (event: ReactKeyboardEvent<HTMLInputElement>) => void;
  isSearching: boolean;
  resultKeys: ReadonlyArray<string>;
  highlight: SearchHighlight;
}) {
  const gt = useGT();
  const activeIndex = useStore(props.highlight, ({ key }) =>
    activeSearchResultIndex(props.resultKeys, key, !props.isSearching),
  );
  const resultsVisible = props.resultKeys.length > 0;
  return (
    // Fork: a plain input; the pill owns the field chrome, and the sidebar
    // input's text-sm would outsize Forma's text-xs search.
    <input
      ref={inputRef}
      type="search"
      dir={textDirection(props.query) ?? "auto"}
      value={props.query}
      onChange={(event) => props.onQueryChange(event.currentTarget.value)}
      onFocus={props.onFocus}
      onKeyDown={props.onKeyDown}
      placeholder={gt({ context: "search field placeholder" })`Search`}
      aria-label={gt`Search threads`}
      role="combobox"
      aria-autocomplete="list"
      aria-expanded={resultsVisible}
      aria-controls={resultsVisible ? "sidebar-thread-search-results" : undefined}
      aria-activedescendant={
        resultsVisible && activeIndex >= 0 ? searchResultElementId(activeIndex) : undefined
      }
      className="min-w-0 flex-1 bg-transparent p-0 text-xs font-medium leading-normal text-sidebar-foreground outline-none placeholder:text-muted-foreground/70 [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none"
    />
  );
}

// Fork: Forma's compact size-5 ghost buttons (upstream: 28px sidebar menu
// buttons); Button carries the coarse-pointer hit area itself.
export function SidebarHeaderIconButton({
  label,
  tooltip = label,
  className,
  children,
  ...rest
}: {
  label: string;
  tooltip?: ReactNode;
  className?: string | undefined;
  children?: ReactNode;
} & Omit<
  ComponentProps<typeof Button>,
  "children" | "className" | "aria-label" | "size" | "variant"
>) {
  return (
    <SharedTooltipTrigger
      render={
        <Button
          size="icon-micro"
          variant="ghost-muted"
          type="button"
          aria-label={label}
          {...rest}
          className={className}
        />
      }
      label={tooltip}
    >
      {children}
    </SharedTooltipTrigger>
  );
}
