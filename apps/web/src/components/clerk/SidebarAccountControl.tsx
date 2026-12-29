import { useAtomValue } from "@effect/atom-react";
import { UserButton, useUser } from "@clerk/react";
import { useNavigate } from "@tanstack/react-router";
import { T, msg, useGT, useMessages } from "gt-react";
import { CloudIcon, GiftIcon, LogInIcon, SmartphoneIcon, UserRoundIcon } from "lucide-react";
import { useRef, type ComponentType } from "react";

import { hasCloudPublicConfig, resolveCloudPublicConfigState } from "../../cloud/publicConfig";
import { useCloudLinkController } from "../../cloud/useCloudLinkController";
import { useHiddenNavigationEntries } from "../../hooks/useHiddenNavigationEntries";
import {
  useIssuesSupported,
  usePrimaryEnvironmentId,
  usePullRequestsSupported,
} from "../../state/environments";
import { hasMcpFailuresAtom } from "../../state/presentation";
import { useWrappedUnopened } from "../../state/wrappedNotice";
import { cn } from "../../lib/utils";
import {
  IconArrowTriangleheadPull as PullRequestIcon,
  IconCircleLefthalfFilledRighthalfStripedHorizontalInverse as ContrastIcon,
  IconEllipsis as EllipsisIcon,
} from "symbols-react";

import { useTheme } from "../../hooks/useTheme";
import type { ThemeMode } from "../../theme";
import {
  LightModeIcon as SunIcon,
  SystemModeIcon as DisplayIcon,
  NightModeIcon as MoonIcon,
  SettingsHexIcon,
  UsageChartIcon as UsageIcon,
} from "../icons/custom";
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuSub,
  MenuSubPopup,
  MenuSubTrigger,
  MenuTrigger,
} from "../ui/menu";
import { readIssueListPreferences } from "../issue/issueListPreferences";
import { IssueGlyph } from "../issue/issuePresentation";
import { readPullRequestListPreferences } from "../pullRequest/pullRequestListPreferences";
import { SidebarMenuButton, useSidebarMobile } from "../ui/sidebar";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../ui/tooltip";
import { MobileClientsUserProfilePage } from "./MobileClientsUserProfilePage";
import {
  CLERK_UNAVAILABLE_HINT,
  resolveT3ConnectSidebarPresentation,
  type T3ConnectSidebarStatusTone,
} from "./T3ConnectSidebarControl.logic";
import { useT3ConnectAuthPrompt } from "./useT3ConnectAuthPrompt";
import { useT3ConnectClerkAvailability } from "./useT3ConnectClerkAvailability";

const THEME_MODE_LABELS: Record<ThemeMode, string> = {
  system: msg("System"),
  light: msg("Light"),
  dark: msg("Dark"),
  highContrast: msg("High Contrast"),
};

const THEME_MODE_ICONS = {
  system: DisplayIcon,
  light: SunIcon,
  dark: MoonIcon,
  highContrast: ContrastIcon,
} as const satisfies Record<ThemeMode, ComponentType<{ className?: string }>>;

const THEME_MODES: readonly ThemeMode[] = ["system", "light", "dark", "highContrast"];

function isThemeMode(value: unknown): value is ThemeMode {
  return value === "system" || value === "light" || value === "dark" || value === "highContrast";
}

const STATUS_DOT_CLASSNAME: Record<T3ConnectSidebarStatusTone, string> = {
  error: "bg-destructive",
  muted: "bg-muted-foreground/45",
  pending: "bg-amber-500",
  success: "bg-emerald-500",
};

type SidebarAccountVariant = "v1" | "v2";

interface SidebarAccountInfo {
  readonly name: string;
  readonly email: string | null;
}

interface SidebarConnectStatus {
  readonly label: string;
  readonly tone: T3ConnectSidebarStatusTone;
  readonly hint: string | null;
  readonly disabled?: boolean;
}

/**
 * Bottom-of-sidebar account row: the Clerk profile button plus name on the
 * left with an always-visible T3 Connect status dot on the avatar corner, and
 * an icon on the right whose menu carries T3 Connect, Settings, and (signed
 * out) a sign-in action.
 */
