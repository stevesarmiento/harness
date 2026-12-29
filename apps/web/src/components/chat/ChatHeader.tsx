import { AuthOrchestrationOperateScope } from "@t3tools/contracts/auth";
import type { EnvironmentId, ProjectId, ThreadId } from "@t3tools/contracts/baseSchemas";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import type { SidebarThreadSortOrder } from "@t3tools/contracts/settings";
import { contextMenuSourceOf } from "~/contextMenuSource";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { thrownErrorMessage } from "@t3tools/client-runtime/errors";
import {
  resolveProjectDisplayTitle,
  selectProjectGroupingSettings,
} from "@t3tools/client-runtime/state/project-grouping";
import type {
  EnvironmentProject,
  EnvironmentThreadShell,
} from "@t3tools/client-runtime/state/shell";
import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import { sortThreads } from "@t3tools/client-runtime/state/thread-sort";
import { T, useGT, useMessages, Var } from "gt-react";
import { scratchProjectDefaultLabel } from "@t3tools/client-runtime/state/scratch-project-title";
import { useNavigate } from "@tanstack/react-router";
import {
  IconBubbleLeftAndTextBubbleRight as ThreadIcon,
  IconCheckmark as CheckIcon,
  IconChevronDown as ChevronDownIcon,
  IconChevronRight as ChevronRightIcon,
  IconCube as CubeIcon,
  IconPlus as PlusIcon,
} from "symbols-react";
import {
  memo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { flushSync } from "react-dom";
import { openCommandPalette } from "~/commandPaletteBus";
import { Badge } from "../ui/badge";
import { Menu, MenuItem, MenuPopup, MenuSeparator, MenuTrigger } from "../ui/menu";
import { SidebarTrigger } from "../ui/sidebar";
import { toastManager } from "../ui/toast";
import { useThreadActionMenu } from "~/hooks/useThreadActionMenu";
import { readLocalApi } from "~/localApi";
import { useProjects, useVisibleThreadShells } from "../../state/entities";
import { threadEnvironment } from "../../state/threads";
import { buildThreadRouteParams } from "~/threadRoutes";
import { canShareWithGuestAtom } from "./guestShareAvailability";
import { shortcutLabelForCommand } from "../../keybindings";
import { primaryServerKeybindingsAtom } from "../../state/server";
import { useAtomValue } from "@effect/atom-react";
import { useOrchestrationCommand } from "../../state/use-orchestration-command";
import { readEnvironmentScope, useEnvironmentScope } from "../../state/session";
import { DesktopSidebarReopenButton } from "../sidebar/DesktopSidebarReopenButton";
import { THREAD_BREADCRUMB_SEPARATOR_ICON_CLASS_NAME } from "../ThreadBreadcrumb";
import { cn } from "~/lib/utils";
import { textDirection } from "~/textDirection";
import { useClientSettings } from "../../hooks/useSettings";
import { GuestShareIndicator } from "./GuestShareControls";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";

// Fork: Forma's header (sidebar reopen button, a flat project pill that opens the project
// switcher, a thread pill that opens the project's thread switcher, and slots for the
// right-panel tab strip and the action cluster) over upstream's header behaviour.
interface ChatHeaderProps {
  activeThreadEnvironmentId: EnvironmentId;
  activeThreadId: ThreadId;
  activeThreadTitle: string;
  activeThreadLinkOrigin?: string | null | undefined;
  isServerThread: boolean;
  activeProject: EnvironmentProject | null;
  /** Where the thread came from: its parent, the thread it was forked from or that launched it. */
  originTitle: string | null;
  /** How it came from there, for the link's tooltip and accessible name. */
  originDescription: string | null;
  onOpenOrigin: () => void;
  /** The origin thread, for its own menu. Omitted when the thread came from a workflow run. */
  originThreadEnvironmentId?: EnvironmentId | undefined;
  originThreadId?: ThreadId | undefined;
  /** Omitted while git status is unknown; false shows the "No Git" badge. */
  isGitRepo?: boolean;
  /** Fork: rendered after the thread pill inside the breadcrumb (the right-panel tab strip). */
  breadcrumbTrailing?: ReactNode;
  /** Fork: rendered first in the right cluster, before `actions` (the panel layout controls). */
  actionsLeading?: ReactNode;
  /** Fork: rendered at the end of the header (the actions menu). */
  actions?: ReactNode;
  /** Omitted where the project and thread are plain labels: a thread pop-out starts no threads. */
  onNewThreadInProject?: (() => void) | undefined;
  onOpenProjectSettings?: (() => void) | undefined;
  onFindInThread?: ((threadRef: ScopedThreadRef) => void) | undefined;
}

function resolveRenameCommit(input: {
  readonly title: string;
  readonly originalTitle: string;
}): { action: "commit"; title: string } | { action: "reject-empty" } | { action: "noop" } {
  const trimmed = input.title.trim();
  if (trimmed.length === 0) return { action: "reject-empty" };
  if (trimmed === input.originalTitle) return { action: "noop" };
  return { action: "commit", title: trimmed };
}

/** Unarchived threads of one project in one environment, in the sidebar's order. */
function selectHeaderThreads(
  threads: ReadonlyArray<EnvironmentThreadShell>,
  environmentId: EnvironmentId,
  projectId: ProjectId,
  sortOrder: SidebarThreadSortOrder,
): ReadonlyArray<EnvironmentThreadShell> {
  return sortThreads(
    threads.filter(
      (thread) =>
        thread.archivedAt === null &&
        thread.environmentId === environmentId &&
        thread.projectId === projectId,
    ),
    sortOrder,
  );
}

const HEADER_PILL_LABEL_CLASS_NAME =
  "flex h-6 items-center gap-1.5 rounded-md bg-muted/40 px-2 py-0.5 text-xs font-medium text-foreground [-webkit-app-region:no-drag]";
const HEADER_PILL_CLASS_NAME = cn(
  HEADER_PILL_LABEL_CLASS_NAME,
  "cursor-pointer transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
);

export const ChatHeader = memo(function ChatHeader({
  activeThreadEnvironmentId,
  activeThreadId,
  activeThreadTitle,
  activeThreadLinkOrigin,
  isServerThread,
  activeProject,
  originTitle,
  originDescription,
  onOpenOrigin,
  originThreadEnvironmentId,
  originThreadId,
  isGitRepo,
  breadcrumbTrailing,
  actionsLeading,
  actions,
  onNewThreadInProject,
  onOpenProjectSettings,
  onFindInThread,
}: ChatHeaderProps) {
  const gt = useGT();
  const m = useMessages();
  const projects = useProjects();
  const projectGroupingSettings = useClientSettings(selectProjectGroupingSettings);
  const activeProjectName = activeProject
    ? (scratchProjectDefaultLabel(activeProject, m) ??
      resolveProjectDisplayTitle(activeProject, projects, projectGroupingSettings))
    : undefined;
  const activeProjectCwd = activeProject?.workspaceRoot ?? null;
  const activeThreadRef = scopeThreadRef(activeThreadEnvironmentId, activeThreadId);
  const canOperateThread = useEnvironmentScope(
    activeThreadEnvironmentId,
    AuthOrchestrationOperateScope,
  );
  const canShareWithGuest = useAtomValue(canShareWithGuestAtom(activeThreadEnvironmentId));
  const originThreadRef =
    originThreadEnvironmentId !== undefined && originThreadId !== undefined
      ? scopeThreadRef(originThreadEnvironmentId, originThreadId)
      : null;
  const canShareOriginWithGuest = useAtomValue(
    canShareWithGuestAtom(originThreadEnvironmentId ?? activeThreadEnvironmentId),
  );
  const keybindings = useAtomValue(primaryServerKeybindingsAtom);
  const updateThreadMetadata = useOrchestrationCommand(threadEnvironment.updateMetadata, {
    reportFailure: false,
  });
  const [renaming, setRenaming] = useState<{
    threadId: ThreadId;
    environmentId: EnvironmentId;
    title: string;
  } | null>(null);
  if (
    renaming !== null &&
    (renaming.threadId !== activeThreadId ||
      renaming.environmentId !== activeThreadEnvironmentId ||
      !canOperateThread)
  ) {
    setRenaming(null);
  }
  const renamingTitle =
    canOperateThread &&
    renaming?.threadId === activeThreadId &&
    renaming.environmentId === activeThreadEnvironmentId
      ? renaming.title
      : null;
  const renameCommittedRef = useRef(false);
  const titleButtonRef = useRef<HTMLButtonElement>(null);
  const startRename = () => {
    if (
      !isServerThread ||
      !readEnvironmentScope(activeThreadEnvironmentId, AuthOrchestrationOperateScope)
    )
      return;
    renameCommittedRef.current = false;
    setRenaming({
      environmentId: activeThreadEnvironmentId,
      threadId: activeThreadId,
      title: activeThreadTitle,
    });
  };
  const closeRename = () => {
    flushSync(() => setRenaming(null));
    titleButtonRef.current?.focus({ preventScroll: true });
  };
  const commitRename = (title: string) => {
    setRenaming(null);
    if (!readEnvironmentScope(activeThreadEnvironmentId, AuthOrchestrationOperateScope)) return;
    const resolution = resolveRenameCommit({
      title,
      originalTitle: renamingTitle ?? activeThreadTitle,
    });
    if (resolution.action === "reject-empty") {
      toastManager.add({ type: "warning", title: gt`Thread title cannot be empty` });
      return;
    }
    if (resolution.action === "noop") return;
    void updateThreadMetadata({
      environmentId: activeThreadEnvironmentId,
      input: { threadId: activeThreadId, title: resolution.title },
    }).then((result) => {
      if (result._tag === "Failure" && !isAtomCommandInterrupted(result)) {
        const error = squashAtomCommandFailure(result);
        toastManager.add({
          type: "error",
          title: gt`Failed to rename thread`,
          description: thrownErrorMessage(error, m) ?? gt`An error occurred.`,
        });
      }
    });
  };
  const { openMenu, closeMenu } = useThreadActionMenu({
    threadRef: isServerThread ? activeThreadRef : null,
    projectCwd: activeProjectCwd,
    onStartRename: startRename,
    onFind: onFindInThread,
    canShareWithGuest,
    shortcutLabel: (command) => shortcutLabelForCommand(keybindings, command),
  });
  const { openMenu: openOriginMenu } = useThreadActionMenu({
    threadRef: originThreadRef,
    projectCwd: null,
    canShareWithGuest: canShareOriginWithGuest,
  });
  const handleOriginContextMenu = (event: ReactMouseEvent) => {
    // The header's own handler opens the current thread's menu.
    event.stopPropagation();
    if (originThreadRef === null) return;
    event.preventDefault();
    openOriginMenu({ x: event.clientX, y: event.clientY }, contextMenuSourceOf(event));
  };
  const handleTitleDoubleClick = (event: ReactMouseEvent) => {
    if (!isServerThread || !canOperateThread) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    // The chevron is the explicit switcher affordance; only the title text renames.
    if ((event.target as HTMLElement).closest("[data-thread-title-chevron]") !== null) return;
    closeMenu();
    startRename();
  };
  const handleHeaderContextMenu = (event: ReactMouseEvent) => {
    if (renamingTitle !== null) return;
    if (!isServerThread && onOpenProjectSettings === undefined) return;
    event.preventDefault();
    if (!isServerThread) {
      const api = readLocalApi();
      if (!api) return;
      void api.contextMenu
        .show(
          [{ id: "project-settings", label: gt`Project settings`, icon: "settings" }],
          { x: event.clientX, y: event.clientY },
          contextMenuSourceOf(event),
        )
        .then((action) => {
          if (action === "project-settings") onOpenProjectSettings?.();
        });
      return;
    }
    openMenu({ x: event.clientX, y: event.clientY }, contextMenuSourceOf(event));
  };
  const handleRenameKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key === "Enter") {
      event.preventDefault();
      renameCommittedRef.current = true;
      commitRename(event.currentTarget.value);
      closeRename();
    } else if (event.key === "Escape") {
      event.preventDefault();
      renameCommittedRef.current = true;
      closeRename();
    }
  };
  const projectLabel = (
    <>
      <CubeIcon className="size-3.5 shrink-0 fill-current opacity-50" aria-hidden />
      <span className="min-w-0 truncate" dir={textDirection(activeProjectName ?? "")}>
        {activeProjectName}
      </span>
    </>
  );

  return (
    <div className="flex min-w-0 flex-1 items-center gap-2" onContextMenu={handleHeaderContextMenu}>
      <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden sm:gap-3 md:overflow-visible">
        <SidebarTrigger className="size-7 shrink-0 md:hidden" />
        <DesktopSidebarReopenButton className="md:ml-0" />
        <nav
          aria-label={gt`Thread breadcrumb`}
          className="flex min-w-0 flex-1 items-center gap-1.5"
        >
          {/* The project always leads the header: the thread title alone does not say
              which project a thread lives in. */}
          {activeProject ? (
            <>
              {onNewThreadInProject === undefined ? (
                <SharedTooltipTrigger
                  render={
                    <span
                      className={cn(HEADER_PILL_LABEL_CLASS_NAME, "min-w-0 max-w-48 shrink-0")}
                    />
                  }
                  label={activeProjectName}
                  side="bottom"
                >
                  {projectLabel}
                </SharedTooltipTrigger>
              ) : (
                <SharedTooltipTrigger
                  render={
                    <button
                      type="button"
                      aria-label={gt`Switch project`}
                      aria-haspopup="dialog"
                      onClick={() => openCommandPalette({ open: "switch-project" })}
                      className={cn(HEADER_PILL_CLASS_NAME, "min-w-0 max-w-48 shrink-0")}
                      data-abandons-rename
                    />
                  }
                  label={
                    <T>
                      Switch project · <Var>{activeProjectName}</Var>
                    </T>
                  }
                  side="bottom"
                >
                  {projectLabel}
                </SharedTooltipTrigger>
              )}
              <ChevronRightIcon
                className={THREAD_BREADCRUMB_SEPARATOR_ICON_CLASS_NAME}
                aria-hidden
              />
            </>
          ) : null}
          {originTitle !== null ? (
            <>
              <SharedTooltipTrigger
                render={
                  <button
                    type="button"
                    aria-label={originDescription ?? originTitle}
                    onClick={onOpenOrigin}
                    onContextMenu={handleOriginContextMenu}
                    className={cn(HEADER_PILL_CLASS_NAME, "min-w-0 max-w-40 shrink-[2]")}
                    data-abandons-rename
                  />
                }
                label={originDescription ?? originTitle}
                side="bottom"
              >
                <span
                  className="min-w-0 truncate text-muted-foreground"
                  dir={textDirection(originTitle)}
                >
                  {originTitle}
                </span>
              </SharedTooltipTrigger>
              <ChevronRightIcon
                className={THREAD_BREADCRUMB_SEPARATOR_ICON_CLASS_NAME}
                aria-hidden
              />
            </>
          ) : null}
          {renamingTitle !== null ? (
            <input
              autoFocus
              dir="auto"
              aria-label={gt`Thread title`}
              className="h-6 min-w-0 flex-1 rounded-md bg-muted/40 px-2 text-xs font-medium text-foreground outline-none ring-1 ring-ring/50 focus:ring-ring [-webkit-app-region:no-drag]"
              defaultValue={renamingTitle}
              onBlur={(event) => {
                if (renameCommittedRef.current) return;
                // Leaving by a breadcrumb button abandons an unfinished title; every other blur saves it.
                if (
                  event.relatedTarget instanceof HTMLElement &&
                  event.relatedTarget.closest("[data-abandons-rename]")
                ) {
                  setRenaming(null);
                  return;
                }
                commitRename(event.currentTarget.value);
              }}
              onFocus={(event) => event.currentTarget.select()}
              onKeyDown={handleRenameKeyDown}
            />
          ) : activeProject && onNewThreadInProject !== undefined ? (
            <ThreadTitleMenu
              triggerRef={titleButtonRef}
              activeThreadEnvironmentId={activeThreadEnvironmentId}
              activeThreadId={activeThreadId}
              activeThreadTitle={activeThreadTitle}
              activeProjectId={activeProject.id}
              onNewThreadInProject={onNewThreadInProject}
              onDoubleClick={handleTitleDoubleClick}
            />
          ) : (
            <SharedTooltipTrigger
              render={
                <h2
                  aria-label={activeThreadTitle}
                  dir={textDirection(activeThreadTitle)}
                  className="min-w-0 flex-1 truncate px-2 py-0.5 text-sm font-medium text-foreground"
                  onDoubleClick={handleTitleDoubleClick}
                />
              }
              label={<div dir={textDirection(activeThreadTitle)}>{activeThreadTitle}</div>}
              side="bottom"
            >
              {activeThreadTitle}
            </SharedTooltipTrigger>
          )}
          {renamingTitle === null && activeThreadLinkOrigin ? (
            <SharedTooltipTrigger
              render={<Badge variant="info" size="sm" />}
              label={
                <T>
                  Started by an agent on <Var>{activeThreadLinkOrigin}</Var> through a linked
                  environment.
                </T>
              }
              side="bottom"
            >
              <T>
                From <Var>{activeThreadLinkOrigin}</Var>
              </T>
            </SharedTooltipTrigger>
          ) : null}
          {breadcrumbTrailing}
        </nav>
        {isServerThread ? <GuestShareIndicator threadRef={activeThreadRef} /> : null}
        {activeProject && isGitRepo === false ? (
          <Badge variant="warning" className="shrink-0">
            <T>No Git</T>
          </Badge>
        ) : null}
      </div>
      {actionsLeading || actions ? (
        <div className="flex shrink-0 items-center justify-end gap-2 [-webkit-app-region:no-drag]">
          {actionsLeading}
          {actions}
        </div>
      ) : null}
    </div>
  );
});

