/**
 * GlobalSearch — Cmd+K / Ctrl+K omni-search modal
 * ────────────────────────────────────────────────
 * Searches employees, payroll runs, loans across the system.
 * Keyboard-accessible: arrow keys to navigate, Enter to select, Esc to close.
 * Backward-compatible: purely additive, no existing functionality changed.
 */
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Modal, Input, List, Typography, Tag, Space, Spin, Empty } from 'antd';
import {
  SearchOutlined, UserOutlined, DollarOutlined, MoneyCollectOutlined,
  CalendarOutlined, FileTextOutlined, TeamOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import api from '../../utils/api';

const { Text } = Typography;

const CATEGORY_CONFIG = {
  employee:  { icon: <UserOutlined />,          color: '#1A6FB5', label: 'Employee' },
  payroll:   { icon: <DollarOutlined />,        color: '#059669', label: 'Payroll' },
  loan:      { icon: <MoneyCollectOutlined />,  color: '#D97706', label: 'Loan' },
};

export default function GlobalSearch({ open, onClose }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);
  const navigate = useNavigate();
  const debounceRef = useRef(null);

  // Focus input when modal opens
  useEffect(() => {
    if (open) {
      setQuery('');
      setResults([]);
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [open]);

  // Debounced search
  const doSearch = useCallback(async (q) => {
    if (!q || q.length < 2) { setResults([]); return; }
    setLoading(true);
    try {
      const { data } = await api.get('/search', { params: { q } });
      setResults(data.results || []);
      setActiveIndex(0);
    } catch {
      // Fallback: search employees only if /search endpoint doesn't exist yet
      try {
        const { data } = await api.get('/employees', { params: { search: q, limit: 10 } });
        const employees = (data.employees || data || []).slice(0, 10).map(e => ({
          type: 'employee',
          id: e._id,
          title: `${e.firstName} ${e.lastName}`,
          subtitle: `${e.empCode} • ${e.department || 'N/A'}`,
          path: `/employees/view/${e._id}`,
        }));
        setResults(employees);
        setActiveIndex(0);
      } catch { setResults([]); }
    }
    setLoading(false);
  }, []);

  const handleChange = (e) => {
    const v = e.target.value;
    setQuery(v);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => doSearch(v), 300);
  };

  const handleSelect = (item) => {
    onClose();
    if (item.path) navigate(item.path);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex(i => Math.min(i + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex(i => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && results[activeIndex]) {
      e.preventDefault();
      handleSelect(results[activeIndex]);
    }
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      closable={false}
      width={560}
      style={{ top: '15%' }}
      styles={{ body: { padding: 0 }, mask: { backdropFilter: 'blur(4px)' } }}
    >
      <div style={{ padding: '12px 16px', borderBottom: '1px solid #E2E8F0' }}>
        <Input
          ref={inputRef}
          prefix={<SearchOutlined style={{ color: '#94A3B8', fontSize: 16 }} />}
          suffix={
            <Text keyboard style={{ fontSize: 11, color: '#94A3B8' }}>ESC</Text>
          }
          placeholder="Search employees, payroll runs, loans..."
          value={query}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          variant="borderless"
          style={{ fontSize: 15 }}
          autoComplete="off"
        />
      </div>

      <div style={{ maxHeight: 400, overflowY: 'auto', padding: query.length >= 2 ? '8px' : '16px 8px' }}>
        {loading && (
          <div style={{ textAlign: 'center', padding: 32 }}>
            <Spin size="small" />
          </div>
        )}

        {!loading && query.length >= 2 && results.length === 0 && (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={<Text type="secondary" style={{ fontSize: 13 }}>No results for "{query}"</Text>}
            style={{ padding: '24px 0' }}
          />
        )}

        {!loading && results.length > 0 && (
          <List
            dataSource={results}
            renderItem={(item, index) => {
              const cat = CATEGORY_CONFIG[item.type] || CATEGORY_CONFIG.employee;
              return (
                <div
                  key={item.id || index}
                  onClick={() => handleSelect(item)}
                  onMouseEnter={() => setActiveIndex(index)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '10px 12px',
                    borderRadius: 8,
                    cursor: 'pointer',
                    background: index === activeIndex ? '#F1F5F9' : 'transparent',
                    transition: 'background 0.15s',
                  }}
                >
                  <div style={{
                    width: 36, height: 36, borderRadius: 8,
                    background: `${cat.color}12`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: cat.color, fontSize: 16, flexShrink: 0,
                  }}>
                    {cat.icon}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <Text strong style={{ fontSize: 13, display: 'block' }}>{item.title}</Text>
                    {item.subtitle && <Text type="secondary" style={{ fontSize: 11 }}>{item.subtitle}</Text>}
                  </div>
                  <Tag color={cat.color} style={{ fontSize: 10, margin: 0 }}>{cat.label}</Tag>
                </div>
              );
            }}
          />
        )}

        {!loading && query.length < 2 && (
          <div style={{ textAlign: 'center', padding: '20px 16px' }}>
            <Text type="secondary" style={{ fontSize: 12 }}>
              Type at least 2 characters to search across employees, payroll runs, and loans
            </Text>
            <div style={{ marginTop: 12, display: 'flex', justifyContent: 'center', gap: 8 }}>
              <Tag style={{ fontSize: 10 }}>Employees</Tag>
              <Tag style={{ fontSize: 10 }}>Payroll Runs</Tag>
              <Tag style={{ fontSize: 10 }}>Loans</Tag>
            </div>
          </div>
        )}
      </div>

      <div style={{ padding: '8px 16px', borderTop: '1px solid #E2E8F0', display: 'flex', gap: 16, justifyContent: 'center' }}>
        <Space size={4}><Text keyboard style={{ fontSize: 10 }}>↑↓</Text><Text type="secondary" style={{ fontSize: 11 }}>Navigate</Text></Space>
        <Space size={4}><Text keyboard style={{ fontSize: 10 }}>↵</Text><Text type="secondary" style={{ fontSize: 11 }}>Open</Text></Space>
        <Space size={4}><Text keyboard style={{ fontSize: 10 }}>Esc</Text><Text type="secondary" style={{ fontSize: 11 }}>Close</Text></Space>
      </div>
    </Modal>
  );
}
