'use client';

import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { AppManifest, VimSDK } from '@vimconnect/app-sdk';
import { DeprecatedTag } from '@/components/DeprecatedTag';
import { Hint } from '@/components/Hint';
import { RawOutput } from '@/components/RawOutput';
import { Toggle } from '@/components/Toggle';
import { Notice, StatusLine } from '@/components/Notice';
import { Select } from '@/components/Select';
import { annotatedLines, apiResultAnnotator, contextAnnotator, noteOf, workflowEventAnnotator, type JsonLine } from '@/lib/annotated-json';
import {
  asEntityObject,
  buildMissingOps,
  computeCompleteness,
  entityFieldsByType,
  resolveBinding,
  withMissingFields,
  type Binding,
  type ContextStore,
  type RunnableOp,
} from '@/lib/capability-engine';
import {
  buildAutoRunnerPlan,
  createAutoRunnerEngine,
  errorMessage,
  initialAutoRunnerState,
  type AutoRunnerActions,
  type AutoRunnerEngine,
  type AutoRunnerPlan,
  type AutoRunnerState,
  type EventRow,
  type LogRow,
  type OpResult,
  type OpState,
  type Results,
  type WritebackMode,
  type WritebackTarget,
} from '@/lib/auto-runner-engine';
import { createAppSurface } from '@/lib/auto-runner-surfaces';
import {
  AUTO_RUNNER_COMMAND_EVENT,
  AUTO_RUNNER_CONTEXT_KEY,
  AUTO_RUNNER_EVENTS_KEY,
  AUTO_RUNNER_LOG_KEY,
  AUTO_RUNNER_STATUS_KEY,
  RESULT_BUCKET_COUNT,
  mergeBuckets,
  resultBucketKey,
  type AutoRunnerCommand,
  type AutoRunnerStatus,
} from '@/lib/offscreen-auto-runner-protocol';
import { Badge, Button, Card, CollapsibleChipList, Input, PageHeader, SegmentedControl, Textarea } from '@vim-connect/ui';

type OperationEntry = NonNullable<AppManifest['operations']>[number];

type RunnerMode = 'app' | 'offscreen';

type WorkerPhase = 'waiting' | 'starting' | 'running';

interface AutoRunner extends AutoRunnerActions {
  state: AutoRunnerState;
}

type CapabilityAutoRunnerProps = {
  /** An already-initialized SDK session — the host page owns OAuth/init. */
  sdk: VimSDK;
  manifest: AppManifest;
  /** The account's Read only setting: writebacks and disruptive calls refuse, and the Offscreen worker, which this page cannot gate, is off. */
  readOnly?: boolean;
  /** Switch back to the classic demo. When set, a control renders in the header. */
  onSwitchMode?: () => void;
};

type RunnerChrome = {
  manifest: AppManifest;
  plan: AutoRunnerPlan;
  mode: RunnerMode;
  onModeChange: (mode: RunnerMode) => void;
  offscreenUnavailable: string | null;
  readOnly: boolean;
  onSwitchMode?: () => void;
};

function writeFieldsHint(entry: OperationEntry | undefined): string {
  const meta = entry?.metadata;
  if (!meta) return '';
  if (meta.type === 'updateById') return meta.updateableFields.join(', ');
  if (meta.type === 'create') return [...meta.requiredFields, ...meta.optionalFields.map((f) => `${f}?`)].join(', ');
  return '';
}

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function CapabilityAutoRunner({ sdk, manifest, readOnly = false, onSwitchMode }: CapabilityAutoRunnerProps) {
  const [mode, setMode] = useState<RunnerMode>('app');
  const plan = useMemo(() => buildAutoRunnerPlan(manifest), [manifest]);
  const chrome: RunnerChrome = {
    manifest,
    plan,
    mode,
    onModeChange: setMode,
    readOnly,
    offscreenUnavailable: readOnly
      ? 'Actions are off for this account, and the Worker App cannot be limited to reads'
      : sdk.appEvents ? null : 'This extension does not support appEvents, so the UI App cannot reach its Worker App',
    onSwitchMode,
  };
  return mode === 'app' || readOnly ? <AppAutoRunner sdk={sdk} {...chrome} /> : <OffscreenAutoRunner sdk={sdk} {...chrome} />;
}