function ThreadTitleMenu({
  triggerRef,
  activeThreadEnvironmentId,
  activeThreadId,
  activeThreadTitle,
  activeProjectId,
  onNewThreadInProject,
  onDoubleClick,
}: {
  triggerRef: RefObject<HTMLButtonElement | null>;
  activeThreadEnvironmentId: EnvironmentId;
  activeThreadId: ThreadId;
  activeThreadTitle: string;
  activeProjectId: ProjectId;
  onNewThreadInProject: () => void;
  onDoubleClick: (event: ReactMouseEvent) => void;
}) {
  const gt = useGT();
  return (
    <Menu>
      <SharedTooltipTrigger
        render={
          <MenuTrigger
            ref={triggerRef}
            render={
              <button
                type="button"
                aria-label={gt`Switch thread`}
                onDoubleClick={onDoubleClick}
                className={cn(HEADER_PILL_CLASS_NAME, "group min-w-0 shrink text-left")}
              />
            }
          />
        }
        label={<div dir={textDirection(activeThreadTitle)}>{activeThreadTitle}</div>}
        side="bottom"
      >
        <ThreadIcon className="size-3.5 shrink-0 fill-current opacity-50" aria-hidden />
        <h2 className="min-w-0 truncate" dir={textDirection(activeThreadTitle)}>
          {activeThreadTitle}
        </h2>
        <ChevronDownIcon
          aria-hidden
          data-thread-title-chevron
          className="size-2.5 shrink-0 fill-muted-foreground/60 transition-colors group-hover:fill-foreground/70"
        />
      </SharedTooltipTrigger>
      <MenuPopup align="start" className="w-80">
        {/* Mounted only while open, so the header does not re-render on every
            thread shell change in the environment. */}
        <ThreadSwitcherItems
          activeThreadEnvironmentId={activeThreadEnvironmentId}
          activeThreadId={activeThreadId}
          activeProjectId={activeProjectId}
        />
        <MenuSeparator />
        <MenuItem onClick={onNewThreadInProject}>
          <PlusIcon className="size-3.5" aria-hidden />
          <T>New thread</T>
        </MenuItem>
      </MenuPopup>
    </Menu>
  );
}

