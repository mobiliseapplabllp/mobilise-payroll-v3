/**
 * NotificationBell — In-app notification dropdown
 * ────────────────────────────────────────────────
 * Polls /api/notifications for unread notifications.
 * Shows badge count + dropdown panel.
 * Backward-compatible: purely additive.
 */
import React, { useState, useEffect, useCallback } from 'react';
import { Badge, Dropdown, List, Typography, Button, Empty, Space, Tag } from 'antd';
import { BellOutlined, CheckOutlined, ClockCircleOutlined } from '@ant-design/icons';
import api from '../../utils/api';

const { Text } = Typography;

const TYPE_COLORS = {
  payroll:  '#059669',
  leave:    '#1A6FB5',
  loan:     '#D97706',
  employee: '#7C3AED',
  system:   '#64748B',
};

export default function NotificationBell() {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  const fetchNotifications = useCallback(async () => {
    try {
      const { data } = await api.get('/notifications', { params: { limit: 20 } });
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // Notification endpoint may not exist yet — fail silently
    }
  }, []);

  // Poll every 30 seconds
  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(interval);
  }, [fetchNotifications]);

  const markAsRead = async (id) => {
    try {
      await api.put(`/notifications/${id}/read`);
      setNotifications(prev => prev.map(n => n._id === id ? { ...n, read: true } : n));
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch { /* silent */ }
  };

  const markAllRead = async () => {
    try {
      await api.put('/notifications/read-all');
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
      setUnreadCount(0);
    } catch { /* silent */ }
  };

  const formatTime = (dateStr) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    const now = new Date();
    const diff = Math.floor((now - d) / 1000);
    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
    return d.toLocaleDateString();
  };

  const menu = {
    items: [
      {
        key: 'header',
        label: (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 0' }}>
            <Text strong style={{ fontSize: 14, fontFamily: 'DM Sans' }}>Notifications</Text>
            {unreadCount > 0 && (
              <Button type="link" size="small" onClick={markAllRead} style={{ fontSize: 11, padding: 0 }}>
                Mark all read
              </Button>
            )}
          </div>
        ),
        disabled: true,
        style: { cursor: 'default', borderBottom: '1px solid #E2E8F0', marginBottom: 4 },
      },
      ...(notifications.length === 0 ? [{
        key: 'empty',
        label: (
          <div style={{ textAlign: 'center', padding: '16px 0' }}>
            <BellOutlined style={{ fontSize: 24, color: '#94A3B8', display: 'block', marginBottom: 8 }} />
            <Text type="secondary" style={{ fontSize: 12 }}>No notifications yet</Text>
          </div>
        ),
        disabled: true,
      }] : notifications.slice(0, 10).map(n => ({
        key: n._id,
        label: (
          <div
            onClick={() => !n.read && markAsRead(n._id)}
            style={{ maxWidth: 320, padding: '4px 0', opacity: n.read ? 0.6 : 1 }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
              <Text strong={!n.read} style={{ fontSize: 12, flex: 1 }}>{n.title || n.message}</Text>
              <Tag
                style={{
                  fontSize: 9, margin: 0, padding: '0 6px',
                  background: `${TYPE_COLORS[n.type] || TYPE_COLORS.system}12`,
                  color: TYPE_COLORS[n.type] || TYPE_COLORS.system,
                  border: 'none',
                }}
              >
                {n.type || 'system'}
              </Tag>
            </div>
            {n.message && n.title && (
              <Text type="secondary" style={{ fontSize: 11, display: 'block', marginTop: 2 }}>{n.message}</Text>
            )}
            <Text type="secondary" style={{ fontSize: 10 }}>
              <ClockCircleOutlined style={{ marginRight: 4 }} />{formatTime(n.createdAt)}
            </Text>
          </div>
        ),
      }))),
    ],
  };

  return (
    <Dropdown
      menu={menu}
      trigger={['click']}
      open={open}
      onOpenChange={setOpen}
      placement="bottomRight"
      overlayStyle={{ width: 380 }}
    >
      <Badge count={unreadCount} size="small" offset={[-2, 4]}>
        <Button
          type="text"
          icon={<BellOutlined style={{ fontSize: 18, color: '#64748B' }} />}
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        />
      </Badge>
    </Dropdown>
  );
}
