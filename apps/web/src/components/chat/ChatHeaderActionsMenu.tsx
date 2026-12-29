import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import type { EditorId } from "@t3tools/contracts/editor";
import type { ResolvedKeybindingsConfig } from "@t3tools/contracts/keybindings";
import type { ProjectScript } from "@t3tools/contracts/project";
import { T, useGT } from "gt-react";
import { FileDownIcon, FolderClosedIcon, GitForkIcon, HashIcon, Trash2Icon } from "lucide-react";
import type { ComponentProps, RefObject } from "react";
import { IconEllipsis as EllipsisIcon } from "symbols-react";

import type { DraftId } from "~/composerDraftStore";
import { useT3ProjectFileState } from "~/hooks/useT3ProjectFileScripts";
import { shortcutLabelForCommand } from "~/keybindings";

import GitActionsControl, { type GitActionsControlHandle } from "../GitActionsControl";
import { HeaderIconActionButton } from "../HeaderIconActionButton";
import { MessageCopyIcon, SidebarArchiveIcon } from "../icons/custom";
import ProjectScriptsControl, { type ProjectScriptActionResult } from "../ProjectScriptsControl";
import {
  Menu,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuPopup,
  MenuSeparator,
  MenuTrigger,
} from "../ui/menu";
import { OpenInMenuItems } from "./OpenInPicker";

interface ChatHeaderActionsMenuProps {
  routeKind: "server" | "draft";
  activeThreadEnvironmentId: EnvironmentId;
  activeThreadId: ThreadId;
  draftId?: DraftId;
  activeProjectCwd: string | null;
  /** Names the folder in the commit dialog; defaults to the git folder's own name. */
  activeProjectName?: string | undefined;
  openInCwd: string | null;
  activeProjectScripts: ReadonlyArray<ProjectScript> | undefined;
  preferredScriptId: string | null;
  keybindings: ResolvedKeybindingsConfig;
  gitActionsRef?: RefObject<GitActionsControlHandle | null> | undefined;
  availableEditors: ReadonlyArray<EditorId>;
  gitCwd: string | null;
  workspaceRoot: string | null;
  showOpenIn: boolean;
  onRunProjectScript: (script: ProjectScript) => void;
  onAddProjectScript: ComponentProps<typeof ProjectScriptsControl>["onAddScript"];
  onUpdateProjectScript: ComponentProps<typeof ProjectScriptsControl>["onUpdateScript"];
  onDeleteProjectScript: (scriptId: string) => Promise<ProjectScriptActionResult>;
  onExportThread?: (() => void) | undefined;
  onCopyThreadAsMarkdown?: (() => void) | undefined;
  onCopyWorkspacePath?: (() => void) | undefined;
  onCopyThreadId?: (() => void) | undefined;
  onForkThread?: (() => void) | undefined;
  onArchiveThread?: (() => void) | undefined;
  onDeleteThread?: (() => void) | undefined;
}

export function resolveChatHeaderActionVisibility(input: {
  routeKind: "server" | "draft";
  hasProjectActions: boolean;
  hasOpenInCwd: boolean;
  showOpenIn: boolean;
  hasGitCwd: boolean;
  hasWorkspaceRoot: boolean;
}) {
  const hasOpenInActions = input.showOpenIn && input.hasOpenInCwd;
  const hasWorkspaceActions = input.hasProjectActions || hasOpenInActions || input.hasGitCwd;
  return {
    hasOpenInActions,
    hasWorkspaceActions,
    showDurableThreadActions: input.routeKind === "server",
    showWorkspacePath: input.hasWorkspaceRoot,
  } as const;
}

