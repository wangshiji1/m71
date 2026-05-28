import React, { useMemo } from 'react'
import { Table, TableProps } from 'antd'
import type { ColumnType } from 'antd/es/table'

interface VirtualTableProps<T> extends Omit<TableProps<T>, 'scroll'> {
  data: T[]
  columns: ColumnType<T>[]
  rowKey: string | ((record: T) => string)
  pageSize?: number
  height?: number
  loading?: boolean
}

export default function VirtualTable<T extends Record<string, any>>({
  data,
  columns,
  rowKey,
  pageSize = 50,
  height = 500,
  loading = false,
  ...rest
}: VirtualTableProps<T>) {
  const [currentPage, setCurrentPage] = React.useState(1)

  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * pageSize
    return data.slice(start, start + pageSize)
  }, [data, currentPage, pageSize])

  const totalPages = Math.ceil(data.length / pageSize)

  return (
    <Table<T>
      {...rest}
      columns={columns}
      dataSource={paginatedData}
      rowKey={rowKey}
      loading={loading}
      scroll={{ y: height }}
      pagination={{
        current: currentPage,
        pageSize,
        total: data.length,
        showSizeChanger: true,
        showQuickJumper: true,
        showTotal: (total) => `共 ${total} 条记录`,
        onChange: (page) => setCurrentPage(page),
      }}
    />
  )
}
