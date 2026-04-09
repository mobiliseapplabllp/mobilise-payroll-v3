/**
 * EmptyState — Friendly empty-data placeholder with CTA
 * ──────────────────────────────────────────────────────
 * Replaces blank tables/pages with guidance + action.
 * Usage: <EmptyState icon={<TeamOutlined />} title="No employees" description="Add your first..." cta="Add Employee" onAction={() => ...} />
 */
import React from 'react';
import { Button, Typography } from 'antd';
import { InboxOutlined } from '@ant-design/icons';

const { Text, Title } = Typography;

export default function EmptyState({
  icon,
  title = 'No data yet',
  description = '',
  cta,
  onAction,
  ctaType = 'primary',
  extra,
  style = {},
}) {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      padding: '60px 24px', textAlign: 'center', ...style,
    }}>
      <div style={{
        width: 72, height: 72, borderRadius: 20,
        background: 'linear-gradient(135deg, #E8F4FD, #F0F7FF)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        marginBottom: 20, fontSize: 28, color: '#1A6FB5',
      }}>
        {icon || <InboxOutlined />}
      </div>
      <Title level={5} style={{ margin: 0, fontFamily: 'DM Sans', color: '#0F172A' }}>{title}</Title>
      {description && (
        <Text type="secondary" style={{ fontSize: 13, marginTop: 6, maxWidth: 360 }}>{description}</Text>
      )}
      {cta && (
        <Button type={ctaType} onClick={onAction} style={{ marginTop: 20 }}>
          {cta}
        </Button>
      )}
      {extra && <div style={{ marginTop: 16 }}>{extra}</div>}
    </div>
  );
}
