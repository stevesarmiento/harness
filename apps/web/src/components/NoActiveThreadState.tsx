import { scopeProjectRef, scopeThreadRef } from "@t3tools/client-runtime/environment";
import { formatRelativeTimeLabel } from "@t3tools/client-runtime/relative-time";
import { useNavigate } from "@tanstack/react-router";
import { T, useGT, useMessages } from "gt-react";
import {
  IconChevronRight as ChevronRightIcon,
  IconMagnifyingglass as SearchIcon,
} from "symbols-react";
import type { KeyboardEvent } from "react";
import { openCommandPalette } from "../commandPaletteBus";
import { isElectron } from "../env";
import { useHandleNewThread } from "../hooks/useHandleNewThread";
import { useClientSettings } from "../hooks/useSettings";
import { useProjects, useVisibleThreadShells } from "../state/entities";
import { buildThreadRouteParams } from "../threadRoutes";
import type { Project, SidebarThreadSummary } from "../types";
import { useUiStateStore } from "../uiStateStore";
import { cn } from "~/lib/utils";
import {
  getNoActiveThreadProjectItems,
  getNoActiveThreadRecentThreadItems,
  resolveNoActiveThreadStateVariant,
} from "./NoActiveThreadState.logic";
import { ActionCard } from "./ActionCard";
import { LogomarkForma } from "./LogomarkForma";
import { ProjectFavicon } from "./ProjectFavicon";
import { DesktopSidebarReopenButton } from "./sidebar/DesktopSidebarReopenButton";
import {
  ThreadBreadcrumbChipContent,
  ThreadBreadcrumbProjectChipContent,
  THREAD_BREADCRUMB_PROJECT_CHIP_CLASS_NAME,
} from "./ThreadBreadcrumb";
import { ThreadRowLeadingStatus } from "./ThreadStatusIndicators";
import { AddProjectIcon, HouseIcon, NewThreadIcon, SettingsHexIcon } from "./icons/custom";
import { Tooltip, TooltipPopup, TooltipTrigger } from "./ui/tooltip";
import { SidebarInset, SidebarInsetCard, SidebarTrigger } from "~/components/ui/sidebar";
import { WorkspaceHeaderTitle } from "~/components/WorkspaceHeaderTitle";

const SECTION_HEADING_CLASS_NAME =
  "text-ui-xs font-medium uppercase tracking-eyebrow text-muted-foreground/64";
const LIST_TABLE_SHELL_CLASS_NAME = "rounded-3xl bg-foreground/5 p-1";
const LIST_TABLE_INNER_CLASS_NAME =
  "relative flex flex-col text-card-foreground overflow-hidden rounded-2xl border border-border/55 bg-white dark:bg-white/5 shadow-sm";
const LIST_TABLE_HEADER_ROW_CLASS_NAME = "hidden items-center gap-4 px-4 py-2 md:grid";
const LIST_TABLE_HEADER_CELL_CLASS_NAME =
  "text-ui-2xs font-semibold uppercase tracking-eyebrow-tight text-muted-foreground/68";
const RECENT_THREAD_TABLE_GRID_CLASS_NAME = "md:grid-cols-[minmax(0,1fr)_3rem]";
const PROJECT_TABLE_GRID_CLASS_NAME = "md:grid-cols-[minmax(0,0.75fr)_minmax(0,1fr)_auto]";

function getThreadTimestamp(
  thread: Pick<SidebarThreadSummary, "latestUserMessageAt" | "updatedAt" | "createdAt">,
): string {
  return thread.latestUserMessageAt ?? thread.updatedAt ?? thread.createdAt;
}

function resolveThreadProjectLabel(
  item: ReturnType<typeof getNoActiveThreadRecentThreadItems>[number],
  fallback: string,
) {
  return item.project?.title ?? item.thread.worktreePath ?? fallback;
}

function resolveThreadWorkspacePath(
  item: ReturnType<typeof getNoActiveThreadRecentThreadItems>[number],
): string | null {
  return item.thread.worktreePath ?? item.project?.workspaceRoot ?? null;
}

function ThreadBranchIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      className="size-3 shrink-0 fill-current opacity-70"
    >
      <path d="M9.5 3.25a2.25 2.25 0 0 1 4.315-.894c.164.378.22.795.164 1.203A2.25 2.25 0 0 1 12.5 5.371V6A2.5 2.5 0 0 1 10 8.5H6a1 1 0 0 0-1 1v1.128a2.25 2.25 0 1 1-1.5 0V5.37a2.25 2.25 0 1 1 1.5 0v1.836a2.492 2.492 0 0 1 1-.208h4a1 1 0 0 0 1-1v-.628A2.25 2.25 0 0 1 9.5 3.25Zm-6 0a.75.75 0 1 0 1.5 0 .75.75 0 0 0-1.5 0Zm8.25-.75a.75.75 0 1 0 0 1.499.75.75 0 0 0 0-1.5Zm-7.5 9.499a.75.75 0 1 0 0 1.499.75.75 0 0 0 0-1.5Z" />
    </svg>
  );
}

function ThreadListRow({
  item,
  onOpen,
}: {
  item: ReturnType<typeof getNoActiveThreadRecentThreadItems>[number];
  onOpen: () => void;
}) {
  const gt = useGT();
  const messages = useMessages();
  const workspacePath = resolveThreadWorkspacePath(item);
  const projectLabel = resolveThreadProjectLabel(item, gt`Unknown project`);

  const handleRowKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) {
      return;
    }
    if (event.key !== "Enter" && event.key !== " ") {
      return;
    }
    event.preventDefault();
    onOpen();
  };

  return (
    <div className="group/recent-thread">
      <div
        role="button"
        tabIndex={0}
        data-testid={`no-active-thread-thread-row-${item.thread.id}`}
        className={cn(
          "group/recent-thread-row relative flex w-full flex-col gap-3 rounded-2xl px-4 py-3 text-left transition-colors hover:bg-accent/12 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset focus-visible:bg-accent/12",
          RECENT_THREAD_TABLE_GRID_CLASS_NAME,
          "md:grid md:items-center md:gap-4",
        )}
        onClick={onOpen}
        onKeyDown={handleRowKeyDown}
      >
        <div className="min-w-0 md:min-w-0">
          <div className="flex min-w-0 items-center gap-2">
            <ThreadRowLeadingStatus thread={item.thread} />
            <span className="truncate text-sm font-medium leading-5 text-foreground">
              {item.thread.title}
            </span>
          </div>
          <div className="mt-2 flex min-w-0 flex-wrap items-center gap-1.5 text-xs text-muted-foreground/72">
            <Tooltip>
              <TooltipTrigger
                render={
                  <span
                    className={`${THREAD_BREADCRUMB_PROJECT_CHIP_CLASS_NAME} text-ui-xs leading-none`}
                  />
                }
              >
                <ThreadBreadcrumbProjectChipContent
                  icon={
                    <ProjectFavicon
                      project={
                        item.project ?? {
                          environmentId: item.thread.environmentId,
                          workspaceRoot: item.thread.worktreePath ?? "",
                          title: projectLabel,
                        }
                      }
                      className="size-3 shrink-0"
                    />
                  }
                  label={projectLabel}
                />
              </TooltipTrigger>
              <TooltipPopup side="top">{workspacePath ?? projectLabel}</TooltipPopup>
            </Tooltip>
            {item.thread.branch ? (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <span
                      className={`${THREAD_BREADCRUMB_PROJECT_CHIP_CLASS_NAME} text-ui-xs leading-none`}
                    />
                  }
                >
                  <ThreadBreadcrumbChipContent
                    icon={<ThreadBranchIcon />}
                    label={item.thread.branch}
                  />
                </TooltipTrigger>
                <TooltipPopup side="top">{item.thread.branch}</TooltipPopup>
              </Tooltip>
            ) : null}
            <span className="text-ui-xs shrink-0 text-muted-foreground/68">
              {formatRelativeTimeLabel(getThreadTimestamp(item.thread), messages)}
            </span>
          </div>
        </div>

        <div className="hidden h-7 w-12 shrink-0 items-center justify-center md:flex md:justify-self-end">
          <span className="text-muted-foreground/46" aria-hidden>
            <ChevronRightIcon className="size-3 fill-current" />
          </span>
        </div>
      </div>
    </div>
  );
}