function AppAutoRunner({ sdk, ...chrome }: RunnerChrome & { sdk: VimSDK }) {
  const runner = useAppAutoRunner(sdk, chrome.plan, chrome.readOnly);
  return <AutoRunnerView runner={runner} {...chrome} />;
}

function OffscreenAutoRunner({ sdk, ...chrome }: RunnerChrome & { sdk: VimSDK }) {
  const { runner, phase, error, relayErrors } = useOffscreenAutoRunner(sdk, chrome.plan);
  return (
    <AutoRunnerView runner={runner} {...chrome} notice={<WorkerNotice phase={phase} error={error} relayErrors={relayErrors} />} />
  );
}

function useAppAutoRunner(sdk: VimSDK, plan: AutoRunnerPlan, readOnly: boolean): AutoRunner {
  const [state, setState] = useState(initialAutoRunnerState);
  const engineRef = useRef<AutoRunnerEngine | null>(null);

  useEffect(() => {
    const engine = createAutoRunnerEngine(plan, createAppSurface(sdk, { readOnly }), setState);
    engineRef.current = engine;
    engine.start();
    return () => engine.stop();
  }, [sdk, plan, readOnly]);

  const actions = useMemo<AutoRunnerActions>(
    () => ({
      runRead: (opKey) => engineRef.current?.runRead(opKey),
      runWrite: (opKey, payloadText) => engineRef.current?.runWrite(opKey, payloadText),
      runWriteback: (target, value, mode) => engineRef.current?.runWriteback(target, value, mode),
      setAutoRunDisruptive: (value) => engineRef.current?.setAutoRunDisruptive(value),
    }),
    [],
  );
  return { state, ...actions };
}

/** Drives a run inside the Worker App: commands go out over appEvents, its state comes back over workerState. */
function useOffscreenAutoRunner(
  sdk: VimSDK,
  plan: AutoRunnerPlan,
): { runner: AutoRunner; phase: WorkerPhase; error: string | null; relayErrors: string[] } {
  const [state, setState] = useState(initialAutoRunnerState);
  const [phase, setPhase] = useState<WorkerPhase>('waiting');
  const [error, setError] = useState<string | null>(null);
  const [relayErrors, setRelayErrors] = useState<string[]>([]);
  const sendRef = useRef<(command: AutoRunnerCommand) => void>(() => {});

  useEffect(() => {
    const appEvents = sdk.appEvents;
    if (!appEvents) return;
    const runId = crypto.randomUUID();
    const send = (command: AutoRunnerCommand) => {
      try {
        appEvents.send(AUTO_RUNNER_COMMAND_EVENT, command);
      } catch (err) {
        setError(errorMessage(err));
      }
    };
    sendRef.current = send;

    const buckets: Array<Results | null> = new Array(RESULT_BUCKET_COUNT).fill(null);
    // Preempts another UI's run at most once.
    let tookOver = false;
    const unsubscribes = [
      sdk.workerState.on<AutoRunnerStatus>(AUTO_RUNNER_STATUS_KEY, (_prev, status) => {
        if (status?.runId === runId) {
          setPhase('running');
          setRelayErrors(status.relayErrors ?? []);
          setState((s) => ({ ...s, autoRunDisruptive: status.autoRunDisruptive }));
        } else if (status?.runId == null || !tookOver) {
          tookOver = true;
          setPhase('starting');
          send({ type: 'start', runId, plan });
        }
      }),
      sdk.workerState.on<ContextStore>(AUTO_RUNNER_CONTEXT_KEY, (_prev, contextStore) =>
        setState((s) => ({ ...s, contextStore: contextStore ?? {} })),
      ),
      sdk.workerState.on<EventRow[]>(AUTO_RUNNER_EVENTS_KEY, (_prev, events) => setState((s) => ({ ...s, events: events ?? [] }))),
      sdk.workerState.on<LogRow[]>(AUTO_RUNNER_LOG_KEY, (_prev, log) => setState((s) => ({ ...s, log: log ?? [] }))),
      ...buckets.map((_, bucket) =>
        sdk.workerState.on<Results>(resultBucketKey(bucket), (_prev, contents) => {
          buckets[bucket] = contents;
          setState((s) => ({ ...s, results: mergeBuckets(buckets) }));
        }),
      ),
    ];

    return () => {
      for (const unsubscribe of unsubscribes) unsubscribe();
      send({ type: 'stop', runId });
    };
  }, [sdk, plan]);

  const actions = useMemo<AutoRunnerActions>(
    () => ({
      runRead: (opKey) => sendRef.current({ type: 'runRead', opKey }),
      runWrite: (opKey, payloadText) => sendRef.current({ type: 'runWrite', opKey, payloadText }),
      runWriteback: (target, value, mode) => sendRef.current({ type: 'runWriteback', target, value, mode }),
      setAutoRunDisruptive: (value) => sendRef.current({ type: 'setAutoRunDisruptive', value }),
    }),
    [],
  );
  return { runner: { state, ...actions }, phase, error, relayErrors };
}

