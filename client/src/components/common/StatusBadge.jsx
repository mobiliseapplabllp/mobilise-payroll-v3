/**
 * StatusBadge — Consistent status indicator across all modules
 * ─────────────────────────────────────────────────────────────
 * Replaces ad-hoc Tag usage with a standardised semantic component.
 * Backward-compatible: existing Tag usage still works; this is additive.
 */
import React from 'react';
import { Tag } from 'antd';
import {
  CheckCircleOutlined, ClockCircleOutlined, CloseCircleOutlined,
  ExclamationCircleOutlined, SyncOutlined, MinusCircleOutlined,
} from '@ant-design/icons';

const STATUS_MAP = {
  // Positive / Active
  active:     { color: '#059669', bg: '#ECFDF5', icon: <CheckCircleOutlined />,      label: 'Active' },
  approved:   { color: '#059669', bg: '#ECFDF5', icon: <CheckCircleOutlined />,      label: 'Approved' },
  completed:  { color: '#059669', bg: '#ECFDF5', icon: <CheckCircleOutlined />,      label: 'Completed' },
  paid:       { color: '#059669', bg: '#ECFDF5', icon: <CheckCircleOutlined />,      label: 'Paid' },
  finalized:  { color: '#059669', bg: '#ECFDF5', icon: <CheckCircleOutlined />,      label: 'Finalized' },

  // Pending / Warning
  pending:    { color: '#D97706', bg: '#FFFBEB', icon: <ClockCircleOutlined />,      label: 'Pending' },
  draft:      { color: '#D97706', bg: '#FFFBEB', icon: <ClockCircleOutlined />,      label: 'Draft' },
  processing: { color: '#1A6FB5', bg: '#E8F4FD', icon: <SyncOutlined spin />,       label: 'Processing' },
  submitted:  { color: '#D97706', bg: '#FFFBEB', icon: <ClockCircleOutlined />,      label: 'Submitted' },

  // Negative / Error
  rejected:   { color: '#DC2626', bg: '#FEF2F2', icon: <CloseCircleOutlined />,     label: 'Rejected' },
  failed:     { color: '#DC2626', bg: '#FEF2F2', icon: <ExclamationCircleOutlined />,label: 'Failed' },
  overdue:    { color: '#DC2626', bg: '#FEF2F2', icon: <ExclamationCircleOutlined />,label: 'Overdue' },
  terminated: { color: '#DC2626', bg: '#FEF2F2', icon: <CloseCircleOutlined />,     label: 'Terminated' },
  cancelled:  { color: '#DC2626', bg: '#FEF2F2', icon: <MinusCircleOutlined />,     label: 'Cancelled' },

  // Informational
  inactive:   { color: '#64748B', bg: '#F1F5F9', icon: <MinusCircleOutlined />,     label: 'Inactive' },
  on_hold:    { color: '#64748B', bg: '#F1F5F9', icon: <ClockCircleOutlined />,     label: 'On Hold' },
};

export default function StatusBadge({ status, label, size = 'default', style = {} }) {
  const key = (status || '').toLowerCase().replace(/[\s-]/g, '_');
  const config = STATUS_MAP[key] || { color: '#64748B', bg: '#F1F5F9', icon: null, label: status };
  const displayLabel = label || config.label || status;
  const isSmall = size === 'small';

  return (
    <Tag
      icon={config.icon}
      style={{
        color: config.color,
        background: config.bg,
        border: 'none',
        borderRadius: 20,
        fontSize: isSmall ? 10 : 11,
        fontWeight: 600,
        padding: isSmall ? '0 8px' : '2px 10px',
        letterSpacing: 0.3,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        ...style,
      }}
    >
      {displayLabel}
    </Tag>
  );
}