function ProjectListRow({
  item,
  onClick,
}: {
  item: ReturnType<typeof getNoActiveThreadProjectItems>[number];
  onClick: () => void;
}) {
  const gt = useGT();
  const messages = useMessages();
  return (
    <button
      type="button"
      data-testid={`no-active-thread-project-row-${item.project.id}`}
      className={cn(
        "group/project-row flex w-full flex-col gap-3 rounded-2xl px-4 py-3 text-left transition-colors hover:bg-accent/12 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
        PROJECT_TABLE_GRID_CLASS_NAME,
        "md:grid md:items-center md:gap-4",
      )}
      onClick={onClick}
    >
      <div className="flex min-w-0 items-center gap-3">
        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-2xl bg-accent/35">
          <ProjectFavicon project={item.project} className="size-4 rounded-sm" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-foreground">{item.project.title}</p>
          <p className="truncate text-xs text-muted-foreground md:hidden">
            {item.project.workspaceRoot}
          </p>
        </div>
      </div>
      <p className="hidden min-w-0 truncate text-sm text-muted-foreground md:block">
        {item.project.workspaceRoot}
      </p>
      <div className="flex shrink-0 items-center justify-between gap-3 md:justify-end">
        <span className="text-ui-xs text-muted-foreground/68">
          {item.latestThread
            ? formatRelativeTimeLabel(getThreadTimestamp(item.latestThread), messages)
            : gt`No threads yet`}
        </span>
        <ChevronRightIcon className="size-3 shrink-0 fill-current text-muted-foreground/46" />
      </div>
    </button>
  );
}

