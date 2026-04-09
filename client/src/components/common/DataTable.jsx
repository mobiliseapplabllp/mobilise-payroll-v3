/**
 * DataTable — Enhanced antd Table wrapper with standard features
 * ──────────────────────────────────────────────────────────────
 * Features: search/filter, row selection, bulk action toolbar,
 * CSV export, column visibility toggle, and loading skeletons.
 * Backward-compatible: wraps antd Table, all existing column configs work.
 *
 * Usage:
 *   <DataTable
 *     dataSource={employees}
 *     columns={columns}
 *     rowKey="_id"
 *     searchFields={['firstName', 'lastName', 'empCode']}
 *     bulkActions={[{ label: 'Approve', onClick: (selectedRows) => ... }]}
 *     exportFileName="employees"
 *   />
 */
import React, { useState, useMemo } from 'react';
import { Table, Input, Button, Space, Dropdown, Checkbox, Tag, Typography, Tooltip, message } from 'antd';
import {
  SearchOutlined, DownloadOutlined, ColumnHeightOutlined,
  ReloadOutlined, FilterOutlined, CheckOutlined, DeleteOutlined,
  SettingOutlined,
} from '@ant-design/icons';

const { Text } = Typography;

export default function DataTable({
  dataSource = [],
  columns = [],
  rowKey = '_id',
  loading = false,
  searchFields = [],
  bulkActions = [],
  exportFileName = 'export',
  showSearch = true,
  showExport = true,
  showColumnToggle = false,
  showRefresh = false,
  onRefresh,
  size = 'small',
  scroll,
  pagination = { pageSize: 50, showSizeChanger: true, showTotal: (total) => `${total} records` },
  emptyText,
  title,
  extra,
  ...tableProps
}) {
  const [searchText, setSearchText] = useState('');
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const [hiddenColumns, setHiddenColumns] = useState([]);

  // Filter data by search text
  const filteredData = useMemo(() => {
    if (!searchText || !searchFields.length) return dataSource;
    const lower = searchText.toLowerCase();
    return dataSource.filter(row =>
      searchFields.some(field => {
        const val = row[field];
        return val && String(val).toLowerCase().includes(lower);
      })
    );
  }, [dataSource, searchText, searchFields]);

  // Filter visible columns
  const visibleColumns = useMemo(() => {
    if (!hiddenColumns.length) return columns;
    return columns.filter(c => !hiddenColumns.includes(c.dataIndex || c.key));
  }, [columns, hiddenColumns]);

  // CSV export
  const exportCSV = () => {
    try {
      const headers = columns.filter(c => c.dataIndex).map(c => c.title || c.dataIndex);
      const keys = columns.filter(c => c.dataIndex).map(c => c.dataIndex);
      const csvData = filteredData.map(row => keys.map(k => {
        const val = row[k];
        if (val === null || val === undefined) return '';
        const str = String(val);
        return str.includes(',') || str.includes('"') ? `"${str.replace(/"/g, '""')}"` : str;
      }).join(','));
      const csv = [headers.join(','), ...csvData].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${exportFileName}_${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      message.success('CSV exported');
    } catch (err) {
      message.error('Export failed');
    }
  };

  // Row selection config
  const rowSelection = bulkActions.length > 0 ? {
    selectedRowKeys,
    onChange: setSelectedRowKeys,
    columnWidth: 40,
  } : undefined;

  const selectedRows = useMemo(() =>
    filteredData.filter(row => selectedRowKeys.includes(row[rowKey])),
    [filteredData, selectedRowKeys, rowKey]
  );

  // Column toggle dropdown
  const columnToggleMenu = {
    items: columns.filter(c => c.dataIndex || c.key).map(c => ({
      key: c.dataIndex || c.key,
      label: (
        <Checkbox
          checked={!hiddenColumns.includes(c.dataIndex || c.key)}
          onChange={e => {
            const id = c.dataIndex || c.key;
            setHiddenColumns(prev => e.target.checked ? prev.filter(x => x !== id) : [...prev, id]);
          }}
        >
          {c.title || c.dataIndex}
        </Checkbox>
      ),
    })),
  };

  return (
    <div>
      {/* Toolbar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 12, flexWrap: 'wrap' }}>
        <Space size="small" wrap>
          {title && <Text strong style={{ fontSize: 14 }}>{title}</Text>}
          {showSearch && searchFields.length > 0 && (
            <Input
              placeholder="Search..."
              prefix={<SearchOutlined style={{ color: '#94A3B8' }} />}
              value={searchText}
              onChange={e => setSearchText(e.target.value)}
              allowClear
              style={{ width: 220 }}
              size="small"
            />
          )}
          {searchText && (
            <Tag style={{ fontSize: 11 }}>{filteredData.length} of {dataSource.length} shown</Tag>
          )}
        </Space>

        <Space size="small">
          {extra}
          {showExport && dataSource.length > 0 && (
            <Tooltip title="Export CSV">
              <Button size="small" icon={<DownloadOutlined />} onClick={exportCSV}>Export</Button>
            </Tooltip>
          )}
          {showColumnToggle && (
            <Dropdown menu={columnToggleMenu} trigger={['click']}>
              <Tooltip title="Toggle columns">
                <Button size="small" icon={<SettingOutlined />} />
              </Tooltip>
            </Dropdown>
          )}
          {showRefresh && onRefresh && (
            <Tooltip title="Refresh">
              <Button size="small" icon={<ReloadOutlined />} onClick={onRefresh} />
            </Tooltip>
          )}
        </Space>
      </div>

      {/* Bulk action bar */}
      {selectedRowKeys.length > 0 && bulkActions.length > 0 && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 12, padding: '8px 16px',
          background: '#E8F4FD', borderRadius: 8, marginBottom: 12,
          border: '1px solid #BFDBFE',
        }}>
          <Text strong style={{ fontSize: 12 }}>{selectedRowKeys.length} selected</Text>
          <div style={{ flex: 1 }} />
          {bulkActions.map((action, i) => (
            <Button
              key={i}
              size="small"
              type={action.type || 'default'}
              danger={action.danger}
              icon={action.icon}
              onClick={() => action.onClick(selectedRows, selectedRowKeys)}
            >
              {action.label}
            </Button>
          ))}
          <Button size="small" type="text" onClick={() => setSelectedRowKeys([])}>Clear</Button>
        </div>
      )}

      {/* Table */}
      <Table
        dataSource={filteredData}
        columns={visibleColumns}
        rowKey={rowKey}
        loading={loading}
        size={size}
        scroll={scroll}
        pagination={pagination}
        rowSelection={rowSelection}
        locale={{ emptyText: emptyText || undefined }}
        {...tableProps}
      />
    </div>
  );
}
