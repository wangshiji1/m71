import { Routes, Route, Navigate } from 'react-router-dom'
import { Layout, Menu } from 'antd'
import {
  DashboardOutlined,
  AreaChartOutlined,
  SettingOutlined,
  AlertOutlined,
  DatabaseOutlined,
  SafetyOutlined,
  FileTextOutlined,
  ToolOutlined,
} from '@ant-design/icons'
import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import Dashboard from '@/pages/Dashboard'
import AreaDetail from '@/pages/AreaDetail'
import ConfigPanel from '@/pages/ConfigPanel'
import LeakRisk from '@/pages/LeakRisk'
import StatisticsReport from '@/pages/StatisticsReport'
import WorkOrders from '@/pages/WorkOrders'

const { Header, Sider, Content } = Layout

function App() {
  const [collapsed, setCollapsed] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()

  const menuItems = [
    {
      key: '/dashboard',
      icon: <DashboardOutlined />,
      label: '总览大屏',
      onClick: () => navigate('/dashboard'),
    },
    {
      key: '/area',
      icon: <AreaChartOutlined />,
      label: '分区详情',
      onClick: () => navigate('/area'),
    },
    {
      key: '/alerts',
      icon: <AlertOutlined />,
      label: '告警管理',
      onClick: () => navigate('/alerts'),
    },
    {
      key: '/devices',
      icon: <DatabaseOutlined />,
      label: '设备管理',
      onClick: () => navigate('/devices'),
    },
    {
      key: '/config',
      icon: <SettingOutlined />,
      label: '参数配置',
      onClick: () => navigate('/config'),
    },
    {
      key: '/leak-risk',
      icon: <SafetyOutlined />,
      label: '泄漏风险',
      onClick: () => navigate('/leak-risk'),
    },
    {
      key: '/statistics',
      icon: <FileTextOutlined />,
      label: '统计报表',
      onClick: () => navigate('/statistics'),
    },
    {
      key: '/work-orders',
      icon: <ToolOutlined />,
      label: '运维工单',
      onClick: () => navigate('/work-orders'),
    },
  ]

  if (location.pathname === '/login' || location.pathname === '/') {
    return (
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<Dashboard />} />
      </Routes>
    )
  }

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider collapsible collapsed={collapsed} onCollapse={setCollapsed}>
        <div style={{ height: 64, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: collapsed ? 14 : 18, fontWeight: 'bold' }}>
          {collapsed ? '管网' : '管网监测系统'}
        </div>
        <Menu
          theme="dark"
          selectedKeys={[location.pathname]}
          mode="inline"
          items={menuItems}
        />
      </Sider>
      <Layout>
        <Header style={{ padding: 0, background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', paddingRight: 24 }}>
          <span style={{ marginRight: 16 }}>管理员</span>
        </Header>
        <Content style={{ margin: '24px 16px', padding: 24, minHeight: 280, background: '#fff' }}>
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/area" element={<AreaDetail />} />
            <Route path="/area/:id" element={<AreaDetail />} />
            <Route path="/config" element={<ConfigPanel />} />
            <Route path="/leak-risk" element={<LeakRisk />} />
            <Route path="/statistics" element={<StatisticsReport />} />
            <Route path="/work-orders" element={<WorkOrders />} />
          </Routes>
        </Content>
      </Layout>
    </Layout>
  )
}

export default App