export function NoActiveThreadState() {
  const gt = useGT();
  const navigate = useNavigate();
  const projects = useProjects();
  const threads = useVisibleThreadShells();
  const projectOrder = useUiStateStore((store) => store.projectOrder);
  const sidebarProjectSortOrder = useClientSettings((settings) => settings.sidebarProjectSortOrder);
  const sidebarThreadSortOrder = useClientSettings((settings) => settings.sidebarThreadSortOrder);
  const { handleNewThread } = useHandleNewThread();

  const variant = resolveNoActiveThreadStateVariant({ projects, threads });
  const recentThreadItems = getNoActiveThreadRecentThreadItems({
    projects,
    threads,
    sortOrder: sidebarThreadSortOrder,
  });
  const projectItems = getNoActiveThreadProjectItems({
    projects,
    threads,
    projectOrder,
    projectSortOrder: sidebarProjectSortOrder,
    threadSortOrder: sidebarThreadSortOrder,
  });
  const singleProject = projects.length === 1 ? (projects[0] ?? null) : null;

  const openThread = async (thread: Pick<SidebarThreadSummary, "environmentId" | "id">) => {
    await navigate({
      to: "/$environmentId/$threadId",
      params: buildThreadRouteParams(scopeThreadRef(thread.environmentId, thread.id)),
    });
  };
  const handleProjectRowClick = async (item: {
    project: Project;
    latestThread: SidebarThreadSummary | null;
  }) => {
    if (item.latestThread) {
      await openThread(item.latestThread);
      return;
    }
    await handleNewThread(scopeProjectRef(item.project.environmentId, item.project.id));
  };
  const handleSingleProjectNewThread = async () => {
    if (!singleProject) {
      return;
    }
    await handleNewThread(scopeProjectRef(singleProject.environmentId, singleProject.id));
  };
  const actions =
    variant === "no-projects"
      ? [
          {
            title: gt`Add project`,
            description: gt`Browse for a repo and create your first thread.`,
            icon: <AddProjectIcon className="size-5 fill-current" />,
            testId: "no-active-thread-action-add-project",
            onClick: () => openCommandPalette({ open: "add-project" }),
          },
          {
            title: gt`Search`,
            description: gt`Open commands, projects, and threads from one place.`,
            icon: <SearchIcon className="size-5 fill-current" />,
            testId: "no-active-thread-action-search",
            onClick: () => openCommandPalette(),
          },
          {
            title: gt`Open settings`,
            description: gt`Adjust defaults, keybindings, and local app behavior.`,
            icon: <SettingsHexIcon className="size-5 text-current" />,
            testId: "no-active-thread-action-settings",
            onClick: () => {
              void navigate({ to: "/settings" });
            },
          },
        ]
      : [
          {
            title: singleProject
              ? gt`New thread in ${{ project: singleProject.title }}`
              : gt`New thread in...`,
            description: singleProject
              ? gt`Create a fresh thread in this project.`
              : gt`Create a fresh thread in any project.`,
            icon: <NewThreadIcon className="size-5 fill-current" />,
            testId: "no-active-thread-action-new-thread",
            onClick: () => {
              if (singleProject) {
                void handleSingleProjectNewThread();
                return;
              }
              openCommandPalette({ open: "new-thread-in" });
            },
          },
          {
            title: gt`Search`,
            description: gt`Jump straight to a project or thread.`,
            icon: <SearchIcon className="size-5 fill-current" />,
            testId: "no-active-thread-action-search",
            onClick: () => openCommandPalette(),
          },
          {
            title: gt`Add project`,
            description: gt`Bring in a project into the workspace.`,
            icon: <AddProjectIcon className="size-5 fill-current" />,
            testId: "no-active-thread-action-add-project",
            onClick: () => openCommandPalette({ open: "add-project" }),
          },
        ];

  return (
    <SidebarInset className="h-dvh min-h-0 overflow-hidden overscroll-y-none md:h-auto">
      <header
        className={cn(
          "workspace-topbar bg-background px-3 sm:px-5 md:bg-transparent md:pl-0 [--workspace-topbar-height:40px]",
          isElectron && "drag-region [--workspace-topbar-height:39px]",
        )}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2 wco:pr-(--workspace-native-controls-inset)">
          <SidebarTrigger className="size-7 shrink-0 md:hidden" />
          <DesktopSidebarReopenButton className="md:ml-0" />
          <WorkspaceHeaderTitle
            icon={<HouseIcon className="size-3.5 shrink-0 opacity-50" aria-hidden />}
            aria-label={gt`Open command palette`}
            aria-haspopup="dialog"
            onClick={() => openCommandPalette()}
          >
            {gt({ context: "the home screen" })`Home`}
          </WorkspaceHeaderTitle>
        </div>
      </header>

      <SidebarInsetCard className="overflow-x-hidden">
        <div
          className="scrollbar-gutter-both min-h-0 flex-1 overflow-y-auto"
          data-testid="no-active-thread-state"
        >
          <div className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-6 py-8 sm:px-8 sm:py-10 lg:px-10 lg:py-14">
            <section className="flex items-start">
              <div className="inline-flex size-12 items-center justify-center text-foreground sm:size-14">
                <LogomarkForma className="size-14" aria-hidden="true" />
              </div>
            </section>

            <section className="grid auto-rows-fr gap-4 md:grid-cols-3">
              {actions.map((action) => (
                <ActionCard key={action.testId} {...action} />
              ))}
            </section>

            {variant === "recent-threads" ? (
              <section className="space-y-3">
                <div className={SECTION_HEADING_CLASS_NAME}>
                  <T>Recent threads</T>
                </div>
                <div className={LIST_TABLE_SHELL_CLASS_NAME}>
                  <div
                    className={cn(
                      LIST_TABLE_HEADER_ROW_CLASS_NAME,
                      RECENT_THREAD_TABLE_GRID_CLASS_NAME,
                    )}
                  >
                    <div
                      data-testid="no-active-thread-recent-threads-header-thread"
                      className={LIST_TABLE_HEADER_CELL_CLASS_NAME}
                    >
                      <T>Thread</T>
                    </div>
                    <div
                      data-testid="no-active-thread-recent-threads-header-actions"
                      className={`${LIST_TABLE_HEADER_CELL_CLASS_NAME} text-center`}
                    >
                      {gt({ context: "column heading for the open-thread action" })`Open`}
                    </div>
                  </div>
                  <div className={LIST_TABLE_INNER_CLASS_NAME}>
                    {recentThreadItems.map((item, index) => (
                      <div key={`${item.thread.environmentId}:${item.thread.id}`}>
                        {index > 0 ? <div className="mx-4 h-px bg-border/45" /> : null}
                        <ThreadListRow item={item} onOpen={() => void openThread(item.thread)} />
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            ) : null}

            {variant === "projects-no-threads" ? (
              <section className="space-y-3">
                <div className={SECTION_HEADING_CLASS_NAME}>
                  <T>Projects</T>
                </div>
                <div className={LIST_TABLE_SHELL_CLASS_NAME}>
                  <div
                    className={cn(LIST_TABLE_HEADER_ROW_CLASS_NAME, PROJECT_TABLE_GRID_CLASS_NAME)}
                  >
                    <div className={LIST_TABLE_HEADER_CELL_CLASS_NAME}>
                      <T>Project</T>
                    </div>
                    <div className={LIST_TABLE_HEADER_CELL_CLASS_NAME}>
                      <T>Path</T>
                    </div>
                    <div className={`${LIST_TABLE_HEADER_CELL_CLASS_NAME} text-right`}>
                      <T>Recent</T>
                    </div>
                  </div>
                  <div className={LIST_TABLE_INNER_CLASS_NAME}>
                    {projectItems.map((item, index) => (
                      <div key={`${item.project.environmentId}:${item.project.id}`}>
                        {index > 0 ? <div className="mx-4 h-px bg-border/45" /> : null}
                        <ProjectListRow
                          item={item}
                          onClick={() => void handleProjectRowClick(item)}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            ) : null}
          </div>
        </div>
      </SidebarInsetCard>
    </SidebarInset>
  );
}
