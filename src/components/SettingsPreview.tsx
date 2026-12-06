'use client';

import type { CSSProperties } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, Bell, Cpu, ShieldCheck } from 'lucide-react';
import { Button, Card } from '@vim-connect/ui';
import { NavTabs } from '@/components/NavTabs';
import { SectionHeader } from '@/components/SectionHeader';
import { Toggle } from '@/components/Toggle';
import { isWriteAllowed, type AccountSettings } from '@/lib/account-settings';
import { ReadOnlyBadge } from '@/components/ReadOnlyBadge';
import { brandThemeVars } from '@/lib/brand-theme';

const noop = () => {};

const COLLAPSED_CARDS = [
  { title: 'Hub Controls', subtitle: "Your app's icon, badges and notifications in the hub", icon: <Bell size={12} /> },
  { title: 'Account and user info', subtitle: 'Who is signed in, and where this session runs', icon: <ShieldCheck size={12} /> },
  { title: 'Worker App', subtitle: 'Work that keeps running when the panel is closed', icon: <Cpu size={12} /> },
];

/**
 * The demo app's Home as a clinician sees it in the EHR, for the saved settings: the brand color on
 * its main color tokens, and every Update button off in read-only mode. Nothing here is live.
 */
export function SettingsPreview({ settings }: { settings: AccountSettings }) {
  const readOnly = !isWriteAllowed(settings);
  return (
    <div className="settings-preview-wrap">
      <p className="settings-preview-heading">What clinicians see in the EHR</p>
      <div className="settings-preview" style={brandThemeVars(settings.brandColor) as CSSProperties}>
        <NavTabs view="main" onNavigate={noop} />
        <div className="settings-preview-cards">
          {readOnly && <ReadOnlyBadge />}
          <Card as="section" className="section-collapsible">
            <SectionHeader title="Read from EHR (30/30)" collapsed onToggle={noop} docsHref="/docs/app-sdk/ehr-connectivity/" icon={<ArrowDownToLine size={12} />} subtitle="What the EHR tells your app, live and on demand" />
          </Card>
          <Card as="section" className="section-collapsible">
            <SectionHeader title="Write to EHR (2/34)" collapsed={false} onToggle={noop} docsHref="/docs/app-sdk/ehr-connectivity/" icon={<ArrowUpFromLine size={12} />} subtitle="Send notes and codes back into the chart" />
            <div className="settings-preview-body">
              <div className="settings-preview-updaters">
                <div className="settings-preview-row">
                  <small>AVAILABLE UPDATERS (2/34)</small>
                  <Toggle on onChange={noop} label="Turn all off" labelFirst>Turn all off</Toggle>
                </div>
                <div className="settings-preview-row">
                  <Button variant="secondary" size="sm">Sample all (2)</Button>
                  <Button variant="primary" size="sm" disabled={readOnly}>Update all (0)</Button>
                </div>
              </div>
              <div className="settings-preview-row">
                <b>Encounter</b>
                <span className="settings-preview-actions">
                  <Button variant="secondary" size="sm">Sample (13)</Button>
                  <Button variant="primary" size="sm" disabled={readOnly}>Update (13)</Button>
                  <Toggle on onChange={noop} label="Encounter updaters" />
                </span>
              </div>
              <small>subjective.chiefComplaintNotes</small>
              <div className="settings-preview-input">Headache for 3 days</div>
              <div className="settings-preview-row">
                <Button variant="secondary" size="sm">Sample</Button>
                <span className="settings-preview-mode"><span>Override</span><span className="is-active">Append</span></span>
                <Button variant="primary" size="sm" disabled={readOnly}>Update</Button>
              </div>
            </div>
          </Card>
          {COLLAPSED_CARDS.map((card) => (
            <Card key={card.title} as="section" className="section-collapsible">
              <SectionHeader title={card.title} collapsed onToggle={noop} docsHref="/docs/app-sdk/ehr-connectivity/" icon={card.icon} subtitle={card.subtitle} />
            </Card>
          ))}
        </div>
      </div>
      <p className="settings-muted">
        The panel shows only saved values. The brand color changes the Learn links, the active tab, toggles, Sample buttons, primary buttons and the page tint. Read only turns every Update button off.
      </p>
    </div>
  );
}