export function SidebarAccountControl({ variant }: { readonly variant: SidebarAccountVariant }) {
  const gt = useGT();
  const configState = resolveCloudPublicConfigState();
  if (!configState.configured) {
    const diagnostic = import.meta.env.DEV
      ? gt`Missing ${{ keys: configState.missingKeys.join(", ") }}`
      : gt`See build diagnostics`;
    return (
      <SidebarAccountRow
        account={null}
        connect={{ disabled: true, hint: diagnostic, label: gt`Unavailable`, tone: "muted" }}
        onSignIn={null}
        variant={variant}
      />
    );
  }
  // main.tsx mounts the Clerk shell only when hasCloudPublicConfig() holds (a production key
  // does not serve a browser on localhost), and Clerk's hooks throw outside that shell.
  if (!hasCloudPublicConfig()) {
    return (
      <SidebarAccountRow
        account={null}
        connect={{
          disabled: true,
          hint: CLERK_UNAVAILABLE_HINT,
          label: gt`Unavailable`,
          tone: "muted",
        }}
        onSignIn={null}
        variant={variant}
      />
    );
  }
  return <ConfiguredSidebarAccountControl variant={variant} />;
}

function ConfiguredSidebarAccountControl({ variant }: { readonly variant: SidebarAccountVariant }) {
  const gt = useGT();
  const availability = useT3ConnectClerkAvailability();
  const { user } = useUser();
  const { openAuthPrompt } = useT3ConnectAuthPrompt();
  const primaryEnvironmentId = usePrimaryEnvironmentId();
  const { linkState, managedTunnelActive, publishAgentActivity, operationError } =
    useCloudLinkController(primaryEnvironmentId);

  const error = operationError ?? linkState.error;
  const presentation = resolveT3ConnectSidebarPresentation({
    error,
    isPending: linkState.isPending,
    managedTunnelActive,
    publishAgentActivity,
  });

  const email = user?.primaryEmailAddress?.emailAddress ?? null;
  const account: SidebarAccountInfo | null =
    availability === "signed-in"
      ? { email, name: user?.fullName ?? user?.username ?? email ?? gt`Account` }
      : null;

  return (
    <SidebarAccountRow
      account={account}
      connect={{
        hint: error ?? (availability === "unavailable" ? CLERK_UNAVAILABLE_HINT : null),
        label: presentation.label,
        tone: presentation.tone,
      }}
      onSignIn={availability === "signed-out" ? openAuthPrompt : null}
      variant={variant}
    />
  );
}

function SidebarAccountStatusDot({ tone }: { readonly tone: T3ConnectSidebarStatusTone }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute -right-px -bottom-px size-2 rounded-full ring-2 ring-sidebar",
        STATUS_DOT_CLASSNAME[tone],
      )}
      data-testid="sidebar-account-status-dot"
    />
  );
}

function SidebarThemeSubmenu() {
  const { themeSettings, setThemeMode } = useTheme();
  const m = useMessages();
  const ActiveThemeIcon = THEME_MODE_ICONS[themeSettings.mode];

  return (
    <MenuSub>
      <MenuSubTrigger data-testid="sidebar-theme-submenu-trigger">
        <ActiveThemeIcon className="size-3.5 shrink-0 fill-current opacity-60" />
        <T>Theme</T>
        <span className="ms-auto truncate text-muted-foreground text-xs">
          {m(THEME_MODE_LABELS[themeSettings.mode])}
        </span>
      </MenuSubTrigger>
      <MenuSubPopup className="w-44">
        <MenuRadioGroup
          value={themeSettings.mode}
          onValueChange={(value) => {
            if (isThemeMode(value)) {
              setThemeMode(value);
            }
          }}
        >
          {THEME_MODES.map((mode) => {
            const Icon = THEME_MODE_ICONS[mode];
            return (
              <MenuRadioItem key={mode} value={mode} closeOnClick>
                <span className="flex items-center gap-2">
                  <Icon className="size-3.5 shrink-0 fill-current opacity-60" />
                  {m(THEME_MODE_LABELS[mode])}
                </span>
              </MenuRadioItem>
            );
          })}
        </MenuRadioGroup>
      </MenuSubPopup>
    </MenuSub>
  );
}