export function ChatHeaderActionsMenu({
  routeKind,
  activeThreadEnvironmentId,
  activeThreadId,
  draftId,
  activeProjectCwd,
  activeProjectName,
  openInCwd,
  activeProjectScripts,
  preferredScriptId,
  keybindings,
  gitActionsRef,
  availableEditors,
  gitCwd,
  workspaceRoot,
  showOpenIn,
  onRunProjectScript,
  onAddProjectScript,
  onUpdateProjectScript,
  onDeleteProjectScript,
  onExportThread,
  onCopyThreadAsMarkdown,
  onCopyWorkspacePath,
  onCopyThreadId,
  onForkThread,
  onArchiveThread,
  onDeleteThread,
}: ChatHeaderActionsMenuProps) {
  const activeThreadRef = scopeThreadRef(activeThreadEnvironmentId, activeThreadId);
  const gt = useGT();
  const t3File = useT3ProjectFileState(
    activeThreadEnvironmentId,
    activeProjectScripts ? activeProjectCwd : null,
  );
  const hasProjectActions = activeProjectScripts !== undefined;
  const hasGitActions = gitCwd !== null;
  const visibility = resolveChatHeaderActionVisibility({
    routeKind,
    hasProjectActions,
    hasOpenInCwd: openInCwd !== null,
    showOpenIn,
    hasGitCwd: hasGitActions,
    hasWorkspaceRoot: workspaceRoot !== null,
  });
  const { hasOpenInActions, hasWorkspaceActions } = visibility;
  const hasDurableThreadActions =
    routeKind === "server" &&
    Boolean(
      onExportThread ||
      onCopyThreadAsMarkdown ||
      onCopyThreadId ||
      onForkThread ||
      onArchiveThread ||
      onDeleteThread,
    );
  const hasThreadActions = hasDurableThreadActions || Boolean(workspaceRoot && onCopyWorkspacePath);

  return (
    <Menu
      onOpenChange={(open) => {
        // The git items and the t3.json imports read snapshots; refresh both on open.
        if (!open) return;
        gitActionsRef?.current?.refreshStatus();
        t3File.refresh();
      }}
    >
      <MenuTrigger
        render={<HeaderIconActionButton aria-label={gt`More actions`} title={gt`More actions`} />}
      >
        <EllipsisIcon className="size-3 rotate-90" aria-hidden />
      </MenuTrigger>
      <MenuPopup align="end" className="min-w-56 max-w-[calc(100vw-1rem)]" keepMounted>
        {hasWorkspaceActions ? (
          <MenuGroup>
            <MenuGroupLabel>
              <T>Workspace</T>
            </MenuGroupLabel>
            {hasProjectActions ? (
              <ProjectScriptsControl
                renderMode="menu-items"
                scripts={activeProjectScripts}
                fileScripts={t3File.scripts}
                environmentId={activeThreadEnvironmentId}
                preferredScriptId={preferredScriptId}
                onRunScript={onRunProjectScript}
                onAddScript={onAddProjectScript}
                onUpdateScript={onUpdateProjectScript}
                onDeleteScript={onDeleteProjectScript}
              />
            ) : null}
            {hasProjectActions && (hasOpenInActions || hasGitActions) ? <MenuSeparator /> : null}
            {hasOpenInActions ? (
              <OpenInMenuItems
                environmentId={activeThreadEnvironmentId}
                openFavoriteEditorShortcutLabel={shortcutLabelForCommand(
                  keybindings,
                  "editor.openFavorite",
                )}
                availableEditors={availableEditors}
                openInCwd={openInCwd}
              />
            ) : null}
            {hasOpenInActions && hasGitActions ? <MenuSeparator /> : null}
            {hasGitActions ? (
              <GitActionsControl
                ref={gitActionsRef}
                renderMode="menu-items"
                gitCwd={gitCwd}
                name={activeProjectName ?? gitCwd.split(/[\\/]/).findLast(Boolean) ?? ""}
                activeThreadRef={activeThreadRef}
                keybindings={keybindings}
                {...(draftId ? { draftId } : {})}
              />
            ) : null}
          </MenuGroup>
        ) : null}

        {hasWorkspaceActions && hasThreadActions ? <MenuSeparator /> : null}
        {hasThreadActions ? (
          <MenuGroup>
            <MenuGroupLabel>
              <T>Thread</T>
            </MenuGroupLabel>
            {routeKind === "server" && onExportThread ? (
              <MenuItem onClick={onExportThread}>
                <FileDownIcon />
                <T>Export as Markdown</T>
              </MenuItem>
            ) : null}
            {routeKind === "server" && onCopyThreadAsMarkdown ? (
              <MenuItem onClick={onCopyThreadAsMarkdown}>
                <MessageCopyIcon />
                <T>Copy thread as Markdown</T>
              </MenuItem>
            ) : null}
            {workspaceRoot && onCopyWorkspacePath ? (
              <MenuItem onClick={onCopyWorkspacePath}>
                <FolderClosedIcon />
                <T>Copy workspace path</T>
              </MenuItem>
            ) : null}
            {routeKind === "server" && onCopyThreadId ? (
              <MenuItem onClick={onCopyThreadId}>
                <HashIcon />
                <T>Copy thread ID</T>
              </MenuItem>
            ) : null}
            {routeKind === "server" && onForkThread ? (
              <MenuItem onClick={onForkThread}>
                <GitForkIcon />
                <T>Fork thread</T>
              </MenuItem>
            ) : null}
            {routeKind === "server" && onArchiveThread ? (
              <MenuItem onClick={onArchiveThread}>
                <SidebarArchiveIcon />
                <T>Archive</T>
              </MenuItem>
            ) : null}
            {routeKind === "server" && onDeleteThread ? (
              <>
                <MenuSeparator />
                <MenuItem variant="destructive" onClick={onDeleteThread}>
                  <Trash2Icon />
                  <T>Delete</T>
                </MenuItem>
              </>
            ) : null}
          </MenuGroup>
        ) : null}
      </MenuPopup>
    </Menu>
  );
}
