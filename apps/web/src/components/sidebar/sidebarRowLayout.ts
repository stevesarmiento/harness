import {
  isDefaultSidebarRowLayout as isDefaultLayout,
  resolveSidebarRowLayout as resolveLayout,
  storedSidebarRowLayout as storedLayout,
  type SidebarRowLayout,
  type SidebarRowToken,
  type StoredSidebarRowLayout,
} from "@t3tools/client-runtime/thread-row-layout";
import type { DefaultStoredSidebarRowLayout } from "@t3tools/shared/sidebarRowLayout";

export * from "@t3tools/client-runtime/thread-row-layout";

// Fork: Forma's stock row is one compact line; project, environment, branch and provider stay
// in the hover card. These exports shadow the shared ones, so the sidebar and the layout
// editor agree on the default.
const FORMA_DEFAULT_STORED_LAYOUT: DefaultStoredSidebarRowLayout = {
  top: ["title", "terminals", "subagents", "pullRequest", "issues", "time"],
  middle: [],
  bottom: [],
  hidden: ["projectIcon", "projectName", "environment:wide", "branch:wide", "agents"],
};

export function resolveSidebarRowLayout(stored: StoredSidebarRowLayout): SidebarRowLayout {
  return resolveLayout(stored, FORMA_DEFAULT_STORED_LAYOUT);
}

export const DEFAULT_SIDEBAR_ROW_LAYOUT = resolveSidebarRowLayout({});

export function isDefaultSidebarRowLayout(layout: SidebarRowLayout) {
  return isDefaultLayout(layout, FORMA_DEFAULT_STORED_LAYOUT);
}

export function storedSidebarRowLayout(layout: SidebarRowLayout): StoredSidebarRowLayout {
  return storedLayout(layout, FORMA_DEFAULT_STORED_LAYOUT);
}

const SHARED_TEXT_CLASS_NAME = "min-w-0 max-w-max basis-0 grow-[100]";

/**
 * Text items split a crowded line evenly and give back what they don't need, so a short branch
 * keeps its full width beside a long project name. Spacers get only what the text leaves over.
 */
export function sidebarRowItemFlexClassName(token: SidebarRowToken, titleStretches: boolean) {
  switch (token.id) {
    case "spacer":
      return "min-w-0 flex-1";
    case "title":
      // A crowded line still leaves the title a few characters.
      return titleStretches
        ? "min-w-12 basis-0 grow-[100]"
        : "min-w-12 max-w-max basis-0 grow-[100]";
    case "projectName":
      return SHARED_TEXT_CLASS_NAME;
    case "branch":
    case "environment":
      return token.form === "compact" ? "shrink-0" : SHARED_TEXT_CLASS_NAME;
    default:
      return "shrink-0";
  }
}