function ThreadSwitcherItems({
  activeThreadEnvironmentId,
  activeThreadId,
  activeProjectId,
}: {
  activeThreadEnvironmentId: EnvironmentId;
  activeThreadId: ThreadId;
  activeProjectId: ProjectId;
}) {
  const navigate = useNavigate();
  const threadShells = useVisibleThreadShells();
  const threadSortOrder = useClientSettings((settings) => settings.sidebarThreadSortOrder);
  const visibleThreads = selectHeaderThreads(
    threadShells,
    activeThreadEnvironmentId,
    activeProjectId,
    threadSortOrder,
  );

  if (visibleThreads.length === 0) {
    return (
      <MenuItem disabled>
        <T>No active threads</T>
      </MenuItem>
    );
  }
  return visibleThreads.map((thread) => {
    const isActive = thread.id === activeThreadId;
    return (
      <MenuItem
        key={`${thread.environmentId}:${thread.id}`}
        className="grid grid-cols-[1rem_1fr]"
        onClick={() => {
          if (isActive) return;
          void navigate({
            to: "/$environmentId/$threadId",
            params: buildThreadRouteParams(scopeThreadRef(thread.environmentId, thread.id)),
          });
        }}
      >
        <span className="flex items-center justify-center">
          {isActive ? <CheckIcon className="size-3 fill-current" /> : null}
        </span>
        <span className="min-w-0 truncate" dir={textDirection(thread.title)}>
          {thread.title}
        </span>
      </MenuItem>
    );
  });
}