function SidebarAccountRow({
  account,
  connect,
  onSignIn,
  variant,
}: {
  readonly account: SidebarAccountInfo | null;
  readonly connect: SidebarConnectStatus;
  readonly onSignIn: (() => void) | null;
  readonly variant: SidebarAccountVariant;
}) {
  const navigate = useNavigate();
  const gt = useGT();
  const { isMobile, setOpenMobile } = useSidebarMobile();
  const pullRequestsSupported = usePullRequestsSupported();
  const issuesSupported = useIssuesSupported();
  const [hiddenEntries] = useHiddenNavigationEntries();
  const hasMcpFailures = useAtomValue(hasMcpFailuresAtom);
  const isWrappedUnopened = useWrappedUnopened();
  const closeMobileSidebar = () => {
    if (isMobile) {
      setOpenMobile(false);
    }
  };
  const handlePullRequestsClick = () => {
    closeMobileSidebar();
    void navigate({ to: "/pull-requests", search: readPullRequestListPreferences() });
  };
  const handleIssuesClick = () => {
    closeMobileSidebar();
    void navigate({ to: "/issues", search: readIssueListPreferences() });
  };
  const handleUsageClick = () => {
    closeMobileSidebar();
    void navigate({ to: "/usage" });
  };
  const handleWrappedClick = () => {
    closeMobileSidebar();
    void navigate({ to: "/wrapped" });
  };
  const profileRef = useRef<HTMLDivElement>(null);

  const navigateTo = (to: "/settings" | "/settings/connections") => {
    closeMobileSidebar();
    void navigate({ to });
  };

  // Clicking the name/email area toggles the Clerk menu just like the avatar.
  const forwardToClerkTrigger = (event: React.MouseEvent) => {
    const trigger = profileRef.current?.querySelector<HTMLButtonElement>(
      "button.cl-userButtonTrigger",
    );
    if (trigger && !trigger.contains(event.target as Node)) {
      trigger.click();
    }
  };

  const statusTitle = connect.hint ?? gt`T3 Connect: ${{ status: connect.label }}`;

  return (
    <div className="flex items-center justify-between gap-1" data-testid="sidebar-account-row">
      {account ? (
        <Tooltip>
          <TooltipTrigger
            render={
              <div
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg p-1 [-webkit-app-region:no-drag] hover:bg-sidebar-row-hover"
                data-testid="sidebar-account-profile"
                onClick={forwardToClerkTrigger}
                ref={profileRef}
              />
            }
          >
            <span className="relative inline-flex shrink-0">
              <UserButton
                appearance={{
                  elements: {
                    avatarBox: "size-7",
                    userButtonTrigger: "rounded-full",
                  },
                }}
              >
                <UserButton.UserProfilePage
                  label={gt`Mobile clients`}
                  labelIcon={<SmartphoneIcon className="size-4" />}
                  url="mobile-clients"
                >
                  <MobileClientsUserProfilePage />
                </UserButton.UserProfilePage>
              </UserButton>
              <SidebarAccountStatusDot tone={connect.tone} />
            </span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate font-medium text-sidebar-foreground/90 text-xs">
                {account.name}
              </span>
              {account.email && account.email !== account.name ? (
                <span className="block truncate text-muted-foreground text-ui-2xs">
                  {account.email}
                </span>
              ) : null}
            </span>
          </TooltipTrigger>
          <TooltipPopup side="top">{statusTitle}</TooltipPopup>
        </Tooltip>
      ) : (
        <Tooltip>
          <TooltipTrigger
            render={
              <button
                className={cn(
                  "flex min-w-0 flex-1 items-center gap-2 rounded-lg p-1 text-left",
                  onSignIn
                    ? "cursor-pointer hover:bg-sidebar-row-hover"
                    : "cursor-default opacity-70",
                )}
                data-testid="sidebar-account-sign-in"
                disabled={!onSignIn}
                onClick={onSignIn ?? undefined}
                type="button"
              />
            }
          >
            <span className="relative inline-flex shrink-0">
              <span className="flex size-7 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <UserRoundIcon className="size-4" />
              </span>
              <SidebarAccountStatusDot tone={connect.tone} />
            </span>
            <span className="min-w-0 truncate text-muted-foreground text-xs">
              {onSignIn ? gt`Sign in` : gt`Not signed in`}
            </span>
          </TooltipTrigger>
          <TooltipPopup side="top">{statusTitle}</TooltipPopup>
        </Tooltip>
      )}
      <Menu>
        <MenuTrigger
          render={
            <SidebarMenuButton
              aria-label={gt`Connect and settings`}
              className={cn("shrink-0", variant === "v1" ? "size-7" : "size-8")}
              data-testid="sidebar-connect-settings-trigger"
              size="icon"
              variant={variant === "v1" ? "menu-trigger-accent" : "menu-trigger"}
              title={statusTitle}
            />
          }
        >
          <EllipsisIcon className="size-3 rotate-90 fill-current" />
          {/* The menu hides the entries upstream marks in its footer row, so the dot moves here. */}
          {hasMcpFailures || isWrappedUnopened ? (
            <span
              aria-hidden="true"
              className={cn(
                "absolute top-1 right-1 size-2 rounded-full ring-2 ring-sidebar",
                hasMcpFailures ? "bg-warning" : "bg-primary",
              )}
            />
          ) : null}
        </MenuTrigger>
        <MenuPopup align="end" className="w-56" side="top" sideOffset={6}>
          <MenuItem
            data-testid="sidebar-account-t3-connect"
            disabled={connect.disabled}
            onClick={connect.disabled ? undefined : () => navigateTo("/settings/connections")}
            title={connect.hint ?? undefined}
          >
            <CloudIcon />
            <span className="min-w-0 flex-1 truncate">T3 Connect</span>
            <span className="flex shrink-0 items-center gap-1.5 text-muted-foreground text-xs">
              <span
                aria-hidden="true"
                className={cn("size-1.5 shrink-0 rounded-full", STATUS_DOT_CLASSNAME[connect.tone])}
              />
              {connect.label}
            </span>
          </MenuItem>
          {pullRequestsSupported && !hiddenEntries.includes("pullRequests") ? (
            <MenuItem onClick={handlePullRequestsClick}>
              <PullRequestIcon className="fill-current" />
              <T>Pull Requests</T>
            </MenuItem>
          ) : null}
          {issuesSupported && !hiddenEntries.includes("issues") ? (
            <MenuItem onClick={handleIssuesClick}>
              <IssueGlyph.issue />
              {gt({ context: "sidebar link to the list of issues" })`Issues`}
            </MenuItem>
          ) : null}
          {!hiddenEntries.includes("usage") ? (
            <MenuItem onClick={handleUsageClick}>
              <UsageIcon className="fill-current" />
              <T>Usage</T>
            </MenuItem>
          ) : null}
          <MenuItem onClick={handleWrappedClick}>
            <GiftIcon />
            <span className="min-w-0 flex-1 truncate">
              <T>Wrapped 2026</T>
            </span>
            {isWrappedUnopened ? (
              <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-primary" />
            ) : null}
          </MenuItem>
          <MenuSeparator className="-mx-1" />
          <SidebarThemeSubmenu />
          <MenuItem onClick={() => navigateTo("/settings")}>
            <SettingsHexIcon />
            <span className="min-w-0 flex-1 truncate">
              <T>Settings</T>
            </span>
            {hasMcpFailures ? (
              <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-warning" />
            ) : null}
          </MenuItem>
          {onSignIn ? (
            <>
              <MenuSeparator className="-mx-1" />
              <MenuItem data-testid="t3-connect-sign-in" onClick={onSignIn}>
                <LogInIcon />
                <T>Sign in to T3 Connect</T>
              </MenuItem>
            </>
          ) : null}
        </MenuPopup>
      </Menu>
    </div>
  );
}
