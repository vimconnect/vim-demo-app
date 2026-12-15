"use client";

import { Fragment, Suspense, useEffect, useMemo, useState, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { initVimSDK, type VimSDK, type AppManifest, type WorkflowEvent, type AppOpenStatus, type ContextKey, type ContextKeyEntityMap, type EventType, type PatientApi } from "@vimconnect/app-sdk";
import { ErrorScreen } from "@/components/ErrorScreen";
import { CapabilityAutoRunner } from "@/components/CapabilityAutoRunner";
import { ReadOnlyBadge } from "@/components/ReadOnlyBadge";
import { CodeBlock } from "@/components/CodeBlock";
import { CollapsibleCard } from "@/components/CollapsibleCard";
import { EventPreviewList } from "@/components/EventPreviewList";
import { DocsLink, readDocsHref, writeDocsHref } from "@/components/DocsLink";
import { DocsView } from "@/components/DocsView";
import { advanceScroll, type ScrollTracker } from "@/lib/hide-on-scroll";
import { ManifestView } from "@/components/ManifestView";
import { GithubIcon, NavTabs, VIEW_TABS_ID, type DemoView } from "@/components/NavTabs";
import { getDeveloperDocsUrl, getEnvironment } from "@/lib/sdk-config";
import { SessionContextPanel } from "@/components/SessionContextPanel";
import {
  DEMO_WORKER_STATE_KEY,
  REFRESH_DEMO_EVENT,
  type DemoWorkerData,
} from "@/lib/worker-demo";
import {
  DEMO_APP_FORK_COMMAND,
  DEMO_APP_REPO_URL,
  REDIRECT_HANDLED_EVENT,
  REDIRECT_REQUEST_STATE_KEY,
  isFreshRedirectRequest,
  type RedirectRequest,
} from "@/lib/welcome-push";
import {
  collectionWritebackEntriesOf,
  sampleValueFor,
  writebackEntriesOf,
  writeModesFor,
  type WriteMode,
} from "@/lib/writeback-samples";
import { sortByFieldOrder } from "@/lib/field-order";
import { DeprecatedTag } from "@/components/DeprecatedTag";
import {
  annotatedLines,
  apiResultAnnotator,
  contextAnnotator,
  fieldDeprecation,
  noteOf,
  workflowEventAnnotator,
} from "@/lib/annotated-json";
import { orderEntityGroups } from "@/lib/panel-layout";
import { Hint, InfoTip } from "@/components/Hint";
import { StatusBanner } from "@/components/StatusBanner";
import { Toggle } from "@/components/Toggle";
import { CountBadge } from "@/components/CountBadge";
import { SectionHeader } from "@/components/SectionHeader";
import { OverviewCard } from "@/components/OverviewCard";
import { Activity, ArrowDownToLine, ArrowUpFromLine, Bell, Cpu, PenLine, Radio, Send } from "lucide-react";
import { formatManifestVersion } from "@/lib/manifest-version-label";
import { DeviceAccessControls } from "@/components/DeviceAccessControls";
import { brandThemeVars } from "@/lib/brand-theme";
import { DEFAULT_ACCOUNT_SETTINGS, parseAccountSettings, readOnlyHint, type AccountSettings } from "@/lib/account-settings";
import { fetchLaunchAccess, type LaunchAccess } from "@/lib/launch-access";
import { InPageSearch } from "@/components/InPageSearch";
import { entityLabel } from "@/lib/entity-label";
import { groupUpdatesByEntity, parseUpdaterValue, setPath, type EntityBatch } from "@/lib/batch-updates";
import { copyText } from "@/lib/clipboard";
import { unavailableReasonText, type CapabilityAction } from "@/lib/updater-availability";
import { BlueprintLoader } from "@/components/BlueprintLoader";
import {
  applyColorScheme,
  followColorScheme,
  resolveAppTheme,
  type AppThemeChoice,
  type ColorScheme,
} from "@/lib/color-scheme";
import { Accordion, AccordionItem, Badge, Button, Card, CopyButton, IconButton, Input, KeyValue, KeyValueList, List, ListRow, Modal, PatientHeader, SegmentedControl, StatusDot, TabPanel, Tooltip, buttonVariants } from "@vim-connect/ui";
import { fetchPatientHeader, needsPatientLookup, openPatientHeader, patientSourceOf, type PatientHeaderData, type PatientSource } from "@/lib/patient-header";

type LogEntry = {
  timestamp: string;
  message: string;
  type: "info" | "success" | "error";
};

type UpdaterInfo = {
  entityType: string;
  fieldPath: string;
  componentId: string;
  value: string;
};

type UpdaterMap = Map<string, Map<string, UpdaterInfo>>;

function newUpdater(entityType: string, fieldPath: string): UpdaterInfo {
  return {
    entityType,
    fieldPath,
    componentId: "",
    value: "",
  };
}

/** `prev` plus an updater for each entry it lacks; existing updaters keep their state. */
function withUpdaters(
  prev: UpdaterMap,
  entries: { entityType: string; fieldPath: string }[],
): UpdaterMap {
  const next: UpdaterMap = new Map(
    Array.from(prev, ([entity, updaters]) => [entity, new Map(updaters)]),
  );
  for (const { entityType, fieldPath } of entries) {
    const key = `${entityType}:${fieldPath}`;
    if (!next.has(entityType)) next.set(entityType, new Map());
    const updaters = next.get(entityType)!;
    if (!updaters.has(key)) updaters.set(key, newUpdater(entityType, fieldPath));
  }
  return next;
}

function ToggleAllLabel({
  label,
  count,
  allOn,
  onToggle,
}: {
  label: string;
  count: number;
  allOn: boolean;
  onToggle: (on: boolean) => void;
}) {
  return (
    <div
      className="demo-card-label"
      style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}
    >
      <span>{label}</span>
      {count > 0 && (
        <Toggle on={allOn} onChange={onToggle} label={`Turn all ${label} ${allOn ? "off" : "on"}`} labelFirst>
          {allOn ? "Turn all off" : "Turn all on"}
        </Toggle>
      )}
    </div>
  );
}

function withoutKey<V>(map: Map<string, V>, key: string): Map<string, V> {
  if (!map.has(key)) return map;
  const next = new Map(map);
  next.delete(key);
  return next;
}

/** The short reason shown on a subscription row the SDK refused. */
function refusalText(err: any): string {
  return err?.code === "PERMISSION_DENIED"
    ? "Not in your app manifest — add it on the EHR tab"
    : (err?.message ?? "Refused by the SDK");
}

type EventPreview = {
  /** Unique per entry: the stable React key for its <details>. */
  key: number;
  id: string;
  timestamp: string;
  type: string;
  data: Record<string, unknown>;
  streamType: "workflow" | "context";
};

type ContextEntityData = ContextKeyEntityMap[ContextKey];

type ContextChange = {
  /** Unique per entry: the stable React key for its <details>. */
  key: number;
  contextKey: string;
  timestamp: string;
  changeType: "opened" | "changed" | "closed";
  previousData: ContextEntityData | undefined;
  currentData: ContextEntityData | undefined;
};

type AppStateLogEntry = {
  timestamp: string;
  isOpen: boolean;
  trigger?: string;
};

type ColorSchemeLogEntry = {
  timestamp: string;
  scheme: ColorScheme;
};

const COLOR_SCHEME_SNIPPET = `const colorScheme = vimSDK.hub.colorScheme;
if (colorScheme) {
  applyTheme(colorScheme.current);
  const unsubscribe = colorScheme.subscribe("change", applyTheme);
}`;

type ErrorDetail = {
  message: string;
  code: string | undefined;
  timestamp: string;
  userAgent: string;
};

/**
 * Context keys we deliberately hide from the demo — TEMPORARY WORKAROUND.
 *
 * These are workflow-only events that our infra currently *also* emits as context
 * variants, even though no EHR implementation populates their entity. Verified
 * against the prod Official Collection (v24):
 *   - order_select:order / order_sign:order — Surescripts orders, workflow-only.
 *   - referral_save:referral — wired only in Practice Fusion, as a bare click on the
 *     send-referral button with zero extractors; it mines no referral data, so the
 *     context variant promises an entity that never arrives.
 * (referral_open:referral is a genuine context event and stays visible.)
 *
 * Kept in sync with CONTEXT_EXCLUDED_EVENT_IDS in the app-sdk type generator, which
 * drops these same keys from the generated SDK types. Remove both once the infra
 * supports workflow-only events and stops emitting the context variants.
 */
const HIDDEN_CONTEXT_KEYS: ReadonlySet<string> = new Set([
  "order_select:order",
  "order_sign:order",
  "referral_save:referral",
]);

/**
 * Main App Page Content - OAuth Callback + Full SDK Demo
 */