function AutoRunnerView({
  runner,
  manifest,
  plan,
  mode,
  onModeChange,
  offscreenUnavailable,
  onSwitchMode,
  notice,
}: RunnerChrome & { runner: AutoRunner; notice?: ReactNode }) {
  const { contextStore, events, results, log, autoRunDisruptive } = runner.state;
  const [writePayloads, setWritePayloads] = useState<Record<string, string>>({});
  const [writebackInputs, setWritebackInputs] = useState<Record<string, { value: string; mode: WritebackMode }>>({});

  const readOps = useMemo(() => plan.ops.filter((o) => o.isRead), [plan]);
  const writeOps = useMemo(() => plan.ops.filter((o) => !o.isRead), [plan]);
  const opEntryByKey = useMemo(() => {
    const map = new Map<string, OperationEntry>();
    for (const op of manifest.operations ?? []) map.set(`${op.sdkNamespace}.${op.sdkMethod}`, op);
    return map;
  }, [manifest]);
  const writebackTargets = useMemo<WritebackTarget[]>(
    () =>
      Object.entries(manifest.contextWriteback ?? {}).flatMap(([entity, cfg]) =>
        (cfg.update?.updatableFields ?? []).map((field) => ({ entity, field, disruptive: cfg.update?.disruptive ?? false })),
      ),
    [manifest],
  );
  const entityFields = useMemo(() => entityFieldsByType(manifest), [manifest]);
  const missingReads = useMemo(() => buildMissingOps(manifest).filter((o) => o.isRead), [manifest]);
  const missingWrites = useMemo(() => buildMissingOps(manifest).filter((o) => !o.isRead), [manifest]);

  const contextEntries = Object.values(contextStore);
  const counts = [
    { label: `${manifest.supportedEvents?.length ?? 0} events` },
    { label: `${manifest.supportedContexts?.length ?? 0} contexts` },
    { label: `${readOps.length} reads` },
    { label: `${writeOps.length} writes` },
    { label: `${writebackTargets.length} writeback fields` },
    { label: `${contextEntries.length} in context`, live: true },
  ];

  return (
    <div className="xp-container">
      <PageHeader
        size="compact"
        title="SDK Capability Auto-Runner"
        subtitle={
          mode === 'app'
            ? 'Subscribes to every event & context, and fires each read the instant the context supplies its inputs.'
            : 'Does the same from inside the offscreen Worker App: the worker subscribes, fires the reads and runs every action, so whatever fails here is what a worker cannot do.'
        }
        actions={
          <>
            {onSwitchMode && (
              <Button variant="secondary" size="sm" onClick={onSwitchMode}>
                ← Classic demo
              </Button>
            )}
            <SegmentedControl
              ariaLabel="Where the runner executes"
              value={mode}
              onChange={onModeChange}
              options={[
                { value: 'app', label: 'In app' },
                { value: 'offscreen', label: 'Offscreen', disabledReason: offscreenUnavailable ?? undefined },
              ]}
            />
            <Badge variant="success" dot>
              Connected · v{manifest.version ?? '?'}
            </Badge>
            <Toggle on={autoRunDisruptive} onChange={runner.setAutoRunDisruptive} label="Auto-run disruptive reads">
              Auto-run disruptive reads
            </Toggle>
          </>
        }
      />

      {notice}

      <div className="xp-chips">
        {counts.map((c) => (
          <Badge key={c.label} size="sm" variant={c.live ? 'info' : 'neutral'}>
            {c.label}
          </Badge>
        ))}
      </div>

      {/* Context */}
      <section className="xp-section">
        <h2 className="xp-section-title">Context</h2>
        {contextEntries.length === 0 ? (
          <p className="empty-state">No entities in context yet — open a chart / encounter in the EHR.</p>
        ) : (
          <div className="xp-grid">
            {contextEntries.map((entry) => (
              <Card key={entry.entityType} hover="shadow" className="xp-card">
                <div className="xp-card-head">
                  <span className="xp-card-title">{entry.entityType}</span>
                  <span className="xp-mono xp-dim">{entry.id ?? 'no id'}</span>
                </div>
                <div className="xp-card-meta">updated {entry.at}</div>
                <RawOutput
                  value={JSON.stringify(entry.data, null, 2)}
                  lines={annotatedLines(entry.data, contextAnnotator(manifest, entry.entityType))}
                  label="context data"
                  tone="success"
                />
                {/* The entity id lives at the top level of context data, not under
                    .fields — fold it in so an `id` field isn't reported missing. */}
                <CompletenessBlock allFields={entityFields[entry.entityType] ?? []} value={{ id: entry.id, ...entry.data.fields }} />
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Events */}
      <section className="xp-section">
        <h2 className="xp-section-title">Events</h2>
        {events.length === 0 ? (
          <p className="empty-state">Listening on all supported events — none received yet.</p>
        ) : (
          <div className="xp-grid">
            {events.map((evt) => (
              <Card key={evt.id} hover="shadow" className="xp-card">
                <div className="xp-card-head">
                  <span className="xp-card-title">{evt.type}</span>
                  <span className="xp-dim">{evt.at}</span>
                </div>
                <RawOutput
                  value={JSON.stringify(evt.event, null, 2)}
                  lines={annotatedLines(evt.event, workflowEventAnnotator(manifest, evt.type))}
                  label="event payload"
                />
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Auto reads */}
      <section className="xp-section">
        <h2 className="xp-section-title">Auto Reads</h2>
        {readOps.length === 0 ? (
          <p className="empty-state">This EHR exposes no read operations.</p>
        ) : (
          <div className="xp-grid">
            {readOps.map((op) => {
              const binding = resolveBinding(op, contextStore);
              const result = results.reads[op.key];
              const entityType = opEntryByKey.get(op.key)?.entityTypeId;
              const readEntity = asEntityObject(asEntityObject(result?.result)?.data);
              return (
                <Card key={op.key} hover="shadow" className="xp-card">
                  <div className="xp-card-head">
                    <span className="xp-card-title xp-mono">
                      {op.key}
                      <DeprecatedTag note={noteOf(opEntryByKey.get(op.key)?.deprecationStatus)} />
                    </span>
                    <span className="xp-badges">
                      <Badge size="sm" variant="info">{op.kind}</Badge>
                      {op.disruptive && <Badge size="sm" variant="error">disruptive</Badge>}
                    </span>
                  </div>
                  <BindingLine binding={binding} />
                  <div className="xp-card-foot">
                    <StateChip state={result?.state ?? 'idle'} at={result?.at} />
                    <Button variant="secondary" size="sm" disabled={binding.status !== 'ready'} onClick={() => runner.runRead(op.key)}>
                      {result ? 'Re-run' : 'Run'}
                    </Button>
                  </div>
                  <ResultOutput
                    result={result}
                    lines={
                      result?.result !== undefined && entityType
                        ? annotatedLines(result.result, apiResultAnnotator(manifest, entityType))
                        : undefined
                    }
                  />
                  {entityType && <CompletenessBlock allFields={entityFields[entityType] ?? []} value={readEntity} />}
                </Card>
              );
            })}
          </div>
        )}
        <MissingOpsList ops={missingReads} />
      </section>

      {/* Actions — API writes */}
      <section className="xp-section">
        <h2 className="xp-section-title">Actions · API writes</h2>
        {writeOps.length === 0 ? (
          <p className="empty-state">This EHR exposes no write operations.</p>
        ) : (
          <div className="xp-grid">
            {writeOps.map((op) => {
              const binding = resolveBinding(op, contextStore);
              const result = results.writes[op.key];
              const hint = writeFieldsHint(opEntryByKey.get(op.key));
              return (
                <Card key={op.key} hover="shadow" className="xp-card">
                  <div className="xp-card-head">
                    <span className="xp-card-title xp-mono">
                      {op.key}
                      <DeprecatedTag note={noteOf(opEntryByKey.get(op.key)?.deprecationStatus)} />
                    </span>
                    <span className="xp-badges">
                      <Badge size="sm" variant="purple">{op.kind}</Badge>
                      {op.disruptive && <Badge size="sm" variant="error">disruptive</Badge>}
                    </span>
                  </div>
                  <BindingLine binding={binding} />
                  {hint && <div className="xp-card-meta">fields: {hint}</div>}
                  <Textarea
                    className="xp-payload"
                    spellCheck={false}
                    value={writePayloads[op.key] ?? '{}'}
                    onChange={(e) => setWritePayloads((prev) => ({ ...prev, [op.key]: e.target.value }))}
                  />
                  <div className="xp-card-foot">
                    <StateChip state={result?.state ?? 'idle'} at={result?.at} />
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={op.kind !== 'create' && binding.status !== 'ready'}
                      onClick={() => runner.runWrite(op.key, writePayloads[op.key] ?? '{}')}
                    >
                      Run
                    </Button>
                  </div>
                  <ResultOutput result={result} />
                </Card>
              );
            })}
          </div>
        )}
        <MissingOpsList ops={missingWrites} />
      </section>

      {/* Actions — context writeback */}
      {writebackTargets.length > 0 && (
        <section className="xp-section">
          <h2 className="xp-section-title">Actions · Context writeback</h2>
          <div className="xp-grid">
            {writebackTargets.map((target) => {
              const key = `${target.entity}.${target.field}`;
              const input = writebackInputs[key] ?? { value: '', mode: 'override' };
              const result = results.writebacks[key];
              const boundEntity = !!contextStore[target.entity];
              return (
                <Card key={key} hover="shadow" className="xp-card">
                  <div className="xp-card-head">
                    <span className="xp-card-title xp-mono">
                      {`${target.entity}.${target.field}`.split('.').map((part, i) => (
                        <Fragment key={i}>
                          {i > 0 && <>.<wbr /></>}
                          {part}
                        </Fragment>
                      ))}
                    </span>
                    <span className="xp-badges">
                      <Badge size="sm" variant="purple">writeback</Badge>
                      {target.disruptive && <Badge size="sm" variant="error">disruptive</Badge>}
                    </span>
                  </div>
                  {boundEntity ? (
                    <StatusLine>{sentence(`${target.entity} in context`)}</StatusLine>
                  ) : (
                    <Notice>Waiting for {target.entity}. Open one in the EHR.</Notice>
                  )}
                  <div className="input-group xp-writeback-row">
                    <Input
                      placeholder="Value (JSON or text)"
                      value={input.value}
                      onChange={(e) => setWritebackInputs((prev) => ({ ...prev, [key]: { ...input, value: e.target.value } }))}
                    />
                    <Select
                      className="xp-mode"
                      label="Write mode"
                      value={input.mode === 'append' ? 'append' : 'override'}
                      options={[
                        { value: 'override', label: 'Override' },
                        { value: 'append', label: 'Append' },
                      ]}
                      onChange={(mode) => setWritebackInputs((prev) => ({ ...prev, [key]: { ...input, mode } }))}
                    />
                  </div>
                  <div className="xp-card-foot">
                    <StateChip state={result?.state ?? 'idle'} at={result?.at} />
                    <Button variant="secondary" size="sm" onClick={() => runner.runWriteback(target, input.value, input.mode)}>
                      Run
                    </Button>
                  </div>
                  <ResultOutput result={result} />
                </Card>
              );
            })}
          </div>
        </section>
      )}

      {/* Activity log */}
      <section className="xp-section">
        <h2 className="xp-section-title">Activity log</h2>
        <div className="activity-log">
          {log.length === 0 ? (
            <p className="empty-state">No activity yet.</p>
          ) : (
            log.map((row, i) => (
              <div key={`${row.at}-${i}`} className={`log-entry ${row.tone}`}>
                <span className="log-timestamp">{row.at}</span>
                {row.message}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}

function WorkerNotice({ phase, error, relayErrors }: { phase: WorkerPhase; error: string | null; relayErrors: string[] }) {
  if (error) {
    return (
      <div className="xp-worker-status">
        <Notice tone="error">
          <strong>Could not reach the Worker App:</strong> {error}
        </Notice>
      </div>
    );
  }
  if (phase === 'running' && relayErrors.length > 0) {
    return (
      <div className="xp-worker-status">
        <Notice tone="error">
          Running inside the Worker App, but some of its state did not reach this panel:
          <ul>
            {relayErrors.map((relayError) => (
              <li key={relayError}>{relayError}</li>
            ))}
          </ul>
        </Notice>
      </div>
    );
  }
  if (phase === 'running') {
    return (
      <div className="xp-worker-status">
        <StatusLine>Running inside the Worker App</StatusLine>
      </div>
    );
  }
  return (
    <div className="xp-worker-status">
      <Notice>{phase === 'starting' ? 'Starting the run in the Worker App…' : 'Waiting for the Worker App to serve the auto-runner…'}</Notice>
    </div>
  );
}

function BindingLine({ binding }: { binding: Binding }) {
  if (binding.status === 'ready') {
    const ids = Object.entries(binding.resolvedIds);
    const label = ids.length ? ids.map(([k, v]) => `${k}=${v}`).join(', ') : 'resolved from current context';
    return <StatusLine>Bound · {label}</StatusLine>;
  }
  return <Notice>Waiting for {binding.waitingOn.join(', ')}. Open one in the EHR.</Notice>;
}

function ResultOutput({ result, lines }: { result: OpResult | undefined; lines?: JsonLine[] }) {
  if (!result) return null;
  if (result.state === 'error' && result.error) return <Notice tone="error">{result.error}</Notice>;
  const text = result.error ?? (result.result === undefined ? undefined : JSON.stringify(result.result, null, 2));
  if (!text) return null;
  return <RawOutput value={text} lines={lines} label="Raw result" tone={result.state === 'error' ? 'error' : 'success'} />;
}

function StateChip({ state, at }: { state: OpState; at?: string }) {
  const label = state === 'idle' ? 'Idle' : state === 'running' ? 'Running…' : state === 'ok' ? `Done · ${at ?? ''}` : `Failed · ${at ?? ''}`;
  return <span className={`xp-state xp-state-${state}`}>{label}</span>;
}

function CompletenessBlock({ allFields, value }: { allFields: string[]; value: Record<string, unknown> | null }) {
  if (allFields.length === 0 || !value) return null;
  const comp = computeCompleteness(allFields, value);
  return (
    <div className="xp-complete">
      <div className="xp-complete-summary">
        fields {comp.present.length}/{comp.total} populated
        {comp.missing.length > 0 && <span className="xp-complete-gap"> · {comp.missing.length} missing</span>}
      </div>
      {comp.missing.length > 0 && (
        <CollapsibleChipList className="xp-missing-fields" items={comp.missing} limit={8}>
          {(shown) =>
            shown.map((f) => (
              <Badge key={f} size="sm" variant="warning">
                {f}
              </Badge>
            ))
          }
        </CollapsibleChipList>
      )}
      <RawOutput value={JSON.stringify(withMissingFields(allFields, value), null, 2)} label="entity + missing fields (null)" />
    </div>
  );
}

function MissingOpsList({ ops }: { ops: RunnableOp[] }) {
  if (ops.length === 0) return null;
  return (
    <div className="xp-missing-caps">
      <div className="xp-missing-caps-title">Not available in this EHR ({ops.length})</div>
      <CollapsibleChipList items={ops} limit={8}>
        {(shown) =>
          shown.map((o) => (
            <Badge key={o.key} size="sm" variant="warning">
              {o.key} · {o.kind}
              {o.disruptive ? ' · disruptive' : ''}
            </Badge>
          ))
        }
      </CollapsibleChipList>
    </div>
  );
}
