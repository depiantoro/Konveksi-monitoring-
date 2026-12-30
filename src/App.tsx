import React, { useState } from 'react';
import { AppShell, type AppScreen } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SyncStatus } from './core/enums';
import type { PendingOcrPayload } from './core/models';
import { useWorkflow, WorkflowProvider } from './core/store';
import { LoginScreen, RecoveryScreen, SplashScreen } from './screens/AuthScreens';
import { RoleDashboardScreen } from './screens/DashboardScreen';
import {
  ReportApprovalScreen,
  ReportCameraScreen,
  ReportDetailScreen,
  ReportFormScreen,
  ReportListScreen,
  ReportOcrReviewScreen,
  ReportOcrScannerScreen,
} from './screens/ReportScreens';
import {
  AccessControlScreen,
  AnalyticsScreen,
  AuditLogScreen,
  NotificationsScreen,
  SettingsScreen,
  SyncStatusScreen,
} from './screens/SystemScreens';
import {
  TaskAssignScreen,
  TaskChecklistScreen,
  TaskCreateScreen,
  TaskDetailScreen,
  TaskListScreen,
} from './screens/TaskScreens';
import {
  EmployeeFormScreen,
  OrganizationStructureScreen,
  PayrollScreen,
  TeamDetailScreen,
  TeamListScreen,
} from './screens/TeamScreens';

const WorkflowRouter: React.FC = () => {
  const { ready, db, session, darkMode, setDarkMode, logout } = useWorkflow();
  const [splashed, setSplashed] = useState(false);
  const [authView, setAuthView] = useState<'LOGIN' | 'RECOVERY'>('LOGIN');
  const [screen, setScreen] = useState<AppScreen>({ name: 'DASHBOARD' });
  const [pendingOcr, setPendingOcr] = useState<PendingOcrPayload | null>(null);

  if (!ready || !splashed) {
    return <SplashScreen onFinished={() => setSplashed(true)} />;
  }

  if (!session || !db) {
    if (authView === 'RECOVERY') {
      return <RecoveryScreen onBack={() => setAuthView('LOGIN')} />;
    }
    return (
      <LoginScreen
        onSuccess={() => setScreen({ name: 'DASHBOARD' })}
        onForgotPassword={() => setAuthView('RECOVERY')}
      />
    );
  }

  const pendingSyncCount = db.syncQueue.filter((q) => q.status === SyncStatus.PENDING).length;
  const unreadNotifCount = db.notifications.filter((n) => !n.isRead).length;

  const navigate = (next: AppScreen) => {
    setScreen(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderScreen = () => {
    switch (screen.name) {
      case 'DASHBOARD':
        return <RoleDashboardScreen navigate={navigate} />;
      case 'TASK_LIST':
        return <TaskListScreen navigate={navigate} />;
      case 'TASK_DETAIL':
        return <TaskDetailScreen taskId={screen.taskId} navigate={navigate} />;
      case 'TASK_CREATE':
        return <TaskCreateScreen navigate={navigate} />;
      case 'TASK_ASSIGN':
        return <TaskAssignScreen taskId={screen.taskId} navigate={navigate} />;
      case 'TASK_CHECKLIST':
        return <TaskChecklistScreen taskId={screen.taskId} navigate={navigate} />;
      case 'TEAM_LIST':
        return <TeamListScreen navigate={navigate} />;
      case 'TEAM_DETAIL':
        return <TeamDetailScreen employeeId={screen.employeeId} navigate={navigate} />;
      case 'TEAM_ORG':
        return <OrganizationStructureScreen navigate={navigate} />;
      case 'TEAM_CREATE':
        return <EmployeeFormScreen navigate={navigate} />;
      case 'TEAM_EDIT':
        return <EmployeeFormScreen employeeId={screen.employeeId} navigate={navigate} />;
      case 'PAYROLL':
        return <PayrollScreen navigate={navigate} />;
      case 'REPORT_LIST':
        return <ReportListScreen navigate={navigate} />;
      case 'REPORT_FORM':
        return (
          <ReportFormScreen
            attachedPhotoDataUrl={screen.attachedPhotoDataUrl}
            attachedPhotoName={screen.attachedPhotoName}
            taskId={screen.taskId}
            navigate={navigate}
          />
        );
      case 'REPORT_CAMERA':
        return <ReportCameraScreen navigate={navigate} />;
      case 'REPORT_OCR_SCAN':
        return <ReportOcrScannerScreen onOcrReady={setPendingOcr} navigate={navigate} />;
      case 'REPORT_OCR_REVIEW':
        return (
          <ReportOcrReviewScreen
            payload={pendingOcr}
            onClearPayload={() => setPendingOcr(null)}
            navigate={navigate}
          />
        );
      case 'REPORT_DETAIL':
        return <ReportDetailScreen reportId={screen.reportId} navigate={navigate} />;
      case 'REPORT_APPROVAL':
        return <ReportApprovalScreen reportId={screen.reportId} navigate={navigate} />;
      case 'ANALYTICS':
        return <AnalyticsScreen />;
      case 'NOTIFICATIONS':
        return <NotificationsScreen navigate={navigate} />;
      case 'SETTINGS':
        return <SettingsScreen navigate={navigate} />;
      case 'ACCESS_CONTROL':
        return <AccessControlScreen navigate={navigate} />;
      case 'SYNC_STATUS':
        return <SyncStatusScreen navigate={navigate} />;
      case 'AUDIT_LOG':
        return <AuditLogScreen navigate={navigate} />;
    }
  };

  return (
    <AppShell
      session={session}
      screen={screen}
      navigate={navigate}
      pendingSyncCount={pendingSyncCount}
      unreadNotifCount={unreadNotifCount}
      darkMode={darkMode}
      onToggleDarkMode={() => setDarkMode(!darkMode)}
      onLogout={() => {
        logout();
        setAuthView('LOGIN');
        setScreen({ name: 'DASHBOARD' });
      }}
    >
      {renderScreen()}
    </AppShell>
  );
};

export function App() {
  return (
    <ErrorBoundary>
      <WorkflowProvider>
        <WorkflowRouter />
      </WorkflowProvider>
    </ErrorBoundary>
  );
}

export default App;