function AppPageContent() {
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<"loading" | "connected" | "error">(
    "loading",
  );
  const [error, setError] = useState<ErrorDetail | null>(null);
  const [vimSDK, setVimSDK] = useState<VimSDK | null>(null);
  // Null until the account's settings arrive, and if they never do: writes stay off until they say otherwise.
  const [accountSettings, setAccountSettings] = useState<AccountSettings | null>(null);
  const [settingsFailed, setSettingsFailed] = useState(false);
  const accountId = vimSDK?.sessionContext?.account?.id ?? null;
  useEffect(() => {
    if (!accountId) return;
    let cancelled = false;
    setSettingsFailed(false);
    fetch(`/api/settings/account?accountId=${encodeURIComponent(accountId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        const settings = parseAccountSettings(body);
        if (cancelled) return;
        if (settings) setAccountSettings(settings);
        else setSettingsFailed(true);
      })
      .catch(() => { if (!cancelled) setSettingsFailed(true); });
    return () => { cancelled = true; };
  }, [accountId]);
  // This user's access under the account's role and user rules. Writes stay off until it is known.
  const [launchAccess, setLaunchAccess] = useState<LaunchAccess | "loading" | "failed">("loading");
  const sessionContext = vimSDK?.sessionContext ?? null;
  useEffect(() => {
    if (!sessionContext || !accountId) return;
    let cancelled = false;
    setLaunchAccess("loading");
    void fetchLaunchAccess(accountId, () => sessionContext.getIdToken()).then((result) => { if (!cancelled) setLaunchAccess(result ?? "failed"); });
    return () => { cancelled = true; };
  }, [sessionContext, accountId]);
  const effectiveAccess = typeof launchAccess === "object" ? launchAccess : null;
  const readOnly = accountId !== null && effectiveAccess?.access !== "all";
  const writeOffHint = effectiveAccess ? readOnlyHint(effectiveAccess.reason)
    : launchAccess === "failed" || settingsFailed ? "Couldn't load your clinic's settings, so actions stay off. Reload to try again."
    : "Checking your clinic's settings…";
  // On <body>, where `body.light-mode` redeclares the same tokens; an account on the default color keeps the design system's own look.
  const brandColor = accountSettings && accountSettings.brandColor !== DEFAULT_ACCOUNT_SETTINGS.brandColor ? accountSettings.brandColor : null;
  useEffect(() => {
    if (!brandColor) return;
    const body = document.body;
    const vars = brandThemeVars(brandColor);
    for (const [name, value] of Object.entries(vars)) body.style.setProperty(name, value);
    return () => { for (const name of Object.keys(vars)) body.style.removeProperty(name); };
  }, [brandColor]);
  const topbarRef = useRef<HTMLDivElement | null>(null);
  const [manifest, setManifest] = useState<AppManifest | null>(null);
  // Every view shares this one initialized SDK session and its subscriptions.
  const [view, setView] = useState<DemoView>("main");

  // Activity Log
  const [logEntries, setLogEntries] = useState<LogEntry[]>([]);

  // Event subscriptions
  const [subscribedWorkflowEvents, setSubscribedWorkflowEvents] = useState<
    Set<string>
  >(new Set());
  const [subscribedContexts, setSubscribedContexts] = useState<Set<string>>(
    new Set(),
  );
  const contextUnsubscribeRefs = useRef<Map<string, () => void>>(new Map());
  const workflowUnsubscribeRefs = useRef<Map<string, () => void>>(new Map());
  const previewKeyRef = useRef(0);
  const nextPreviewKey = () => ++previewKeyRef.current;
  // A ref, not only state: a second click in the same render must see the run in progress.
  const updatingAllRef = useRef(false);
  const [updatingAll, setUpdatingAll] = useState(false);
  const [eventPreviews, setEventPreviews] = useState<EventPreview[]>([]);
  const [contextChanges, setContextChanges] = useState<ContextChange[]>([]);

  // Updaters (Write to EHR)
  const [activeUpdaters, setActiveUpdaters] = useState<
    Map<string, Map<string, UpdaterInfo>>
  >(new Map());
  const [detectedComponents, setDetectedComponents] = useState<
    Map<string, Set<string>>
  >(new Map());
  // Collapsible sections state: Read from EHR starts open, every other card closed
  const [workerCollapsed, setWorkerCollapsed] = useState(true);
  const [readCollapsed, setReadCollapsed] = useState(false);
  const [hubControlsCollapsed, setHubControlsCollapsed] = useState(true);
  const [eventPreviewCollapsed, setEventPreviewCollapsed] = useState(false);
  const [apiReadsCollapsed, setApiReadsCollapsed] = useState(true);
  const [activeUpdatersCollapsed, setActiveUpdatersCollapsed] = useState(true);
  const [expandedCards, setExpandedCards] = useState<Set<string>>(new Set());
  const [searchOpen, setSearchOpen] = useState(false);
  const [activityLogCollapsed, setActivityLogCollapsed] = useState(true);
  const isReadCard = (id: string) => id.startsWith("__read:") || id.startsWith("__op:");
  const toggleCard = (id: string) =>
    setExpandedCards((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const readGroupsExpanded = [...expandedCards].some(isReadCard);
  const collapseReadGroups = () =>
    setExpandedCards((prev) => new Set([...prev].filter((id) => !isReadCard(id))));
  // The write mode picked per `${entity}:${field}`; absent means the field's default.
  const [writeModeChoice, setWriteModeChoice] = useState<Record<string, WriteMode>>({});

  // API Writes (SDK ehr.api.*) state
  const [cptEncounterId, setCptEncounterId] = useState("");
  const [cptCode, setCptCode] = useState('[{"code":"77770"},{"code":"01234"}]');
  const [referralWriteId, setReferralWriteId] = useState("");
  const [referralWriteNotes, setReferralWriteNotes] = useState("");

  // API Reads (SDK ehr.api.* getById/search) state.
  // Per-operation search inputs, keyed by `${sdkNamespace}.${sdkMethod}.<field>`
  // where <field> is `query`, `cursor`, `filters.${paramName}`, or `id.${paramName}`
  // for a getById id (optional — empty means resolve from EHR context). Latest
  // response per op, keyed by `${ns}.${method}`.
  const [readOpInputs, setReadOpInputs] = useState<Record<string, string>>({});
  const [readOpResults, setReadOpResults] = useState<Record<string, string>>(
    {},
  );
  const [readOpValues, setReadOpValues] = useState<Record<string, unknown>>({});
  // Per-op "in flight" flag + last-run timestamp, so a repeat Run is visible
  // even when the response is byte-identical to the previous one.
  const [readOpRunning, setReadOpRunning] = useState<Record<string, boolean>>(
    {},
  );
  const [readOpRanAt, setReadOpRanAt] = useState<Record<string, string>>({});

  const [redirectUrl, setRedirectUrl] = useState<string | null>(null);
  // Why the SDK refused a workflow event or context subscription, keyed by event id / context key.
  const [subscriptionRefusals, setSubscriptionRefusals] = useState<Map<string, string>>(new Map());
  // Subscribed context keys whose entity is currently open in the EHR.
  const [openContextKeys, setOpenContextKeys] = useState<Set<string>>(new Set());
  // The patient each open context names, oldest first, for the in-app Patient Header.
  const [patientSources, setPatientSources] = useState<Map<string, PatientSource>>(new Map());
  // Successful getPatient results by patient id; a failed read is retried when the patient reopens.
  const [patientLookups, setPatientLookups] = useState<Map<string, PatientHeaderData>>(new Map());
  const patientLookupsInFlight = useRef<Set<string>>(new Set());
  const [redirectCopy, setRedirectCopy] = useState<{
    target: "command";
    ok: boolean;
  } | null>(null);
  const redirectCopyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyRedirect = (target: "command", text: string) => {
    void copyText(text).then((ok) => {
      setRedirectCopy({ target, ok });
      if (redirectCopyTimerRef.current) clearTimeout(redirectCopyTimerRef.current);
      if (ok) {
        redirectCopyTimerRef.current = setTimeout(() => setRedirectCopy(null), 2000);
      }
    });
  };
  const handledRedirectAtRef = useRef(0);
  const redirectUnsubRef = useRef<(() => void) | null>(null);
  const colorSchemeUnsubRef = useRef<(() => void) | null>(null);

  // Hub Controls state
  const [hubActivationStatus, setHubActivationStatus] = useState<
    "ENABLED" | "LOADING" | "DISABLED"
  >("ENABLED");
  const [tooltipText, setTooltipText] = useState("");
  const [appliedTooltipText, setAppliedTooltipText] = useState("");
  const [notificationBadgeActive, setNotificationBadgeActive] = useState(false);
  const [notificationBadgeCount, setNotificationBadgeCount] = useState(3);
  const [microphoneBadgeActive, setMicrophoneBadgeActive] = useState(false);
  const [cameraBadgeActive, setCameraBadgeActive] = useState(false);
  const [pushNotificationText, setPushNotificationText] = useState(
    "Important update available",
  );
  const [pushNotificationTimeout, setPushNotificationTimeout] = useState(12);
  const [appStateSubscribed, setAppStateSubscribed] = useState(false);
  const [appStateIsOpen, setAppStateIsOpen] = useState<boolean | null>(null);
  const [appStateLog, setAppStateLog] = useState<AppStateLogEntry[]>([]);

  const appStateUnsubRef = useRef<(() => void) | null>(null);
  const [colorSchemeRead, setColorSchemeRead] = useState<ColorSchemeLogEntry | null>(null);
  const [colorSchemeSubscribed, setColorSchemeSubscribed] = useState(false);
  const [colorSchemeLog, setColorSchemeLog] = useState<ColorSchemeLogEntry[]>([]);
  const colorSchemeDemoUnsubRef = useRef<(() => void) | null>(null);
  const [appTheme, setAppTheme] = useState<AppThemeChoice>("hub");
  // Read by the Hub's change listener, which is registered once at init.
  const appThemeRef = useRef<AppThemeChoice>("hub");

  // Worker App round-trip demo (workerState + appEvents)
  const [workerData, setWorkerData] = useState<DemoWorkerData | null>(null);
  const [appEventsSupported, setAppEventsSupported] = useState(false);
  const workerStateUnsubRef = useRef<(() => void) | null>(null);

  // Prevent duplicate initialization
  const initializingRef = useRef(false);
  const initializedRef = useRef(false);
  const subscribedAllRef = useRef(false);
  // A field turned off by the user stays off when the manifest is re-read.
  const seenUpdaterKeysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const unseen = writebackEntriesOf(manifest).filter(
      (e) => !seenUpdaterKeysRef.current.has(`${e.entityType}:${e.fieldPath}`),
    );
    if (unseen.length === 0) return;
    unseen.forEach((e) =>
      seenUpdaterKeysRef.current.add(`${e.entityType}:${e.fieldPath}`),
    );
    setActiveUpdaters((prev) => withUpdaters(prev, unseen));
  }, [manifest]);

  useEffect(() => {
    if (initializedRef.current || initializingRef.current) {
      return;
    }
    initializingRef.current = true;
    initializeApp();
  }, []);

  // Subscribe to every supported workflow event + context by default, once the
  // SDK and manifest are ready. Subscribes directly via the shared helpers and
  // sets the full sets once — we don't loop the stateful toggles here, since
  // each toggle would compute its next set from the same empty snapshot.
  useEffect(() => {
    if (!vimSDK || !manifest || subscribedAllRef.current) return;
    subscribedAllRef.current = true;

    const eventIds: string[] = (manifest.supportedEvents ?? [])
      .map((e: any) => e.id)
      .filter(Boolean);
    const ctxKeys: string[] = (manifest.supportedContexts ?? [])
      .map((c) => c.contextKey)
      // Skip workflow-only events that shouldn't appear as context (see HIDDEN_CONTEXT_KEYS).
      .filter((k) => !HIDDEN_CONTEXT_KEYS.has(k));

    const subscribedEventIds = eventIds.filter((id) => subscribeToWorkflowEvent(id));
    const subscribedCtxKeys = ctxKeys.filter((k) => subscribeToContext(k));

    setSubscribedWorkflowEvents(new Set(subscribedEventIds));
    setSubscribedContexts(new Set(subscribedCtxKeys));
  }, [vimSDK, manifest]);

  const openPatient = useMemo(
    () => openPatientHeader([...patientSources.values()].reverse(), patientLookups),
    [patientSources, patientLookups],
  );
  const openPatientId = openPatient?.id ?? null;
  const openPatientNeedsLookup = !!openPatient && needsPatientLookup(openPatient.fromContext);

  // Fills the header parts the open contexts lack; one getPatient per patient id.
  useEffect(() => {
    if (!vimSDK || !openPatientId || !openPatientNeedsLookup) return;
    if (patientLookups.has(openPatientId) || patientLookupsInFlight.current.has(openPatientId)) return;
    const patientId = openPatientId;
    patientLookupsInFlight.current.add(patientId);
    const api = (vimSDK.ehr.api as { patient?: Pick<PatientApi, "getPatient"> }).patient;
    void fetchPatientHeader(api, patientId)
      .then((header) => {
        if (header) setPatientLookups((prev) => new Map(prev).set(patientId, header));
        else addLog("Patient header: getPatient returned no patient", "error");
      })
      .catch((err: unknown) => {
        addLog(`Patient header: getPatient threw: ${err instanceof Error ? err.message : String(err)}`, "error");
      })
      .finally(() => {
        patientLookupsInFlight.current.delete(patientId);
      });
  }, [vimSDK, openPatientId, openPatientNeedsLookup, patientLookups]);

  function addLog(
    message: string,
    type: "info" | "success" | "error" = "info",
  ) {
    setLogEntries((prev) => [
      {
        timestamp: new Date().toLocaleTimeString(),
        message,
        type,
      },
      ...prev,
    ]);
  }

  async function initializeApp() {
    try {
      if (process.env.NODE_ENV === "development" && searchParams.get("preview") === "1") {
        const { createPreviewSDK } = await import("@/lib/dev-preview-sdk");
        const sdk = createPreviewSDK();
        initializedRef.current = true;
        setVimSDK(sdk);
        setManifest(sdk.ehr.getManifest());
        setStatus("connected");
        return;
      }

      const code = searchParams.get("code");
      const stateParam = searchParams.get("state");

      if (!code || !stateParam) {
        throw new Error("Missing OAuth parameters");
      }

      // Validate CSRF state
      const [launchId, csrfToken] = stateParam.split(":");
      if (!launchId || !csrfToken) {
        throw new Error("Invalid state parameter format");
      }
      const flowKey = `oauth_state_${launchId}`;
      const storedToken = sessionStorage.getItem(flowKey);
      if (csrfToken !== storedToken) {
        throw new Error("CSRF validation failed");
      }
      sessionStorage.removeItem(flowKey);

      initializedRef.current = true;

      // Initialize SDK via workspace import (typed). Build-once, run-anywhere:
      // the core-sdk host is decided at runtime by origin. We only nudge the SDK
      // to the staging host when THIS app is itself running in staging, so the
      // staging deploy actually exercises the workspace SDK. `__overrideEnv` is a
      // runtime-only param (not in the public SDKInitOptions type) — hence the cast.
      const sdk = await initVimSDK({
        debug: true,
        ...(getEnvironment() === "staging" ? { __overrideEnv: "staging" } : {}),
      } as Parameters<typeof initVimSDK>[0] & { __overrideEnv?: "staging" });

      setVimSDK(sdk);
      sdk.hub.setActivationStatus("ENABLED");
      setStatus("connected");
      addLog("SDK initialized successfully", "success");

      // Absent on an extension that predates it; the launch URL's hint, or light, stays.
      const colorScheme = sdk.hub.colorScheme;
      if (colorScheme) {
        if (appThemeRef.current === "hub") followColorScheme(colorScheme.current);
        colorSchemeUnsubRef.current = colorScheme.subscribe("change", (next) => {
          if (appThemeRef.current === "hub") followColorScheme(next);
          addLog(`Hub: colorScheme changed → ${next}`, "info");
        });
        addLog(`Hub colorScheme: ${colorScheme.current}`, "info");
      } else {
        addLog("hub.colorScheme NOT supported by this extension — theme stays as launched", "info");
      }

      // Load manifest
      const sdkManifest = sdk.ehr.getManifest();
      setManifest(sdkManifest);

      addLog(
        `Manifest loaded: ${sdkManifest.supportedEvents?.length || 0} events, ${sdkManifest.supportedContexts?.length || 0} contexts`,
        "info",
      );
      addLog(
        `App manifest: ${formatManifestVersion(sdk.manifestVersion)}`,
        sdk.manifestVersion?.status === "live" ? "info" : "error",
      );

      // ── Worker App round-trip demo ──────────────────────────────────────────
      // Subscribe to the mock state the Worker App writes (subscribe-and-sync:
      // fires immediately if the Worker already wrote it).
      workerStateUnsubRef.current = sdk.workerState.on<DemoWorkerData>(
        DEMO_WORKER_STATE_KEY,
        (_prev, next) => {
          setWorkerData(next);
          if (next) {
            addLog(
              `workerState "${DEMO_WORKER_STATE_KEY}" → #${next.refreshCount} (${next.token})`,
              "success",
            );
          } else {
            addLog(`workerState "${DEMO_WORKER_STATE_KEY}" cleared`, "info");
          }
        },
      );

      redirectUnsubRef.current = sdk.workerState.on<RedirectRequest>(
        REDIRECT_REQUEST_STATE_KEY,
        (_prev, next) => {
          if (!isFreshRedirectRequest(next, handledRedirectAtRef.current)) {
            return;
          }
          handledRedirectAtRef.current = next.requestedAt;
          setRedirectCopy(null);
          setRedirectUrl(next.url);
          sdk.appEvents?.send(REDIRECT_HANDLED_EVENT);
        },
      );

      // appEvents is capability-gated — present only when the extension
      // advertises it. Feature-detect so older extensions degrade gracefully.
      const supportsAppEvents = !!sdk.appEvents;
      setAppEventsSupported(supportsAppEvents);
      addLog(
        supportsAppEvents
          ? "appEvents supported — Refresh button is live"
          : "appEvents NOT supported by this extension — Refresh disabled",
        supportsAppEvents ? "info" : "error",
      );
    } catch (err: any) {
      console.error("Initialization error:", err);
      setError({
        message: err.message ?? "Unknown error",
        code: err.code,
        timestamp: new Date().toISOString(),
        userAgent: navigator.userAgent,
      });
      setStatus("error");
      initializedRef.current = false;
    } finally {
      initializingRef.current = false;
    }
  }

  // Clean up the SDK subscriptions on unmount
  useEffect(() => {
    return () => {
      workerStateUnsubRef.current?.();
      workerStateUnsubRef.current = null;
      redirectUnsubRef.current?.();
      redirectUnsubRef.current = null;
      colorSchemeUnsubRef.current?.();
      colorSchemeUnsubRef.current = null;
      colorSchemeDemoUnsubRef.current?.();
      colorSchemeDemoUnsubRef.current = null;
    };
  }, []);

  // Worker App round-trip: ask the Worker to regenerate its mock state.
  // Fire-and-forget — the new data arrives back via the workerState subscription.
  function refreshWorkerData() {
    if (!vimSDK?.appEvents) {
      addLog("appEvents not supported by this extension", "error");
      return;
    }
    try {
      vimSDK.appEvents.send(REFRESH_DEMO_EVENT);
      addLog(`Sent appEvent "${REFRESH_DEMO_EVENT}" → Worker`, "success");
    } catch (err: any) {
      addLog(`appEvents.send failed: ${err.message}`, "error");
    }
  }

  useEffect(() => {
    const bar = topbarRef.current;
    if (!bar) return;
    let tracker: ScrollTracker = { anchorY: window.scrollY, visible: true };
    const setVisible = (visible: boolean) => {
      tracker = { ...tracker, visible };
      bar.dataset.hidden = visible ? "false" : "true";
    };
    const onScroll = () => {
      const next = advanceScroll(tracker, window.scrollY);
      const changed = next.visible !== tracker.visible;
      tracker = next;
      if (changed) bar.dataset.hidden = next.visible ? "false" : "true";
    };
    const onFocusIn = () => setVisible(true);
    window.addEventListener("scroll", onScroll, { passive: true });
    bar.addEventListener("focusin", onFocusIn);
    return () => {
      window.removeEventListener("scroll", onScroll);
      bar.removeEventListener("focusin", onFocusIn);
    };
  }, [vimSDK, manifest]);

  // Hub Control Functions
  function hubSetActivationStatus(
    newStatus: "ENABLED" | "LOADING" | "DISABLED",
  ) {
    if (!vimSDK) return;
    vimSDK.hub.setActivationStatus(newStatus);
    setHubActivationStatus(newStatus);
    addLog(`Hub: setActivationStatus → ${newStatus}`, "success");
  }

  function hubApplyTooltip() {
    if (!vimSDK || !tooltipText.trim()) return;
    vimSDK.hub.setTooltipText(tooltipText);
    setAppliedTooltipText(tooltipText);
    addLog(`Hub: setTooltipText → "${tooltipText}"`, "success");
  }

  function hubClearTooltip() {
    if (!vimSDK) return;
    vimSDK.hub.setTooltipText("");
    setTooltipText("");
    setAppliedTooltipText("");
    addLog("Hub: tooltip cleared", "success");
  }

  /** True when the SDK accepted the call. */
  function sendNotificationBadge(show: boolean, count: number): boolean {
    if (!vimSDK) return false;
    try {
      if (show) {
        vimSDK.hub.notificationBadge.set(count);
        addLog(`Hub: notificationBadge.set(${count})`, "success");
      } else {
        vimSDK.hub.notificationBadge.hide();
        addLog("Hub: notificationBadge.hide()", "info");
      }
    } catch (err: any) {
      // Also to the console: an in-app panel is easy to miss, and a swallowed
      // refusal is the silence this gate exists to replace.
      console.error("[demo-app] hub.notificationBadge refused:", err);
      addLog(`Hub: notificationBadge failed — ${err.message}`, "error");
      return false;
    }
    return true;
  }

  function hubToggleNotificationBadge() {
    const newState = !notificationBadgeActive;
    if (sendNotificationBadge(newState, notificationBadgeCount)) {
      setNotificationBadgeActive(newState);
    }
  }

  function hubChangeNotificationBadgeCount(count: number) {
    setNotificationBadgeCount(count);
    if (notificationBadgeActive) sendNotificationBadge(true, count);
  }

  function setMicrophoneBadge(show: boolean) {
    if (!vimSDK) return;
    if (show) {
      vimSDK.hub.microphoneBadge.show();
      addLog("Hub: microphoneBadge.show()", "success");
    } else {
      vimSDK.hub.microphoneBadge.hide();
      addLog("Hub: microphoneBadge.hide()", "info");
    }
    setMicrophoneBadgeActive(show);
  }

  function hubToggleMicrophoneBadge() {
    setMicrophoneBadge(!microphoneBadgeActive);
  }

  function setCameraBadge(show: boolean) {
    if (!vimSDK) return;
    if (show) {
      vimSDK.hub.cameraBadge.show();
      addLog("Hub: cameraBadge.show()", "success");
    } else {
      vimSDK.hub.cameraBadge.hide();
      addLog("Hub: cameraBadge.hide()", "info");
    }
    setCameraBadgeActive(show);
  }

  function hubToggleCameraBadge() {
    setCameraBadge(!cameraBadgeActive);
  }

  // After the Hub reloads the app for a device prompt, the provider lands back on the
  // Microphone & video controls — which sit inside Hub Controls, collapsed by default.
  const deviceSectionRef = useRef<HTMLDivElement>(null);
  const [revealDevices, setRevealDevices] = useState(false);
  useEffect(() => {
    if (!revealDevices || hubControlsCollapsed) return;
    deviceSectionRef.current?.scrollIntoView?.({ block: "start" });
    setRevealDevices(false);
  }, [revealDevices, hubControlsCollapsed]);

  function hubShowPushNotification() {
    if (!vimSDK) return;
    const details = {
      text: pushNotificationText,
      notificationId: `demo-${Date.now()}`,
      timeoutInSec: pushNotificationTimeout,
    };
    try {
      vimSDK.hub.pushNotification.show(details);
      addLog(
        `Hub: pushNotification.show (timeout: ${pushNotificationTimeout}s)`,
        "success",
      );
    } catch (err: any) {
      console.error("[demo-app] hub.pushNotification.show refused:", err);
      addLog(`Hub: pushNotification.show failed — ${err.message}`, "error");
    }
  }

  function hubHidePushNotification() {
    if (!vimSDK) return;
    try {
      vimSDK.hub.pushNotification.hide();
      addLog("Hub: pushNotification.hide()", "success");
    } catch (err: any) {
      console.error("[demo-app] hub.pushNotification.hide refused:", err);
      addLog(`Hub: pushNotification.hide failed — ${err.message}`, "error");
    }
  }

  // Multi-notification test presets
  type NotifPreset = {
    label: string;
    title?: string;
    text: string;
    type?: "warning" | "success" | "critical";
    imageUrl?: string;
    buttons?: {
      leftButton?: {
        text: string;
        buttonStyle: "PRIMARY" | "LINK";
        callback: () => void;
        openAppButton?: boolean;
      };
      rightButton?: {
        text: string;
        buttonStyle: "PRIMARY" | "LINK";
        callback: () => void;
        openAppButton?: boolean;
      };
    };
  };

  const MULTI_NOTIF_PRESETS: NotifPreset[] = [
    {
      label: "Critical (no timeout, ack required)",
      title: "Drug Interaction Detected",
      text: "<b>Warfarin</b> + <b>Aspirin</b> — high bleed risk. Review immediately.",
      type: "critical" as const,
      buttons: {
        rightButton: {
          text: "Review",
          buttonStyle: "PRIMARY" as const,
          openAppButton: true,
          callback: () => {},
        },
      },
    },
    {
      label: "Warning",
      title: "Prior Auth Expiring",
      text: "Prior auth expires in <b>3 days</b>",
      type: "warning" as const,
      buttons: {
        leftButton: {
          text: "Dismiss",
          buttonStyle: "LINK" as const,
          callback: () => {},
        },
        rightButton: {
          text: "Renew",
          buttonStyle: "PRIMARY" as const,
          openAppButton: true,
          callback: () => {},
        },
      },
    },
    {
      label: "Success",
      title: "Care Gap Closed",
      text: "HbA1c documented — gap resolved ✓",
      type: "success" as const,
    },
    {
      label: "Critical plain",
      title: "Critical Lab Value",
      text: "Hemoglobin 5.2 g/dL — critical low",
      type: "critical" as const,
    },
    {
      label: "Plain (no type)",
      text: "Patient A1C is 9.2 — review recommended",
    },
    {
      label: "Warning multi-line",
      title: "Medication Alert",
      text: "<b>Warfarin 5mg</b> — INR check overdue",
      type: "warning" as const,
    },
  ];

  function hubFirePreset(index: number) {
    if (!vimSDK) return;
    const preset = MULTI_NOTIF_PRESETS[index];
    const notificationId = `demo-preset-${index}-${Date.now()}`;
    vimSDK.hub.pushNotification.show({
      title: preset.title,
      text: preset.text,
      notificationId,
      timeoutInSec: 30,
      type: preset.type,
      imageUrl: preset.imageUrl,
      actionButtons: preset.buttons,
    });
    addLog(`Push: fired preset "${preset.label}"`, "success");
  }

  function hubFireCount(count: number) {
    if (!vimSDK) return;
    const ts = Date.now();
    for (let i = 0; i < count; i++) {
      const preset = MULTI_NOTIF_PRESETS[i % MULTI_NOTIF_PRESETS.length];
      vimSDK.hub.pushNotification.show({
        title: preset.title,
        text: preset.text,
        notificationId: `demo-burst-${i}-${ts}`,
        timeoutInSec: 30,
        type: preset.type,
        imageUrl: preset.imageUrl,
        actionButtons: preset.buttons,
      });
    }
    addLog(`Push: fired ${count} notifications`, "success");
  }

  function hubCloseApp() {
    if (!vimSDK) return;
    vimSDK.hub.closeApp();
    addLog("Hub: closeApp()", "success");
  }

  function hubSubscribeAppState() {
    if (!vimSDK || appStateSubscribed) return;

    appStateUnsubRef.current = vimSDK.hub.appState.subscribe(
      "appOpenStatus",
      (statusEvent: AppOpenStatus) => {
        setAppStateIsOpen(statusEvent.isAppOpen);
        setAppStateLog((prev) => [
          {
            timestamp: new Date().toLocaleTimeString(),
            isOpen: statusEvent.isAppOpen,
            trigger: statusEvent.isAppOpen
              ? statusEvent.appOpenTrigger
              : statusEvent.appCloseTrigger,
          },
          ...prev,
        ]);
        addLog(
          `Hub: appState changed → isAppOpen=${statusEvent.isAppOpen}`,
          statusEvent.isAppOpen ? "success" : "info",
        );
      },
    );

    setAppStateSubscribed(true);
    addLog("Hub: subscribed to appState", "success");
  }

  function hubUnsubscribeAppState() {
    if (appStateUnsubRef.current) {
      appStateUnsubRef.current();
      appStateUnsubRef.current = null;
    }
    setAppStateSubscribed(false);
    setAppStateLog([]);
    addLog("Hub: unsubscribed from appState", "info");
  }

  function hubReadColorScheme() {
    const colorScheme = vimSDK?.hub.colorScheme;
    if (!colorScheme) return;
    setColorSchemeRead({ timestamp: new Date().toLocaleTimeString(), scheme: colorScheme.current });
    addLog(`Hub: colorScheme.current → ${colorScheme.current}`, "info");
  }

  function chooseAppTheme(choice: AppThemeChoice) {
    appThemeRef.current = choice;
    setAppTheme(choice);
    const scheme = resolveAppTheme(choice, vimSDK?.hub.colorScheme?.current);
    if (scheme) {
      if (choice === "hub") followColorScheme(scheme);
      else applyColorScheme(scheme);
    }
    addLog(
      choice === "hub" ? `App theme: following the Hub (${scheme ?? "unknown"})` : `App theme: ${choice}, ignoring the Hub`,
      "info",
    );
  }

  function hubSubscribeColorScheme() {
    const colorScheme = vimSDK?.hub.colorScheme;
    if (!colorScheme || colorSchemeSubscribed) return;
    colorSchemeDemoUnsubRef.current = colorScheme.subscribe("change", (scheme) => {
      setColorSchemeLog((prev) => [{ timestamp: new Date().toLocaleTimeString(), scheme }, ...prev]);
    });
    setColorSchemeSubscribed(true);
    addLog("Hub: subscribed to colorScheme", "success");
  }

  function hubUnsubscribeColorScheme() {
    colorSchemeDemoUnsubRef.current?.();
    colorSchemeDemoUnsubRef.current = null;
    setColorSchemeSubscribed(false);
    setColorSchemeLog([]);
    addLog("Hub: unsubscribed from colorScheme", "info");
  }

  // Event Subscription Functions
  // SDK-subscribe side effects, shared by the toggles and the auto-subscribe
  // effect. These only touch the SDK / unsubscribe refs — they never mutate the
  // subscribed-* sets, so callers own that state and can batch it.
  // Returns true if the subscription was established, so callers know whether
  // to track it in subscribedWorkflowEvents. `on()` throws for an event the EHR
  // does not define and for one the manifest does not grant — neither should
  // cost the app the events it IS allowed.
  function subscribeToWorkflowEvent(eventId: string): boolean {
    if (!vimSDK) return false;
    try {
      const unsubscribe = vimSDK.ehr.workflow.on(eventId as EventType, (event: WorkflowEvent) => {
        addLog(`Workflow event: ${event.type}`, "success");
        setEventPreviews((prev) => [
          {
            key: nextPreviewKey(),
            id: eventId,
            timestamp: new Date().toISOString(),
            type: event.type,
            data: event as unknown as Record<string, unknown>,
            streamType: "workflow",
          },
          ...prev,
        ]);

        // Mark component as detected
        const componentId = event.metadata?.componentId;
        if (componentId) {
          setDetectedComponents((prev) => {
            const newMap = new Map(prev);
            if (!newMap.has(eventId)) {
              newMap.set(eventId, new Set());
            }
            newMap.get(eventId)!.add(componentId);
            return newMap;
          });
          addLog(`Component detected: ${componentId} for ${eventId}`, "success");
        }
      });
      workflowUnsubscribeRefs.current.set(eventId, unsubscribe);
      setSubscriptionRefusals((prev) => withoutKey(prev, eventId));
      return true;
    } catch (err: any) {
      setSubscriptionRefusals((prev) => new Map(prev).set(eventId, refusalText(err)));
      // Also to the console: an in-app panel is easy to miss, and a swallowed
      // refusal is the silence this gate exists to replace.
      console.error(`[demo-app] workflow.on("${eventId}") refused:`, err);
      addLog(`Failed to subscribe to ${eventId}: ${err.message}`, "error");
      return false;
    }
  }

  // Returns true if the subscription was established (false on invalid key or
  // SDK error), so callers know whether to track it in subscribedContexts.
  function subscribeToContext(contextKey: string): boolean {
    if (!vimSDK) return false;

    // Validate context key
    if (
      !contextKey ||
      contextKey === "undefined" ||
      contextKey.startsWith("context-")
    ) {
      addLog(`Invalid context key: ${contextKey}`, "error");
      console.error("Invalid context key:", contextKey);
      return false;
    }

    try {
      const unsubscribe = vimSDK.ehr.context.onChange(
        contextKey as ContextKey,
        (previousData, currentData) => {
          const changeType =
            !previousData && currentData
              ? "opened"
              : previousData && currentData
                ? "changed"
                : "closed";
          addLog(`Context ${changeType}: ${contextKey}`, "success");
          const patientSource = currentData ? patientSourceOf(contextKey, currentData) : null;
          setPatientSources((prev) => {
            if (!patientSource && !prev.has(contextKey)) return prev;
            const next = new Map(prev);
            next.delete(contextKey);
            if (patientSource) next.set(contextKey, patientSource);
            return next;
          });
          setOpenContextKeys((prev) => {
            const next = new Set(prev);
            if (currentData) next.add(contextKey);
            else next.delete(contextKey);
            return next;
          });
          setContextChanges((prev) => [
            {
              key: nextPreviewKey(),
              contextKey,
              timestamp: new Date().toISOString(),
              changeType,
              previousData,
              currentData,
            },
            ...prev,
          ]);
        },
      );
      contextUnsubscribeRefs.current.set(contextKey, unsubscribe);
      addLog(`Subscribed to context ${contextKey}`, "success");
      setSubscriptionRefusals((prev) => withoutKey(prev, contextKey));
      return true;
    } catch (err: any) {
      setSubscriptionRefusals((prev) => new Map(prev).set(contextKey, refusalText(err)));
      console.error(`[demo-app] context.onChange("${contextKey}") refused:`, err);
      addLog(`Failed to subscribe to context: ${err.message}`, "error");
      return false;
    }
  }

  function toggleWorkflowEvent(eventId: string) {
    if (!vimSDK) return;

    const newSet = new Set(subscribedWorkflowEvents);
    if (newSet.has(eventId)) {
      newSet.delete(eventId);
      workflowUnsubscribeRefs.current.get(eventId)?.();
      workflowUnsubscribeRefs.current.delete(eventId);
      addLog(`Unsubscribed from ${eventId}`, "info");
    } else if (subscribeToWorkflowEvent(eventId)) {
      newSet.add(eventId);
      addLog(`Subscribed to ${eventId}`, "success");
    }
    setSubscribedWorkflowEvents(newSet);
  }

  function setAllWorkflowEvents(on: boolean) {
    if (!vimSDK) return;
    // Refused events are skipped.
    const ids: string[] = (manifest?.supportedEvents ?? [])
      .map((e) => e.id)
      .filter((id) => !subscriptionRefusals.has(id));
    if (on) {
      const added = ids.filter(
        (id) => subscribedWorkflowEvents.has(id) || subscribeToWorkflowEvent(id),
      );
      setSubscribedWorkflowEvents(new Set(added));
    } else {
      workflowUnsubscribeRefs.current.forEach((unsubscribe) => unsubscribe());
      workflowUnsubscribeRefs.current.clear();
      setSubscribedWorkflowEvents(new Set());
    }
    addLog(`${on ? "Subscribed to" : "Unsubscribed from"} all workflow events`, "info");
  }

  function setAllContextEvents(on: boolean) {
    if (!vimSDK) return;
    const keys = (manifest?.supportedContexts ?? [])
      .map((c) => c.contextKey)
      .filter((k) => !HIDDEN_CONTEXT_KEYS.has(k) && !subscriptionRefusals.has(k));
    if (on) {
      const added = keys.filter(
        (k) => subscribedContexts.has(k) || subscribeToContext(k),
      );
      setSubscribedContexts(new Set(added));
    } else {
      contextUnsubscribeRefs.current.forEach((unsubscribe) => unsubscribe());
      contextUnsubscribeRefs.current.clear();
      setSubscribedContexts(new Set());
      setOpenContextKeys(new Set());
      setPatientSources(new Map());
    }
    addLog(`${on ? "Subscribed to" : "Unsubscribed from"} all context events`, "info");
  }

  function toggleContextEvent(contextKey: string) {
    if (!vimSDK) return;

    const newSet = new Set(subscribedContexts);
    if (newSet.has(contextKey)) {
      newSet.delete(contextKey);
      contextUnsubscribeRefs.current.get(contextKey)?.();
      contextUnsubscribeRefs.current.delete(contextKey);
      setOpenContextKeys((prev) => {
        const next = new Set(prev);
        next.delete(contextKey);
        return next;
      });
      setPatientSources((prev) => {
        if (!prev.has(contextKey)) return prev;
        const next = new Map(prev);
        next.delete(contextKey);
        return next;
      });
      addLog(`Unsubscribed from context ${contextKey}`, "info");
      setSubscribedContexts(newSet);
    } else if (subscribeToContext(contextKey)) {
      newSet.add(contextKey);
      setSubscribedContexts(newSet);
    }
  }

  // Updater Functions (Write to EHR)
  function toggleUpdater(
    entityTypeKey: string,
    fieldPath: string,
    componentId: string,
  ) {
    const key = `${entityTypeKey}:${fieldPath}`;
    const newMap = new Map(activeUpdaters);

    if (newMap.has(entityTypeKey) && newMap.get(entityTypeKey)!.has(key)) {
      newMap.get(entityTypeKey)!.delete(key);
      if (newMap.get(entityTypeKey)!.size === 0) {
        newMap.delete(entityTypeKey);
      }
      addLog(`Disabled updater for ${fieldPath}`, "info");
    } else {
      if (!newMap.has(entityTypeKey)) {
        newMap.set(entityTypeKey, new Map());
      }
      newMap
        .get(entityTypeKey)!
        .set(key, { ...newUpdater(entityTypeKey, fieldPath), componentId });
      addLog(`Enabled updater for ${fieldPath}`, "success");
    }

    setActiveUpdaters(newMap);
  }

  function setAllUpdaters(on: boolean, entityType?: string) {
    const entries = (on ? availableWritebackEntries : writebackEntries).filter(
      (e) => entityType === undefined || e.entityType === entityType,
    );
    setActiveUpdaters((prev) => {
      if (on) return withUpdaters(prev, entries);
      const next: UpdaterMap = new Map(
        Array.from(prev, ([entity, updaters]) => [entity, new Map(updaters)]),
      );
      for (const e of entries) {
        next.get(e.entityType)?.delete(`${e.entityType}:${e.fieldPath}`);
        if (next.get(e.entityType)?.size === 0) next.delete(e.entityType);
      }
      return next;
    });
    addLog(
      `${on ? "Enabled" : "Disabled"} ${entries.length} ${entityType ?? "available"} updater(s)`,
      "info",
    );
  }

  // SDK API write — uses the apiAutomation path (vimSDK.ehr.api.encounter.updateProcedureCodes)
  // rather than the field-automation path used by executeUpdate. Routes through the
  // kareo_tebra apiAutomation → update-encounter-procedure-codes automation → 5-step
  // charge-capture chain → PUT /charge-capture-ui/api/Encounter/charges/{guid}.
  //
  // The automation is marked isDisruptive: true, so the SDK requires a permission grant
  // before the call. We use the ehr.api.* permission lifecycle (#4954): check current
  // state via getCapability(), prompt the user via requestPermission() when needed,
  // then invoke the method.
  /** True, after logging why, when the account's Read only setting turns writes off. */
  function blockedByReadOnly(): boolean {
    if (!readOnly) return false;
    addLog(effectiveAccess ? `${readOnlyHint(effectiveAccess.reason)} (set in the app's Settings)` : launchAccess === "failed" ? "Couldn't load this account's settings, so actions stay off. Reload to try again" : "This account's settings have not loaded, so actions stay off", "error");
    return true;
  }

  async function executeUpdateProcedureCodes() {
    if (!vimSDK) return;
    if (blockedByReadOnly()) return;
    const encounterId = cptEncounterId.trim();
    const code = cptCode.trim();
    if (!encounterId) {
      addLog("Encounter ID is required for updateProcedureCodes", "error");
      return;
    }
    if (!code) {
      addLog("CPT code is required for updateProcedureCodes", "error");
      return;
    }
    let procedureCodes: Array<{ code: string; description?: string }>;
    if (code.startsWith("[")) {
      try {
        procedureCodes = JSON.parse(code);
      } catch {
        addLog("CPT code field looks like JSON but failed to parse", "error");
        return;
      }
    } else {
      procedureCodes = [{ code }];
    }

    const encounterApi = (vimSDK.ehr.api as any).encounter;
    if (!encounterApi) {
      addLog(
        "encounter.updateProcedureCodes is not in this session's manifest — the EHR was likely not detected when the app launched. Reopen the app on the encounter.",
        "error",
      );
      return;
    }

    // Permission lifecycle for the disruptive apiAutomation. Non-disruptive operations
    // return permissionState: 'granted' here without prompting.
    try {
      const cap = encounterApi.getCapability("updateProcedureCodes");
      if (!cap.available) {
        addLog(
          `updateProcedureCodes not available in this EHR (${cap.reason})`,
          "error",
        );
        return;
      }
      if (cap.disruptive && cap.permissionState !== "granted") {
        addLog(
          "Requesting permission for updateProcedureCodes…",
          "info",
        );
        const result = await encounterApi.requestPermission("updateProcedureCodes");
        if (result !== "granted") {
          addLog(
            `Permission ${result} for updateProcedureCodes`,
            "error",
          );
          return;
        }
        addLog("Permission granted — invoking updateProcedureCodes", "success");
      }
    } catch (err: any) {
      addLog(`Permission flow threw: ${err.message}`, "error");
      return;
    }

    try {
      addLog(
        `API call: ehr.api.encounter.updateProcedureCodes(${encounterId}, ${JSON.stringify(procedureCodes)})`,
        "info",
      );
      const result = await encounterApi.updateProcedureCodes(
        { encounterId },
        { billingInformation: { procedureCodes } },
      );
      if (result && (result as any).success === false) {
        const r = result as any;
        const detail = r.error ?? r.apiError ?? JSON.stringify(r).slice(0, 500);
        addLog(`updateProcedureCodes failed: ${detail}`, "error");
        return;
      }
      addLog(`updateProcedureCodes succeeded for encounter ${encounterId}`, "success");
    } catch (err: any) {
      addLog(`updateProcedureCodes threw: ${err.message}`, "error");
    }
  }

  async function executeUpdateReferral() {
    if (!vimSDK) return;
    if (blockedByReadOnly()) return;
    if (referralInputHint) {
      addLog(referralInputHint, "error");
      return;
    }
    const referralId = referralWriteId.trim();
    const notes = referralWriteNotes.trim();
    const referralApi = (vimSDK.ehr.api as any).referral;
    if (!referralApi) {
      addLog(
        "referral.updateReferral is not in this session's manifest — the EHR was likely not detected when the app launched. Reopen the app on the EHR.",
        "error",
      );
      return;
    }
    try {
      const cap = referralApi.getCapability("updateReferral");
      if (!cap.available) {
        addLog(`updateReferral not available in this EHR (${cap.reason})`, "error");
        return;
      }
      if (cap.disruptive && cap.permissionState !== "granted") {
        addLog("Requesting permission for updateReferral…", "info");
        const result = await referralApi.requestPermission("updateReferral");
        if (result !== "granted") {
          addLog(`Permission ${result} for updateReferral`, "error");
          return;
        }
        addLog("Permission granted — invoking updateReferral", "success");
      }
    } catch (err: any) {
      addLog(`Permission flow threw: ${err.message}`, "error");
      return;
    }
    try {
      addLog(
        `API call: ehr.api.referral.updateReferral(${referralId}, ${JSON.stringify({ basicInformation: { notes } })})`,
        "info",
      );
      const result = await referralApi.updateReferral(
        { referralId },
        { basicInformation: { notes } },
      );
      if (result && result.success === false) {
        const detail = result.error ?? result.apiError ?? JSON.stringify(result).slice(0, 500);
        addLog(`updateReferral failed: ${detail}`, "error");
        return;
      }
      addLog(`updateReferral succeeded for referral ${referralId}`, "success");
    } catch (err: any) {
      addLog(`updateReferral threw: ${err.message}`, "error");
    }
  }

  // SDK API read — catalog-based getById/search operations (non-disruptive, so
  // no permission lifecycle). Data-driven from manifest.operations, so this lists
  // whatever read ops the active EHR's collection exposes (e.g. patient.getPatient,
  // patient.getInsurances, patient.getProblems).
  //
  // getById ops take an optional id per metadata.idParameterNames; omitting it
  // resolves the id from live EHR context. search ops take an optional typed
  // `input`: `query` (when
  // metadata.supportsQuery), `filters` keyed by metadata.filterFields, and `cursor`
  // (when metadata.paginated) — each included only when the user supplied a value.
  async function executeReadOperation(op: any) {
    if (!vimSDK) return;
    const opKey = `${op.sdkNamespace}.${op.sdkMethod}`;
    const namespace = (vimSDK.ehr.api as any)[op.sdkNamespace];
    if (!namespace || typeof namespace[op.sdkMethod] !== "function") {
      addLog(`ehr.api.${opKey} is not available on this SDK`, "error");
      return;
    }

    // Build the argument object from the per-op inputs.
    let callArg: any;
    if (op.operationType === "search") {
      const meta = op.metadata ?? {};
      const input: Record<string, unknown> = {};
      if (meta.supportsQuery) {
        const query = readOpInputs[`${opKey}.query`]?.trim();
        if (query) input.query = query;
      }
      const filters: Record<string, string> = {};
      for (const field of (meta.filterFields ?? []) as string[]) {
        const v = readOpInputs[`${opKey}.filters.${field}`]?.trim();
        if (v) filters[field] = v;
      }
      if (Object.keys(filters).length > 0) input.filters = filters;
      if (meta.paginated) {
        const cursor = readOpInputs[`${opKey}.cursor`]?.trim();
        if (cursor) input.cursor = cursor;
      }
      callArg = input;
    } else {
      // An empty box must be omitted — `{}` is what makes the id resolve from context.
      const ids: Record<string, string> = {};
      for (const name of (op.metadata?.idParameterNames ?? []) as string[]) {
        const v = readOpInputs[`${opKey}.id.${name}`]?.trim();
        if (v) ids[name] = v;
      }
      callArg = ids;
    }

    setReadOpRunning((prev) => ({ ...prev, [opKey]: true }));
    try {
      addLog(`API call: ehr.api.${opKey}(${JSON.stringify(callArg)})`, "info");
      const result = await namespace[op.sdkMethod](callArg);
      const pretty = JSON.stringify(result, null, 2);
      setReadOpResults((prev) => ({ ...prev, [opKey]: pretty }));
      setReadOpValues((prev) => ({ ...prev, [opKey]: result }));
      if (result && (result as any).success === false) {
        const r = result as any;
        const detail = r.error ?? r.apiError ?? pretty.slice(0, 500);
        addLog(`${opKey} returned success:false — ${detail}`, "error");
      } else {
        addLog(`${opKey} succeeded`, "success");
      }
    } catch (err: any) {
      setReadOpResults((prev) => ({ ...prev, [opKey]: `Error: ${err.message}` }));
      setReadOpValues((prev) => ({ ...prev, [opKey]: undefined }));
      addLog(`${opKey} threw: ${err.message}`, "error");
    } finally {
      // Stamp the run time (changes every run → visible even if result is
      // identical) and clear the in-flight flag.
      setReadOpRanAt((prev) => ({
        ...prev,
        [opKey]: new Date().toLocaleTimeString(),
      }));
      setReadOpRunning((prev) => ({ ...prev, [opKey]: false }));
    }
  }

  /**
   * Asks for `scope` when it is not already granted, then runs each write. Permission is
   * re-checked before every write: an "Allow once" grant is used up by the first one.
   * Returns how many of the writes' fields were written.
   */
  async function writeWithPermission(
    entityType: string,
    scope: string[] | undefined,
    writes: { mode: "override" | "append"; fields: string[]; data: Record<string, unknown> }[],
    mixed?: EntityBatch["mixed"],
  ): Promise<number> {
    if (!vimSDK) return 0;
    if (blockedByReadOnly()) return 0;
    const namespace = (vimSDK.ehr.context as any)[entityType];
    if (!namespace) {
      addLog(`No writeback namespace for ${entityType}`, "error");
      return 0;
    }
    const permOptions = scope ? { fields: scope } : undefined;
    const scopeLabel = scope ? `[scope: ${scope.join(", ")}]` : "[scope: all fields]";
    let written = 0;

    const ensurePermission = async (): Promise<boolean> => {
      if (namespace.hasPermission("update", permOptions)) return true;
      addLog(`Requesting permission for ${entityType} ${scopeLabel}...`, "info");
      const permResult = await namespace.requestPermission("update", permOptions);
      if (permResult === "granted") return true;
      addLog(`Permission ${permResult} for ${entityType}`, "error");
      return false;
    };

    // Send updateRequirements only when supportsUpdateRequirements?.() is true; an older
    // served core SDK ignores it and overrides every field, and cannot refuse.
    if (mixed !== undefined && namespace.supportsUpdateRequirements?.() !== true) {
      addLog(
        `Mixed update unavailable for ${entityType} (the Vim SDK or extension in this browser is older than this app) — falling back to one call per mode`,
        "info",
      );
    } else if (mixed !== undefined) {
      const all = [...mixed.updateRequirements.fieldsToOverride, ...mixed.updateRequirements.fieldsToAppend];
      try {
        if (!(await ensurePermission())) return 0;
        const result = await namespace.update(mixed.data, { updateRequirements: mixed.updateRequirements });
        if (result?.success !== false) {
          const applied = result?.appliedUpdateModes as Record<string, string> | undefined;
          if (applied === undefined) {
            addLog(
              `Mixed update: ${entityType} reported success without per-field modes — what each field got is unconfirmed`,
              "error",
            );
            return 0;
          }
          const detail = Object.entries(applied).map(([f, m]) => `${f}: ${m}`).join(", ");
          addLog(`Mixed update successful: ${entityType} — ${detail}`, "success");
          return all.length;
        }
        const wrote = result.updatedFields ?? [];
        addLog(
          `Mixed update failed: ${entityType} — ${result.error || "Unknown error"}`
          + (wrote.length === 0
            ? " — nothing was written, so this batch can be retried one call per mode"
            : ` — already written: ${wrote.join(", ")}; retrying would write them twice`),
          "error",
        );
        return wrote.length;
      } catch (err: any) {
        if (err?.code !== "EXTENSION_UPDATE_REQUIRED") {
          addLog(`Mixed update failed: ${entityType} — ${err.message}`, "error");
          return 0;
        }
        // Nothing was written, so one call per mode is still safe to run.
        addLog(`Mixed update unavailable (${err.message}) — falling back to one call per mode`, "info");
      }
    }

    for (const write of writes) {
      try {
        if (!(await ensurePermission())) return written;
        const result = await namespace.update(write.data, { mode: write.mode });
        if (result && result.success === false) {
          addLog(
            `Update failed: ${entityType} [${write.fields.join(", ")}] (${write.mode}) — ${result.error || "Unknown error"}`,
            "error",
          );
          continue;
        }
        written += write.fields.length;
        addLog(`Update successful: ${entityType} [${write.fields.join(", ")}] (${write.mode})`, "success");
      } catch (err: any) {
        addLog(`Update failed: ${entityType} [${write.fields.join(", ")}] — ${err.message}`, "error");
      }
    }
    return written;
  }

  async function executeUpdate(updaterInfo: UpdaterInfo): Promise<boolean> {
    const data: Record<string, unknown> = {};
    setPath(data, updaterInfo.fieldPath, parseUpdaterValue(updaterInfo.value));
    const written = await writeWithPermission(updaterInfo.entityType, getPermFieldsForUpdater(updaterInfo), [
      {
        mode: modeFor(updaterInfo),
        fields: [updaterInfo.fieldPath],
        data,
      },
    ]);
    return written === 1;
  }

  /** The capability a card shows and the bulk buttons count: in context, configured, and granted. */
  function updaterCapability(u: UpdaterInfo) {
    const permFields = getPermFieldsForUpdater(u);
    return (vimSDK?.ehr?.context as any)?.[u.entityType]?.getCapability(
      "update",
      permFields ? { fields: permFields } : undefined,
    );
  }

  function isWritable(u: UpdaterInfo): boolean {
    return updaterCapability(u)?.available === true;
  }

  /** The `getCapability('update')` reason a field can't be written now, or null when it can. */
  function fieldUnavailableReason(entityType: string, fieldPath: string): string | null {
    const cap = (vimSDK?.ehr?.context as any)?.[entityType]?.getCapability("update", {
      fields: [fieldPath],
    });
    return cap?.available === true ? null : (cap?.reason ?? "not_in_context");
  }

  function sampleAllUpdaters(entityType?: string) {
    const inScope = (u: UpdaterInfo) => entityType === undefined || u.entityType === entityType;
    setActiveUpdaters((prev) => {
      const next: UpdaterMap = new Map();
      for (const [entity, updaters] of prev) {
        next.set(
          entity,
          new Map(
            Array.from(updaters, ([key, u]) => [
              key,
              inScope(u) && isWritable(u)
                ? { ...u, value: sampleValueFor(manifest, u.entityType, u.fieldPath) }
                : u,
            ]),
          ),
        );
      }
      return next;
    });
    addLog(
      `Sampled the ${writableUpdaters.filter(inScope).length} ${entityType ?? ""} updater(s) writable in the current context`,
      "info",
    );
  }

  /**
   * The permission scope covering every updater of a batch: the union of their Perm scopes,
   * or the whole entity when any of them asks for all fields.
   */
  function batchScope(updaters: UpdaterInfo[]): string[] {
    return [...new Set(updaters.flatMap(getPermFieldsForUpdater))];
  }

  async function updateAllUpdaters(entityType?: string) {
    if (updatingAllRef.current) return;
    const toWrite = writableWithValue.filter(
      (u) => entityType === undefined || u.entityType === entityType,
    );
    const batches = groupUpdatesByEntity(toWrite);
    if (batches.length === 0) {
      addLog("Update all: no writable updater has a value", "error");
      return;
    }
    updatingAllRef.current = true;
    setUpdatingAll(true);
    let written = 0;
    let failed = 0;
    try {
      for (const batch of batches) {
        const updaters = toWrite.filter((u) => u.entityType === batch.entityType);
        const done = await writeWithPermission(batch.entityType, batchScope(updaters), batch.writes, batch.mixed);
        written += done;
        failed += batch.fields.length - done;
      }
    } finally {
      updatingAllRef.current = false;
      setUpdatingAll(false);
    }
    addLog(
      `Update all: ${batches.length} entities, ${written} fields written, ${failed} failed`,
      failed === 0 ? "success" : "error",
    );
  }

  function updateUpdaterValue(
    entityTypeKey: string,
    key: string,
    value: string,
  ) {
    setActiveUpdaters((prev) => {
      const newMap = new Map(prev);
      if (newMap.has(entityTypeKey) && newMap.get(entityTypeKey)!.has(key)) {
        const updater = newMap.get(entityTypeKey)!.get(key)!;
        newMap.get(entityTypeKey)!.set(key, { ...updater, value });
      }
      return newMap;
    });
  }

  function getPermFieldsForUpdater(updater: UpdaterInfo): string[] {
    return [updater.fieldPath];
  }

  /**
   * What the collection says each of the entity's writable fields accepts. `{}` from an
   * extension that cannot answer, which `writeModesFor` falls back from.
   */
  function declaredModesFor(entityType: string): Record<string, WriteMode[]> {
    const namespace = (vimSDK?.ehr.context as any)?.[entityType];
    return (namespace?.getUpdateModes?.("update") ?? {}) as Record<string, WriteMode[]>;
  }

  function modeFor(u: { entityType: string; fieldPath: string }): WriteMode {
    return (
      writeModeChoice[`${u.entityType}:${u.fieldPath}`] ??
      writeModesFor(manifest, u.entityType, u.fieldPath, declaredModesFor(u.entityType)).defaultMode
    );
  }

  if (status === "loading") {
    return (
      <BlueprintLoader />
    );
  }

  if (status === "error") {
    /*
     * UX split: show a friendly message for end users (providers/patients)
     * who should never see raw SDK internals. Technical details live behind
     * "Error details" (with "Copy diagnostics") so developers can copy them into bug
     * reports. Copy this pattern in production apps — never surface raw SDK
     * error messages directly to end users.
     */
    return (
      <ErrorScreen
        heading="Connection Error"
        message="Something went wrong. Press retry to reload the application."
        diagnostics={[
          { label: "Error:", value: error?.message ?? "Unknown error" },
          { label: "Code:", value: error?.code ?? "N/A" },
          { label: "Time:", value: error?.timestamp ?? "N/A" },
          { label: "Browser:", value: error?.userAgent ?? "N/A" },
        ]}
        retry={{
          label: "Retry",
          onClick: () => window.location.reload(),
        }}
      />
    );
  }

  const supportedEvents = manifest?.supportedEvents || [];
  // Hide workflow-only events that shouldn't appear as context (see HIDDEN_CONTEXT_KEYS).
  // Filtering here keeps the section count and the rendered toggles in agreement.
  const supportedContexts = (manifest?.supportedContexts || []).filter(
    (ctx) => !HIDDEN_CONTEXT_KEYS.has(ctx.contextKey),
  );
  const writebackEntries = sortByFieldOrder(manifest, collectionWritebackEntriesOf(manifest));
  const writableUpdaters = Array.from(activeUpdaters.values())
    .flatMap((m) => Array.from(m.values()))
    .filter(isWritable)
    .map((u) => ({ ...u, mode: modeFor(u) }));
  const writableWithValue = writableUpdaters.filter((u) => u.value.trim() !== "");
  const unavailableReasons = new Map(
    writebackEntries.map((e) => [
      `${e.entityType}:${e.fieldPath}`,
      e.ehrSupported ? fieldUnavailableReason(e.entityType, e.fieldPath) : "not_configured",
    ]),
  );
  const availableWritebackEntries = writebackEntries.filter(
    (e) => unavailableReasons.get(`${e.entityType}:${e.fieldPath}`) === null,
  );
  const writebackByEntity = Array.from(
    writebackEntries.reduce((groups, e) => {
      groups.set(e.entityType, [...(groups.get(e.entityType) ?? []), e]);
      return groups;
    }, new Map<string, typeof writebackEntries>()),
  );
  const openEntityTypes = new Set(
    (manifest?.supportedContexts ?? [])
      .filter((c) => openContextKeys.has(c.contextKey))
      .map((c) => c.entityType),
  );
  const availableCountFor = (entityType: string) =>
    (writebackByEntity.find(([e]) => e === entityType)?.[1] ?? []).filter(
      (e) => unavailableReasons.get(`${e.entityType}:${e.fieldPath}`) === null,
    ).length;
  const isEntityOpen = (entityType: string) =>
    openEntityTypes.has(entityType) || availableCountFor(entityType) > 0;
  const orderedEntityGroups = orderEntityGroups(writebackByEntity, isEntityOpen, availableCountFor);
  const isUpdaterOn = (e: { entityType: string; fieldPath: string }) =>
    activeUpdaters.get(e.entityType)?.has(`${e.entityType}:${e.fieldPath}`) === true;
  const allUpdatersOn =
    availableWritebackEntries.length > 0 && availableWritebackEntries.every(isUpdaterOn);

  // Read-side API operations exposed by the active EHR's catalog. getById/search
  // are the non-disruptive reads (updateById/create are writes, handled above).
  /** Short top-right label for an API card the app can't use here, or null. */
  const apiOpLabel = (op: any): string | null => {
    if (!op?.available) return "Unsupported";
    const cap = (vimSDK?.ehr?.api as any)?.[op.sdkNamespace]?.getCapability?.(op.sdkMethod);
    if (cap?.available === false) {
      return cap.reason === "not_granted" ? "Not in manifest" : "Unsupported";
    }
    return null;
  };
  const apiOpReason = (op: any): string | null => {
    if (!op.available) return "This EHR doesn't implement it";
    const cap = (vimSDK?.ehr?.api as any)?.[op.sdkNamespace]?.getCapability?.(op.sdkMethod);
    if (cap && cap.available === false) {
      const isRead = op.operationType === "getById" || op.operationType === "search";
      return unavailableReasonText(cap.reason, op.entityTypeId, isRead ? "read" : "write");
    }
    return null;
  };
  const readOps = (manifest?.operations ?? []).filter(
    (op: any) => op.operationType === "getById" || op.operationType === "search",
  );
  const availableReadOps = readOps.filter((op: any) => apiOpReason(op) === null);
  const writeOps = (manifest?.operations ?? []).filter(
    (op: any) => op.operationType === "updateById" || op.operationType === "create",
  );
  const procedureCodesOp = writeOps.find(
    (op: any) => op.sdkNamespace === "encounter" && op.sdkMethod === "updateProcedureCodes",
  );
  const procedureCodesReason = procedureCodesOp
    ? apiOpReason(procedureCodesOp)
    : "This EHR doesn't implement it";
  const groupReason = (
    entries: { entityType: string; fieldPath: string }[],
    action: CapabilityAction,
  ): string => {
    const first = entries.find((e) => unavailableReasons.get(`${e.entityType}:${e.fieldPath}`));
    return first
      ? unavailableReasonText(
          unavailableReasons.get(`${first.entityType}:${first.fieldPath}`) ?? undefined,
          first.entityType,
          action,
        )
      : "No field here is writable now";
  };
  // `firedByCurrentSystem === false` is the EHR saying it never fires this one; absent
  // means nobody has said, which is not the same as "no".
  const firesHere = (e: { firedByCurrentSystem?: boolean }) => e.firedByCurrentSystem !== false;
  const availableEvents = supportedEvents.filter(
    (e) => !subscriptionRefusals.has(e.id) && firesHere(e),
  );
  const availableContexts = supportedContexts.filter(
    (c) => !subscriptionRefusals.has(c.contextKey) && firesHere(c),
  );


  const readOpsByEntity = Array.from(
    readOps.reduce((groups, op: any) => {
      const entity = op.entityTypeId ?? op.sdkNamespace;
      groups.set(entity, [...(groups.get(entity) ?? []), op]);
      return groups;
    }, new Map<string, any[]>()),
  );
  const orderedReadGroups = orderEntityGroups(
    readOpsByEntity,
    (entity) => openEntityTypes.has(entity),
    (entity) =>
      (readOpsByEntity.find(([e]) => e === entity)?.[1] ?? []).filter((op) => apiOpReason(op) === null).length,
  );
  // Refused subscriptions are excluded from the all-on state.
  const subscribableEvents = supportedEvents.filter((e) => !subscriptionRefusals.has(e.id));
  const subscribableContexts = supportedContexts.filter((c) => !subscriptionRefusals.has(c.contextKey));
  const allWorkflowOn =
    subscribableEvents.length > 0 && subscribableEvents.every((e) => subscribedWorkflowEvents.has(e.id));
  const allContextsOn =
    subscribableContexts.length > 0 && subscribableContexts.every((c) => subscribedContexts.has(c.contextKey));
  // A stream with nothing the SDK accepts doesn't count toward the Subscriptions toggle.
  const allSubscriptionsOn =
    subscribableEvents.length + subscribableContexts.length > 0 &&
    (subscribableEvents.length === 0 || allWorkflowOn) &&
    (subscribableContexts.length === 0 || allContextsOn);
  const subscriptionTotal = supportedEvents.length + supportedContexts.length;
  const subscriptionAvailable = availableEvents.length + availableContexts.length;
  const readTotal = subscriptionTotal + readOps.length;
  const readAvailable = subscriptionAvailable + availableReadOps.length;

  const turnAllToggle = (on: boolean, onToggle: (on: boolean) => void, label: string) => (
    <Toggle on={on} onChange={onToggle} label={on ? `Turn all ${label} off` : `Turn all ${label} on`} />
  );

  const renderReadOp = (op: any) => {
    const opKey = `${op.sdkNamespace}.${op.sdkMethod}`;
    const meta = op.metadata ?? {};
    const showQuery = op.operationType === "search" && !!meta.supportsQuery;
    const filterFields: string[] = op.operationType === "search" ? (meta.filterFields ?? []) : [];
    const showCursor = op.operationType === "search" && !!meta.paginated;
    // Optional — an empty box leaves the id to EHR context.
    const idFields: string[] = op.operationType === "getById" ? (meta.idParameterNames ?? []) : [];
    const result = readOpResults[opKey];
    const opReason = apiOpReason(op);
    // Open only while a subscribed context for this entity reports it; typing an id always unblocks.
    const entityOpen = (manifest?.supportedContexts ?? []).some(
      (c) => c.entityType === op.entityTypeId && openContextKeys.has(c.contextKey),
    );
    const needsContext =
      op.operationType === "getById" &&
      !entityOpen &&
      idFields.every((name) => !(readOpInputs[`${opKey}.id.${name}`] ?? "").trim());
    const runBlocked =
      opReason ??
      (needsContext
        ? `${unavailableReasonText("not_in_context", op.entityTypeId, "read")}, or enter ${idFields.join(" / ") || "an id"}`
        : null);
    const fields: { key: string; placeholder: string; title?: string }[] = [
      ...idFields.map((name) => ({
        key: `${opKey}.id.${name}`,
        placeholder: `${name} (optional)`,
        title: "Leave empty to use the one open in the EHR",
      })),
      ...(showQuery ? [{ key: `${opKey}.query`, placeholder: "query (optional)" }] : []),
      ...filterFields.map((field) => ({ key: `${opKey}.filters.${field}`, placeholder: `filters.${field} (optional)` })),
      ...(showCursor
        ? [{ key: `${opKey}.cursor`, placeholder: "cursor (optional)", title: "From a previous page's pagination.nextCursor" }]
        : []),
    ];
    const input = ({ key, placeholder, title }: (typeof fields)[number]) => {
      const field = (
        <Input
          key={key}
          type="text"
          value={readOpInputs[key] ?? ""}
          onChange={(e) => setReadOpInputs((prev) => ({ ...prev, [key]: e.target.value }))}
          placeholder={placeholder}
          aria-label={placeholder}
        />
      );
      return title ? (
        <Tooltip key={key} label={title} wrap>
          {field}
        </Tooltip>
      ) : (
        field
      );
    };
    const lastField = fields[fields.length - 1];
    // Collapsed by default, like the event cards: an entity with seven reads is a
    // seven-line list, not seven forms to scroll past.
    const open = expandedCards.has(`__op:${opKey}`);
    const lastRun = readOpRanAt[opKey] ? `Last run: ${readOpRanAt[opKey]}` : null;
    return (
      <div className={`updater-card op-card ${open ? "expanded" : ""} ${opReason ? "op-unavailable" : ""}`} key={opKey}>
        <button
          type="button"
          className="updater-card-header entity-card-toggle op-card-toggle"
          aria-expanded={open}
          onClick={() => toggleCard(`__op:${opKey}`)}
        >
          <span className={`disclosure-chevron${open ? " open" : ""}`} aria-hidden="true" />
          <Tooltip label={`ehr.api.${opKey}`}>
            <span className="op-card-name">{op.sdkMethod}</span>
          </Tooltip>
          <DeprecatedTag note={noteOf(op.deprecationStatus)} />
          <Badge size="sm" variant="info" className="verb-badge">{op.operationType === "search" ? "search" : "get"}</Badge>
          {apiOpLabel(op) && (
            <Hint text={opReason}>
              <span className="op-status">{apiOpLabel(op)}</span>
            </Hint>
          )}
          {lastRun && !open && (
            // The dot's label is its accessible name; the Tooltip only shows it on hover (no aria-describedby).
            <Tooltip label={lastRun}>
              <StatusDot tone="info" size="sm" className="op-ran-dot" label={lastRun} />
            </Tooltip>
          )}
        </button>
        {!open ? null : (
          <>
        <div className="op-signature">{op.sdkSignature ?? `Catalog entry: ${op.catalogEntryId}`}</div>
        {fields.slice(0, -1).map((field) => (
          <div className="op-input-row" key={field.key}>
            {input(field)}
          </div>
        ))}
        <div className="op-input-row">
          {lastField && input(lastField)}
          <Hint text={runBlocked} block={!lastField}>
            <Button
              variant="secondary"
              onClick={() => executeReadOperation(op)}
              className={lastField ? "op-run-btn" : "op-run-btn-full"}
              disabled={readOpRunning[opKey] || runBlocked !== null}
            >
              {readOpRunning[opKey] ? "Running…" : "Run"}
            </Button>
          </Hint>
        </div>
        {!opReason && runBlocked && <div className="op-reason">{runBlocked}</div>}
        {readOpRanAt[opKey] && <div className="op-last-run">Last run: {readOpRanAt[opKey]}</div>}
        {result != null && (
          <CodeBlock
            code={result}
            lines={
              readOpValues[opKey] === undefined
                ? undefined
                : annotatedLines(readOpValues[opKey], apiResultAnnotator(manifest, op.entityTypeId))
            }
            className="op-result"
          />
        )}
          </>
        )}
      </div>
    );
  };

  const subscriptionRow = (
    key: string,
    label: string,
    description: string | undefined,
    on: boolean,
    onToggle: () => void,
    deprecation: string | null = null,
    unfiredHere = false,
  ) => {
    const why = [unfiredHere && "This EHR does not fire this event", subscriptionRefusals.get(key)].filter(Boolean).join(" · ");
    return (
      // `event-item` / `event-name-label` have no styles: e2e helpers find a row by them.
      <ListRow
        key={key}
        className={`event-item ${subscriptionRefusals.has(key) || unfiredHere ? "updater-unavailable" : ""}`}
        icon={<Radio />}
        title={<span className="event-name-label">{label}</span>}
        badge={
          <>
            {description && <InfoTip label={`About ${label}`}>{description}</InfoTip>}
            <DeprecatedTag note={deprecation} />
          </>
        }
        meta={
          why && (
            <Tooltip label={why} wrap>
              <span>{why}</span>
            </Tooltip>
          )
        }
        actions={<Toggle on={on} onChange={onToggle} label={`Subscribe to ${label}`} />}
      />
    );
  };

  /** One disclosure row inside a section: Subscriptions and its event lists. The body mounts only while open. */
  const subItem = (
    title: string,
    cardKey: string,
    docsHref: string | undefined,
    actions: React.ReactNode,
    body: React.ReactNode,
  ) => {
    const open = expandedCards.has(cardKey);
    return (
      <AccordionItem
        id={cardKey}
        title={title}
        open={open}
        onOpenChange={() => toggleCard(cardKey)}
        actions={
          (docsHref || actions) && (
            <>
              {docsHref && <DocsLink path={docsHref} />}
              {actions}
            </>
          )
        }
      >
        {open && body}
      </AccordionItem>
    );
  };

  const sectionHeader = (
    title: string,
    collapsed: boolean,
    onToggle: () => void,
    docsHref?: string,
    icon?: React.ReactNode,
    subtitle?: string,
  ) => (
    <SectionHeader title={title} collapsed={collapsed} onToggle={onToggle} docsHref={docsHref} icon={icon} subtitle={subtitle} />
  );

  const referralUpdateOp = writeOps.find(
    (op: any) => op.sdkNamespace === "referral" && op.sdkMethod === "updateReferral",
  );
  const referralUpdateReason = referralUpdateOp
    ? apiOpReason(referralUpdateOp)
    : "This EHR doesn't implement it";
  const referralInputHint = !referralWriteId.trim()
    ? "Enter the referral ID to write to"
    : !referralWriteNotes.trim()
      ? "Enter the notes to write"
      : undefined;
  const referralWritesCard = (
    <div className={`updater-card ${referralUpdateReason ? "op-unavailable" : ""}`}>
      <div className="updater-card-header">
        referral.updateReferral (notes)
        <DeprecatedTag note={noteOf(referralUpdateOp?.deprecationStatus)} />
        <Badge size="sm" variant="purple" className="verb-badge">update</Badge>
        {apiOpLabel(referralUpdateOp) && (
          <Badge size="sm" variant="warning" className="op-status">{apiOpLabel(referralUpdateOp)}</Badge>
        )}
      </div>
      <div className="op-signature">
        Calls vimSDK.ehr.api.referral.updateReferral — the active EHR&apos;s
        apiAutomation handles the call. Independent of the user&apos;s current view.
      </div>
      <div className="input-group" style={{ marginBottom: "var(--space-sm)" }}>
        <Input
          type="text"
          value={referralWriteId}
          onChange={(e) => setReferralWriteId(e.target.value)}
          placeholder="Referral ID (required)"
        />
      </div>
      <div className="input-group" style={{ marginBottom: "var(--space-sm)" }}>
        <Input
          type="text"
          value={referralWriteNotes}
          onChange={(e) => setReferralWriteNotes(e.target.value)}
          placeholder="Notes"
        />
      </div>
      {!referralUpdateReason && referralInputHint && (
        <div className="op-reason">{referralInputHint}</div>
      )}
      <Hint block text={readOnly ? writeOffHint : referralUpdateReason ?? referralInputHint}>
        <Button
          variant="primary"
          onClick={executeUpdateReferral}
          style={{ width: "100%" }}
          disabled={readOnly || referralUpdateReason !== null || referralInputHint !== undefined}
        >
          Update Referral
        </Button>
      </Hint>
    </div>
  );

  const apiWritesEntity = procedureCodesOp?.entityTypeId ?? "encounter";
  const entityWriteOps = writeOps.filter((op: any) => op.entityTypeId === apiWritesEntity);
  const availableEntityWriteOps = entityWriteOps.filter((op: any) => apiOpReason(op) === null);
  const apiWritesCard = (
    <div className={`updater-card ${procedureCodesReason ? "op-unavailable" : ""}`}>
      <div className="updater-card-header">
        encounter.updateProcedureCodes (CPT)
        <DeprecatedTag note={noteOf(procedureCodesOp?.deprecationStatus)} />
        <Badge size="sm" variant="purple" className="verb-badge">update</Badge>
        {apiOpLabel(procedureCodesOp) && (
          <Badge size="sm" variant="warning" className="op-status">{apiOpLabel(procedureCodesOp)}</Badge>
        )}
      </div>
      <div className="op-signature">
        Calls vimSDK.ehr.api.encounter.updateProcedureCodes — the
        active EHR&apos;s apiAutomation handles the call. Independent of
        the user&apos;s current view.
      </div>
      <div className="input-group" style={{ marginBottom: "var(--space-sm)" }}>
        <Input
          type="text"
          value={cptEncounterId}
          onChange={(e) => setCptEncounterId(e.target.value)}
          placeholder="Encounter ID (required)"
        />
      </div>
      <div className="input-group" style={{ marginBottom: "var(--space-sm)" }}>
        <Input
          type="text"
          value={cptCode}
          onChange={(e) => setCptCode(e.target.value)}
          placeholder='CPT code (e.g. 99213) or JSON array [{"code":"99213"}]'
        />
      </div>
      {!procedureCodesReason && !cptEncounterId.trim() && (
        <div className="op-reason">Enter the encounter ID to write to</div>
      )}
      <Hint block text={readOnly ? writeOffHint : procedureCodesReason ??
          (!cptEncounterId.trim()
            ? "Enter the encounter ID to write to"
            : !cptCode.trim()
              ? "Enter a CPT code"
              : undefined)}>
        <Button
          variant="secondary"
          onClick={executeUpdateProcedureCodes}
          style={{ width: "100%" }}
          disabled={readOnly || procedureCodesReason !== null || !cptEncounterId.trim() || !cptCode.trim()}
        >
          Update Procedure Codes
        </Button>
      </Hint>
    </div>
  );

  const statusLine = `Connected via OAuth · SDK ${manifest?.version || "unknown"} · Manifest ${formatManifestVersion(vimSDK?.manifestVersion ?? null)}`;

  return (
    <>
      {vimSDK && manifest && (
        <>
          <div className="app-topbar" ref={topbarRef}>
            {openPatient && (
              <PatientHeader
                size="inline"
                name={openPatient.header.name}
                dateOfBirth={openPatient.header.dateOfBirth}
                sex={openPatient.header.sex}
                address={openPatient.header.address}
              />
            )}
            <NavTabs view={view} onNavigate={setView} />
            <InPageSearch rootSelector="#demo-search-root" open={searchOpen} onOpenChange={setSearchOpen} />
          </div>
          {view !== "main" && <StatusBanner text={statusLine} />}
        </>
      )}
      <TabPanel idPrefix={VIEW_TABS_ID} tabId={view}>
        {view !== "main" && vimSDK && manifest ? (
          <div id="demo-search-root" className={`subpage subpage-${view}`}>
            {view === "docs" && (
              <div className="subpage-actions">
                <CopyButton value={getDeveloperDocsUrl()} label="link" showLabel />
              </div>
            )}
            {view === "explorer" && <CapabilityAutoRunner sdk={vimSDK} manifest={manifest} readOnly={readOnly} />}
            {view === "docs" && <DocsView />}
            {view === "manifest" && (
              <ManifestView
                manifest={manifest}
                actions={<CopyButton value={JSON.stringify(manifest, null, 2)} label="manifest" />}
              />
            )}
          </div>
        ) : (
      <div id="demo-search-root" className="demo-container">

        <div className="demo-content">
          {readOnly && effectiveAccess && <ReadOnlyBadge />}
          <OverviewCard
            ehr={vimSDK?.sessionContext?.ehrType ?? null}
            sdkVersion={manifest?.version || "unknown"}
            manifestVersion={vimSDK?.manifestVersion ?? null}
            inContext={[...openEntityTypes].map((e) => entityLabel(manifest, e))}
          />
          {/* Read from EHR: subscriptions, what they delivered, and on-demand API reads */}
          <Card as="section" hover="shadow" className="section-collapsible">
            {sectionHeader(
              `Read from EHR (${readAvailable}/${readTotal})`,
              readCollapsed,
              () => setReadCollapsed(!readCollapsed),
              "/docs/app-sdk/ehr-connectivity/",
              <ArrowDownToLine size={12} />,
              "What the EHR tells your app, live and on demand",
            )}
            <div className={`section-content ${readCollapsed ? "collapsed" : ""}`}>
              <div className="section-inner">
                <Accordion>
                  {subItem(
                    `Subscriptions (${subscriptionAvailable}/${subscriptionTotal})`,
                    "__subscriptions",
                    "/docs/app-sdk/ehr-connectivity/",
                    subscriptionTotal > 0 &&
                      turnAllToggle(
                        allSubscriptionsOn,
                        (on) => {
                          setAllWorkflowEvents(on);
                          setAllContextEvents(on);
                        },
                        "subscriptions",
                      ),
                    <Accordion className="nested-accordion">
                      {subItem(
                        `Workflow events (${availableEvents.length}/${supportedEvents.length})`,
                        "__workflow",
                        "/docs/app-sdk/ehr-connectivity/workflow-events/",
                        supportedEvents.length > 0 && turnAllToggle(allWorkflowOn, setAllWorkflowEvents, "workflow events"),
                        <List className="event-list">
                          {supportedEvents.length === 0 ? (
                            <div className="empty-state">No workflow events available</div>
                          ) : (
                            supportedEvents.map((evt) =>
                              subscriptionRow(
                                evt.id,
                                evt.name || evt.id,
                                evt.description,
                                subscribedWorkflowEvents.has(evt.id),
                                () => toggleWorkflowEvent(evt.id),
                                noteOf(evt.deprecationStatus),
                                !firesHere(evt),
                              ),
                            )
                          )}
                        </List>
                      )}
                      {subItem(
                        `Context events (${availableContexts.length}/${supportedContexts.length})`,
                        "__context",
                        "/docs/app-sdk/ehr-connectivity/context/",
                        supportedContexts.length > 0 && turnAllToggle(allContextsOn, setAllContextEvents, "context events"),
                        <List className="event-list">
                          {supportedContexts.length === 0 ? (
                            <div className="empty-state">No context events available</div>
                          ) : (
                            supportedContexts.map((ctx) =>
                              subscriptionRow(
                                ctx.contextKey,
                                ctx.contextKey,
                                ctx.description,
                                subscribedContexts.has(ctx.contextKey),
                                () => toggleContextEvent(ctx.contextKey),
                                noteOf(supportedEvents.find((e) => e.id === ctx.eventType)?.deprecationStatus) ??
                                  noteOf(manifest?.supportedEntities.find((e) => e.type === ctx.entityType)?.deprecationStatus),
                                !firesHere(ctx),
                              ),
                            )
                          )}
                        </List>
                      )}
                    </Accordion>,
                  )}

                  <AccordionItem
                    id="__eventPreview"
                    title="Event preview"
                    aside={<CountBadge count={String(eventPreviews.length + contextChanges.length)} complete={false} />}
                    open={!eventPreviewCollapsed}
                    onOpenChange={(open) => setEventPreviewCollapsed(!open)}
                  >
                    {!eventPreviewCollapsed && (
                      <Accordion className="nested-accordion">
                        <EventPreviewList
                          id="__preview:workflow"
                          label="Workflow events"
                          entries={eventPreviews.map((event) => ({
                            key: event.key,
                            title: event.type,
                            meta: `${new Date(event.timestamp).toLocaleTimeString()} • ${event.streamType}`,
                            body: (
                              <CodeBlock
                                code={JSON.stringify(event.data, null, 2)}
                                lines={annotatedLines(event.data, workflowEventAnnotator(manifest, event.id))}
                                className="event-preview-body"
                              />
                            ),
                          }))}
                          emptyText="Open a patient, encounter, order or referral in the EHR."
                          onClear={() => setEventPreviews([])}
                          startCollapsed
                        />
                        <EventPreviewList
                          id="__preview:context"
                          label="Context changes"
                          entries={contextChanges.map((change) => ({
                            key: change.key,
                            title: (
                              <>
                                {change.contextKey}{" "}
                                <span className="event-preview-change">({change.changeType})</span>
                              </>
                            ),
                            meta: new Date(change.timestamp).toLocaleTimeString(),
                            body:
                              change.changeType === "closed" ? null : (
                                <CodeBlock
                                  code={JSON.stringify(change.currentData, null, 2)}
                                  lines={annotatedLines(
                                    change.currentData,
                                    contextAnnotator(manifest, change.contextKey.split(":").pop() ?? ""),
                                  )}
                                  className="event-preview-body"
                                />
                              ),
                          }))}
                          emptyText="Open a patient, encounter, order or referral in the EHR."
                          onClear={() => setContextChanges([])}
                        />
                      </Accordion>
                    )}
                  </AccordionItem>

                  <AccordionItem
                    id="__apiReads"
                    title={`API reads (${availableReadOps.length}/${readOps.length})`}
                    open={!apiReadsCollapsed}
                    onOpenChange={(open) => setApiReadsCollapsed(!open)}
                    actions={
                      readGroupsExpanded &&
                      !apiReadsCollapsed && (
                        <Button variant="secondary" size="sm" onClick={collapseReadGroups}>
                          Collapse all
                        </Button>
                      )
                    }
                  >
                    {apiReadsCollapsed ? null : readOps.length === 0 ? (
                      <div className="empty-state">
                        No read operations (getById / search) are available in this EHR&apos;s collection.
                      </div>
                    ) : (
                      <Accordion className="nested-accordion">
                        {orderedReadGroups.map(([entityType, ops]) => {
                          const available = ops.filter((op) => apiOpReason(op) === null);
                          return (
                            <CollapsibleCard
                              key={entityType}
                              id={`__read:${entityType}`}
                              title={`${entityLabel(manifest, entityType)} (${available.length}/${ops.length})`}
                              docsHref={readDocsHref(entityType)}
                              badge={openEntityTypes.has(entityType) && <Badge size="sm" variant="success">Open in EHR</Badge>}
                              expanded={expandedCards.has(`__read:${entityType}`)}
                              onToggle={() => toggleCard(`__read:${entityType}`)}
                            >
                              <div className="entity-card-ops">{ops.map(renderReadOp)}</div>
                            </CollapsibleCard>
                          );
                        })}
                      </Accordion>
                    )}
                  </AccordionItem>
                </Accordion>
              </div>
            </div>
          </Card>

          {/* Write to EHR */}
          <Card as="section" hover="shadow" className="section-collapsible">
            {sectionHeader(
              `Write to EHR (${availableWritebackEntries.length}/${writebackEntries.length})`,
              activeUpdatersCollapsed,
              () => setActiveUpdatersCollapsed(!activeUpdatersCollapsed),
              "/docs/app-sdk/ehr-connectivity/writeback/",
              <ArrowUpFromLine size={12} />,
              "Send notes and codes back into the chart",
            )}
            <div className={`section-content ${activeUpdatersCollapsed ? "collapsed" : ""}`}>
              <div className="section-inner">
                <div className="updater-summary-card">
                  <ToggleAllLabel
                    label={`Available updaters (${availableWritebackEntries.length}/${writebackEntries.length})`}
                    count={availableWritebackEntries.length + activeUpdaters.size}
                    allOn={allUpdatersOn || (availableWritebackEntries.length === 0 && activeUpdaters.size > 0)}
                    onToggle={(on) => setAllUpdaters(on && availableWritebackEntries.length > 0)}
                  />
                  <div className="section-actions">
                    <Hint text={writableUpdaters.length === 0
                          ? "No updater is writable in the current context"
                          : `Samples the ${writableUpdaters.length} field(s) writable in the current context`}>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => sampleAllUpdaters()}
                        disabled={writableUpdaters.length === 0}
                      >
                        Sample all ({writableUpdaters.length})
                      </Button>
                    </Hint>
                    <Hint text={readOnly ? writeOffHint : writableWithValue.length === 0
                          ? "No updater writable in the current context has a value"
                          : `Writes the ${writableWithValue.length} field(s) writable in the current context`}>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => void updateAllUpdaters()}
                        disabled={readOnly || updatingAll || writableWithValue.length === 0}
                      >
                        {updatingAll ? "Updating…" : `Update all (${writableWithValue.length})`}
                      </Button>
                    </Hint>
                  </div>
                </div>

                <Accordion>
                  {writebackEntries.length === 0 ? (
                    <div className="empty-state">No updaters available</div>
                  ) : (
                    orderedEntityGroups.map(([entityType, entries]) => {
                      const available = entries.filter(
                        (e) => unavailableReasons.get(`${e.entityType}:${e.fieldPath}`) === null,
                      );
                      const entityWritable = writableUpdaters.filter((u) => u.entityType === entityType);
                      const entityWithValue = writableWithValue.filter((u) => u.entityType === entityType);
                      const entityUpdaters = entries
                        .map((e) => activeUpdaters.get(entityType)?.get(`${e.entityType}:${e.fieldPath}`))
                        .filter((u): u is UpdaterInfo => u !== undefined);
                      return (
                        <CollapsibleCard
                          key={entityType}
                          id={entityType}
                          title={`${entityLabel(manifest, entityType)} (${available.length}/${entries.length})`}
                          docsHref={writeDocsHref(entityType)}
                          badge={isEntityOpen(entityType) && <Badge size="sm" variant="success">Open in EHR</Badge>}
                          expanded={expandedCards.has(entityType)}
                          onToggle={() => toggleCard(entityType)}
                          actions={
                            <>
                              <Hint text={entityWritable.length === 0
                                    ? groupReason(entries, "sample")
                                    : `Fill the ${entityWritable.length} writable ${entityType} field(s) with sample values`}>
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => sampleAllUpdaters(entityType)}
                                  disabled={entityWritable.length === 0}
                                >
                                  Sample ({entityWritable.length})
                                </Button>
                              </Hint>
                              <Hint text={readOnly ? writeOffHint : entityWritable.length === 0
                                    ? groupReason(entries, "update")
                                    : entityWithValue.length === 0
                                      ? "Sample or type a value first"
                                      : `Write the ${entityWithValue.length} ${entityType} field(s) that have a value`}>
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => void updateAllUpdaters(entityType)}
                                  disabled={readOnly || updatingAll || entityWithValue.length === 0}
                                >
                                  Update ({entityWithValue.length})
                                </Button>
                              </Hint>
                            </>
                          }
                          toggle={(available.length > 0 || entries.some(isUpdaterOn)) &&
                            turnAllToggle(
                              available.length > 0 && available.every(isUpdaterOn),
                              (on) => setAllUpdaters(on && available.length > 0, entityType),
                              entityType,
                            )}
                        >
                          <Accordion className="nested-accordion nested-card-top">
                            <CollapsibleCard
                              id={`__fields:${entityType}`}
                              title={`Fields (${available.length}/${entries.length})`}
                              expanded={expandedCards.has(`__fields:${entityType}`)}
                              onToggle={() => toggleCard(`__fields:${entityType}`)}
                            >
                              <List className="event-list">
                                {entries.map((upd) => {
                                  const reason = unavailableReasons.get(`${upd.entityType}:${upd.fieldPath}`) ?? null;
                                  const isActive = isUpdaterOn(upd);
                                  return (
                                    <ListRow
                                      key={`${upd.entityType}-${upd.fieldPath}`}
                                      className={`event-item ${reason ? "updater-unavailable" : ""}`}
                                      icon={<PenLine />}
                                      title={
                                        <Tooltip label={upd.fieldPath}>
                                          <span className="event-name-label">{upd.fieldPath}</span>
                                        </Tooltip>
                                      }
                                      badge={<DeprecatedTag note={fieldDeprecation(manifest, upd.entityType, upd.fieldPath)} />}
                                      meta={
                                        reason
                                          ? unavailableReasonText(reason, upd.entityType, "write")
                                          : upd.disruptive
                                            ? "Requires permission"
                                            : "Writable now"
                                      }
                                      actions={
                                        <Toggle
                                          on={isActive}
                                          disabled={reason !== null && !isActive}
                                          onChange={() => toggleUpdater(upd.entityType, upd.fieldPath, "")}
                                          label={`Write ${upd.fieldPath}`}
                                        />
                                      }
                                    />
                                  );
                                })}
                              </List>
                            </CollapsibleCard>
                          </Accordion>
                          {entityUpdaters.length === 0 && (
                            <p className="empty-state">No field is turned on. Open Fields above to turn some on.</p>
                          )}
                          {entityUpdaters.map((updater) => {
                            const key = `${updater.entityType}:${updater.fieldPath}`;
                            const cap = updaterCapability(updater);
                            const detected = cap?.available ?? false;
                            const { modes } = writeModesFor(
                              manifest,
                              updater.entityType,
                              updater.fieldPath,
                              declaredModesFor(updater.entityType),
                            );
                            const selectedMode = modeFor(updater);
                            return (
                              <div key={key} className={`updater-card ${!detected ? "disabled" : ""}`}>
                                <div className="updater-card-header">
                                  {updater.fieldPath}
                                  <DeprecatedTag note={fieldDeprecation(manifest, updater.entityType, updater.fieldPath)} />
                                  {!detected && (
                                    <span className="updater-warning">
                                      ({cap?.reason === "not_granted"
                                        ? "not granted to this app"
                                        : cap?.reason === "not_configured"
                                          ? "not configured in this EHR"
                                          : "not in context"})
                                    </span>
                                  )}
                                </div>
                                <Input
                                  type="text"
                                  value={updater.value}
                                  onChange={(e) => updateUpdaterValue(entityType, key, e.target.value)}
                                  placeholder="Enter value..."
                                  disabled={!detected}
                                />
                                <div className="update-row">
                                  <Hint text="Fill a sample value in the format this field expects">
                                    <Button
                                      variant="secondary"
                                      size="sm"
                                      onClick={() =>
                                        updateUpdaterValue(
                                          entityType,
                                          key,
                                          sampleValueFor(manifest, updater.entityType, updater.fieldPath),
                                        )
                                      }
                                      disabled={!detected}
                                    >
                                      Sample
                                    </Button>
                                  </Hint>
                                  <SegmentedControl
                                    ariaLabel="Write mode"
                                    value={selectedMode}
                                    onChange={(mode) => setWriteModeChoice((prev) => ({ ...prev, [key]: mode }))}
                                    options={(["override", "append"] as const).map((mode) => {
                                      const offered = modes.includes(mode);
                                      return {
                                        value: mode,
                                        label: mode === "override" ? "Override" : "Append",
                                        disabled: !detected,
                                        disabledReason: offered
                                          ? undefined
                                          : mode === "override"
                                            ? "Writes to this list add items; it has no replace mode"
                                            : "No append mode is declared for this field, so a write replaces it",
                                      };
                                    })}
                                  />
                                  <Hint text={readOnly ? writeOffHint : undefined}>
                                    <Button
                                      variant="secondary"
                                      size="sm"
                                      className="update-row-submit"
                                      onClick={() => executeUpdate(updater)}
                                      disabled={readOnly || !detected}
                                    >
                                      Update
                                    </Button>
                                  </Hint>
                                  <IconButton
                                    variant="secondary"
                                    size="sm"
                                    className="update-row-icon-submit"
                                    label="Update"
                                    icon={<Send />}
                                    onClick={() => executeUpdate(updater)}
                                    disabled={readOnly || !detected}
                                    disabledReason={readOnly ? writeOffHint : undefined}
                                  />
                                </div>
                              </div>
                            );
                          })}
                          {entityType === "referral" && referralUpdateOp && (
                            <>
                              <div className="demo-card-label api-writes-label">API writes</div>
                              {referralWritesCard}
                            </>
                          )}
                          {entityType === apiWritesEntity && (
                            <>
                              <div className="demo-card-label api-writes-label">
                                API writes ({availableEntityWriteOps.length}/{entityWriteOps.length})
                                <InfoTip label="About API writes">
                                  <code>sdk.ehr.api.&lt;entity&gt;.&lt;method&gt;()</code> writes by record ID, on EHRs that implement it.
                                </InfoTip>
                              </div>
                              {apiWritesCard}
                            </>
                          )}
                        </CollapsibleCard>
                      );
                    })
                  )}

                  {!orderedEntityGroups.some(([entityType]) => entityType === apiWritesEntity) && (
                    <CollapsibleCard
                      id="__api_writes"
                      title={`API writes (${availableEntityWriteOps.length}/${entityWriteOps.length})`}
                      info={<><code>sdk.ehr.api.&lt;entity&gt;.&lt;method&gt;()</code> writes by record ID, on EHRs that implement it.</>}
                      expanded={expandedCards.has("__api_writes")}
                      onToggle={() => toggleCard("__api_writes")}
                    >
                      {apiWritesCard}
                    </CollapsibleCard>
                  )}

                  {referralUpdateOp && !orderedEntityGroups.some(([entityType]) => entityType === "referral") && (
                    <CollapsibleCard
                      id="__referral_api_writes"
                      title="Referral API writes"
                      info={<><code>sdk.ehr.api.referral.updateReferral()</code> writes by referral ID, on EHRs that implement it.</>}
                      expanded={expandedCards.has("__referral_api_writes")}
                      onToggle={() => toggleCard("__referral_api_writes")}
                    >
                      {referralWritesCard}
                    </CollapsibleCard>
                  )}
                </Accordion>
              </div>
            </div>
          </Card>

          {/* Hub Controls */}
          <Card as="section" hover="shadow" className="section-collapsible">
            {sectionHeader(
              "Hub Controls",
              hubControlsCollapsed,
              () => setHubControlsCollapsed(!hubControlsCollapsed),
              "/docs/app-sdk/vim-hub/",
              <Bell size={12} />,
              "Your app's icon, badges and notifications in the hub",
            )}
            <div
              className={`section-content ${hubControlsCollapsed ? "collapsed" : ""}`}
            >
              <div className="section-inner">
                <div className="demo-card-section">
                  <div className="demo-card-label">Activation Status</div>
                  <SegmentedControl
                    ariaLabel="Activation status"
                    value={hubActivationStatus}
                    onChange={hubSetActivationStatus}
                    options={[
                      { value: "ENABLED", label: "Enabled" },
                      { value: "LOADING", label: "Loading" },
                      { value: "DISABLED", label: "Disabled" },
                    ]}
                  />
                </div>

                <div className="demo-card-section">
                  <div className="demo-card-label">Tooltip Text</div>
                  <div className="input-group">
                    <Input
                      type="text"
                      value={tooltipText}
                      onChange={(e) => setTooltipText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") hubApplyTooltip();
                      }}
                      placeholder="Enter tooltip text, then Set"
                    />
                    <Button
                      variant="secondary"
                      onClick={hubApplyTooltip}
                    >
                      Set
                    </Button>
                    <Button variant="secondary" onClick={hubClearTooltip}>
                      Clear
                    </Button>
                  </div>
                  <p className="tooltip-applied" aria-live="polite">
                    Hub shows:{" "}
                    {appliedTooltipText ? (
                      <code>{appliedTooltipText}</code>
                    ) : (
                      "app name (default)"
                    )}
                    {tooltipText !== appliedTooltipText &&
                      tooltipText.trim() &&
                      " · Enter to apply"}
                  </p>
                </div>

                <div className="demo-card-section">
                  <div className="demo-card-label">
                    Notification Badge
                    <InfoTip label="About the notification badge">
                      <code>set(count)</code> shows the count; <code>set(0)</code> shows a badge with no number.
                      Turn it off to call <code>hide()</code>.
                    </InfoTip>
                  </div>
                  <div className="input-group">
                    <Toggle
                      on={notificationBadgeActive}
                      onChange={hubToggleNotificationBadge}
                      label="Show notification badge"
                    >
                      {notificationBadgeActive ? "Showing" : "Hidden"}
                    </Toggle>
                    <Input
                      type="number"
                      value={notificationBadgeCount}
                      min={0}
                      onChange={(e) =>
                        hubChangeNotificationBadgeCount(Math.max(0, parseInt(e.target.value) || 0))
                      }
                      className="input-number"
                      style={{ marginLeft: "auto" }}
                    />
                  </div>
                </div>

                <div className="demo-card-section demo-badge-row">
                  <div>
                    <div className="demo-card-label">Microphone Badge</div>
                    <Toggle on={microphoneBadgeActive} onChange={hubToggleMicrophoneBadge} label="Show microphone badge">
                      {microphoneBadgeActive ? "Showing" : "Hidden"}
                    </Toggle>
                  </div>

                  <div>
                    <div className="demo-card-label">Camera Badge</div>
                    <Toggle on={cameraBadgeActive} onChange={hubToggleCameraBadge} label="Show camera badge">
                      {cameraBadgeActive ? "Showing" : "Hidden"}
                    </Toggle>
                  </div>
                </div>

                <div className="demo-card-section">
                  <div className="demo-card-label">Push Notification</div>
                  <Input
                    type="text"
                    value={pushNotificationText}
                    onChange={(e) => setPushNotificationText(e.target.value)}
                    placeholder="Notification text..."
                    style={{ marginBottom: "var(--space-sm)" }}
                  />
                  <div className="input-group">
                    <Input
                      type="number"
                      value={pushNotificationTimeout}
                      onChange={(e) =>
                        setPushNotificationTimeout(parseInt(e.target.value) || 12)
                      }
                      placeholder="Timeout (sec)"
                      className="input-number"
                    />
                    <Button
                      variant="secondary"
                      onClick={hubShowPushNotification}
                      style={{ flex: 1 }}
                    >
                      Show
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={hubHidePushNotification}
                    >
                      Hide
                    </Button>
                  </div>
                </div>

                <div className="demo-card-section">
                  <div className="demo-card-label">
                    Multi-notification testing
                  </div>
                  {/* Fire N at once */}
                  <div style={{ marginBottom: "var(--space-sm)" }}>
                    <div className="field-hint">
                      Fire burst (timeout 30s each)
                    </div>
                    <div className="btn-group">
                      {[1, 2, 3, 4, 5, 6].map((n) => (
                        <Button
                          variant="secondary"
                          size="sm"
                          key={n}
                          onClick={() => hubFireCount(n)}
                        >
                          ×{n}
                        </Button>
                      ))}
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={hubHidePushNotification}
                      >
                        Hide all
                      </Button>
                    </div>
                  </div>
                  {/* Individual presets */}
                  <div className="field-hint">
                    Individual presets
                  </div>
                  <div className="preset-list">
                    {MULTI_NOTIF_PRESETS.map((preset, i) => (
                      <Button
                        variant="secondary"
                        size="sm"
                        className="preset-row"
                        key={i}
                        onClick={() => hubFirePreset(i)}
                      >
                        <span className="preset-index">{i + 1}</span>
                        <span className={`preset-dot preset-dot-${"type" in preset ? preset.type : "plain"}`} aria-hidden="true" />
                        {preset.label}
                      </Button>
                    ))}
                  </div>
                </div>

                <div className="demo-card-section" ref={deviceSectionRef}>
                  <div className="demo-card-label">
                    Microphone &amp; video
                    <InfoTip label="About microphone and video">
                      Calls <code>navigator.mediaDevices.getUserMedia()</code>. The hub delegates the device only when the
                      manifest turns on Allow Microphone / Allow Video Capture; Chrome then asks the provider the first time.
                    </InfoTip>
                  </div>
                  <DeviceAccessControls
                    addLog={addLog}
                    sdk={vimSDK}
                    onResume={() => {
                      setHubControlsCollapsed(false);
                      setRevealDevices(true);
                    }}
                    onMicrophoneLiveChange={setMicrophoneBadge}
                    onCameraLiveChange={setCameraBadge}
                  />
                </div>

                <div className="demo-card-section">
                  <div className="demo-card-label">App Control</div>
                  <Button
                    variant="danger"
                    onClick={hubCloseApp}
                    style={{ width: "100%" }}
                  >
                    Close App
                  </Button>
                </div>

                <div className="demo-card-section">
                  <div className="demo-card-label">App State Subscription</div>
                  {!appStateSubscribed ? (
                    <Button
                      variant="secondary"
                      onClick={hubSubscribeAppState}
                      style={{ width: "100%" }}
                    >
                      Subscribe
                    </Button>
                  ) : (
                    <>
                      <div className="status-panel">
                        <div className="status-panel-head">
                          <span
                            className={`status-line ${appStateIsOpen === null ? "is-waiting" : appStateIsOpen ? "is-live" : "is-off"}`}
                            aria-live="polite"
                          >
                            <StatusDot tone={appStateIsOpen ? "success" : "neutral"} motion={appStateIsOpen === null ? "blink" : "none"} />
                            {appStateIsOpen === null
                              ? "Waiting for a change"
                              : appStateIsOpen
                                ? "App is open"
                                : "App is closed"}
                          </span>
                          <Button variant="secondary" size="sm" onClick={hubUnsubscribeAppState}>
                            Unsubscribe
                          </Button>
                        </div>
                        {appStateLog.length > 0 && (
                          <ol className="status-history">
                            {appStateLog.map((entry, i) => (
                              <li key={i} className="status-history-row">
                                <span className="log-timestamp">{entry.timestamp}</span>
                                <Badge variant={entry.isOpen ? "success" : "neutral"}>
                                  {entry.isOpen ? "Opened" : "Closed"}
                                </Badge>
                                {entry.trigger && <span className="log-trigger">{entry.trigger}</span>}
                              </li>
                            ))}
                          </ol>
                        )}
                      </div>
                    </>
                  )}
                </div>

                <div className="demo-card-section">
                  <div className="demo-card-label">
                    Color Scheme
                    <InfoTip label="About the color scheme">
                      <code>hub.colorScheme</code> reports the light or dark theme the clinician chose for the Vim Hub.
                      The app can follow it or pick its own theme; the Hub&apos;s theme is the clinician&apos;s to change.
                    </InfoTip>
                  </div>
                  <div className="section-hint" style={{ marginBottom: "var(--space-xs)" }}>
                    This app&apos;s theme
                  </div>
                  <SegmentedControl
                    className="theme-choice"
                    ariaLabel="App theme"
                    value={appTheme}
                    onChange={chooseAppTheme}
                    options={[
                      { value: "hub", label: "Follow Hub" },
                      { value: "light", label: "Light" },
                      { value: "dark", label: "Dark" },
                    ]}
                  />
                  {!vimSDK?.hub.colorScheme ? (
                    <div className="section-hint">
                      This extension doesn&apos;t report a color scheme: <code>hub.colorScheme</code> is undefined.
                    </div>
                  ) : (
                    <>
                      <div style={{ display: "flex", gap: "var(--space-sm)", marginBottom: "var(--space-sm)" }}>
                        <Button variant="secondary" onClick={hubReadColorScheme} style={{ flex: 1 }}>
                          Read current
                        </Button>
                        {!colorSchemeSubscribed ? (
                          <Button variant="secondary" onClick={hubSubscribeColorScheme} style={{ flex: 1 }}>
                            Subscribe
                          </Button>
                        ) : (
                          <Button variant="secondary" onClick={hubUnsubscribeColorScheme} style={{ flex: 1 }}>
                            Unsubscribe
                          </Button>
                        )}
                      </div>
                      {(colorSchemeRead || colorSchemeSubscribed) && (
                        <div className="updater-card" style={{ marginBottom: "var(--space-sm)" }}>
                          {colorSchemeRead && (
                            <div style={{ marginBottom: "var(--space-xs)" }}>
                              Current: <strong>{colorSchemeRead.scheme}</strong>{" "}
                              <span className="log-timestamp">read at {colorSchemeRead.timestamp}</span>
                            </div>
                          )}
                          {colorSchemeSubscribed && colorSchemeLog.length === 0 && (
                            <div className="section-hint" style={{ margin: 0 }}>
                              Subscribed. Switch the Hub&apos;s light/dark toggle to see changes.
                            </div>
                          )}
                          {colorSchemeLog.map((entry, i) => (
                            <div key={i} className="log-entry">
                              <span className="log-timestamp">{entry.timestamp}</span>
                              <span style={{ fontWeight: "var(--font-semibold)" }}>changed → {entry.scheme}</span>
                            </div>
                          ))}
                        </div>
                      )}
                      <CodeBlock code={COLOR_SCHEME_SNIPPET} />
                    </>
                  )}
                </div>
              </div>
            </div>
          </Card>

          <SessionContextPanel
            sessionContext={vimSDK?.sessionContext ?? null}
            addLog={addLog}
          />

          <Card as="section" hover="shadow" className="section-collapsible">
            {sectionHeader(
              "Worker App",
              workerCollapsed,
              () => setWorkerCollapsed(!workerCollapsed),
              "/docs/app-sdk/worker-apps/",
              <Cpu size={12} />,
              "Work that keeps running when the panel is closed",
            )}
            <div className={`section-content ${workerCollapsed ? "collapsed" : ""}`}>
              <div className="section-inner">
                <div className="worker-panel">
                  <div className="worker-panel-head">
                    <span className={`worker-state ${workerData ? "is-live" : "is-waiting"}`} aria-live="polite">
                      <StatusDot tone={workerData ? "success" : "neutral"} motion={workerData ? "none" : "blink"} />
                      {workerData ? "Worker is running" : "Waiting for the Worker…"}
                    </span>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={refreshWorkerData}
                      disabled={!appEventsSupported}
                    >
                      Refresh
                    </Button>
                  </div>
                  {workerData && (
                    <KeyValueList className="worker-kv">
                      <KeyValue label="Refresh #">{workerData.refreshCount}</KeyValue>
                      <KeyValue label="Generated">{new Date(workerData.generatedAt).toLocaleTimeString()}</KeyValue>
                      <KeyValue label="Token">{workerData.token}</KeyValue>
                    </KeyValueList>
                  )}
                  <div className="worker-panel-foot">
                    <Badge variant={appEventsSupported ? "success" : "neutral"} dot>
                      appEvents {appEventsSupported ? "supported" : "not supported"}
                    </Badge>
                    {!appEventsSupported && <span className="field-hint">Refresh needs an extension that sends appEvents.</span>}
                  </div>
                </div>
              </div>
            </div>
          </Card>

          {/* Activity Log */}
          <Card as="section" hover="shadow" className="section-collapsible">
            {sectionHeader(
              `Activity Log (${logEntries.length})`,
              activityLogCollapsed,
              () => setActivityLogCollapsed(!activityLogCollapsed),
              undefined,
              <Activity size={12} />,
              "Everything the SDK did, newest first",
            )}
            <div
              className={`section-content ${activityLogCollapsed ? "collapsed" : ""}`}
            >
              <div className="section-inner">
                <div className="log-toolbar">
                  <div className="field-hint">
                    {logEntries.length} log entr
                    {logEntries.length !== 1 ? "ies" : "y"}
                  </div>
                  {logEntries.length > 0 && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setLogEntries([])}
                    >
                      Clear
                    </Button>
                  )}
                </div>
                <div className="activity-log">
                  {logEntries.length === 0 ? (
                    <p className="empty-state">No activity yet</p>
                  ) : (
                    logEntries.map((entry, index) => (
                      <div key={index} className={`log-entry ${entry.type}`}>
                        <span className="log-timestamp">{entry.timestamp}</span>{" "}
                        {entry.message}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </Card>

          <Card as="section" hover="shadow" className="fork-card">
            <ListRow
              icon={<GithubIcon />}
              title="Start from this app"
              meta="Fork the source and make it yours."
              actions={
                <Button variant="secondary" size="sm" onClick={() => setRedirectUrl(DEMO_APP_REPO_URL)}>
                  Get code
                </Button>
              }
            />
          </Card>
        </div>

      </div>
        )}
      </TabPanel>

      {redirectUrl && (
        <Modal
          onClose={() => setRedirectUrl(null)}
          title="Fork this app"
          subtitle="A working Vim app you can build on today."
          icon={<GithubIcon />}
          maxWidth={360}
          className="redirect-modal"
          footer={
            <>
              <a
                href={redirectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({ variant: "secondary" })}
                data-ui="button"
                onClick={() => addLog("Link: opening the template repo (target=_blank)", "info")}
              >
                Open ↗
              </a>
              <Button variant="accent" onClick={() => copyRedirect("command", DEMO_APP_FORK_COMMAND)}>
                {redirectCopy?.target === "command" && redirectCopy.ok ? "Copied ✓" : "Copy command"}
              </Button>
            </>
          }
        >
          <ul className="redirect-points">
            <li>OAuth launch and token exchange, end to end</li>
            <li>Live EHR context, reads and writes for your manifest</li>
            <li>A Worker App that sends pushes like the one you clicked</li>
          </ul>
          <code className="redirect-url">
            {DEMO_APP_FORK_COMMAND.split(" ").map((token, i) => (
              <Fragment key={i}>
                {i > 0 ? " " : ""}
                <span className="redirect-token">{token}</span>
              </Fragment>
            ))}
          </code>
          {redirectCopy && !redirectCopy.ok && (
            <p className="redirect-hint">
              Copy failed. Select it manually:{" "}
              <code className="redirect-url">{DEMO_APP_FORK_COMMAND}</code>
            </p>
          )}
        </Modal>
      )}

    </>
  );
}

/**
 * Main App Page with Suspense boundary
 */
export default function AppPage() {
  return (
    <Suspense
      fallback={
        <BlueprintLoader />
      }
    >
      <AppPageContent />
    </Suspense>
  );
}
