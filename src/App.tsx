import { CheckCircle2, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AssessmentForm } from './components/AssessmentForm';
import { AuthPanel } from './components/AuthPanel';
import { DashboardView } from './components/DashboardView';
import { Footer } from './components/Footer';
import { GoogleSheetsModal } from './components/GoogleSheetsModal';
import { HeroLanding } from './components/HeroLanding';
import { HistoryView } from './components/HistoryView';
import { Navbar, type ActiveTab } from './components/Navbar';
import { ResultView } from './components/ResultView';
import type { AssessmentLog, MemberProfile, SheetsStatus, StatsOverview } from './types/assessment';
import { fetchSheetsStatus, fetchStatsOverview, logoutMember } from './utils/api';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [showAuthScreen, setShowAuthScreen] = useState(false);
  const [member, setMember] = useState<MemberProfile | null>(null);
  const [latestResult, setLatestResult] = useState<AssessmentLog | null>(null);
  const [stats, setStats] = useState<StatsOverview | null>(null);
  const [sheetsStatus, setSheetsStatus] = useState<SheetsStatus | null>(null);
  const [sheetsModalOpen, setSheetsModalOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [postAuthTarget, setPostAuthTarget] = useState<ActiveTab>('assess');

  const refreshGlobals = useCallback(async () => {
    try {
      const [statsRes, sheetsRes] = await Promise.all([
        fetchStatsOverview(),
        fetchSheetsStatus(),
      ]);
      setStats(statsRes.stats);
      setSheetsStatus(sheetsRes.status);
    } catch {
      // Initial stats load failed silently; individual views handle errors explicitly
    }
  }, []);

  useEffect(() => {
    void refreshGlobals();
  }, [refreshGlobals]);

  const showNotice = (msg: string) => {
    setNotice(msg);
  };

  const handleNavigate = (tab: ActiveTab) => {
    setLatestResult(null);
    if ((tab === 'assess' || tab === 'history') && !member) {
      setPostAuthTarget(tab);
      setShowAuthScreen(true);
      setActiveTab(tab);
      return;
    }
    setShowAuthScreen(false);
    setActiveTab(tab);
  };

  const handleOpenAuth = (targetTab: ActiveTab = 'assess') => {
    setPostAuthTarget(targetTab);
    setShowAuthScreen(true);
  };

  const handleAuthSuccess = (authenticatedMember: MemberProfile, message: string) => {
    setMember(authenticatedMember);
    setShowAuthScreen(false);
    setLatestResult(null);
    setActiveTab(postAuthTarget);
    showNotice(message);
    void refreshGlobals();
  };

  const handleLogout = async () => {
    await logoutMember();
    setMember(null);
    setLatestResult(null);
    setShowAuthScreen(false);
    setActiveTab('home');
    showNotice('ออกจากระบบเรียบร้อยแล้ว');
  };

  const handleAssessmentComplete = (assessment: AssessmentLog) => {
    setLatestResult(assessment);
    void refreshGlobals();
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Navbar
        activeTab={activeTab}
        onNavigate={handleNavigate}
        member={member}
        onOpenAuth={() => handleOpenAuth('assess')}
        onLogout={() => void handleLogout()}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {notice && (
          <div
            role="status"
            className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-900"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
              <span>{notice}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="ปิดข้อความแจ้งเตือน"
              className="rounded p-1 text-teal-700 hover:bg-teal-100 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {showAuthScreen ? (
          <AuthPanel
            onSuccess={handleAuthSuccess}
            onCancel={() => {
              setShowAuthScreen(false);
              setActiveTab('home');
            }}
          />
        ) : activeTab === 'home' ? (
          <HeroLanding
            member={member}
            stats={stats}
            sheetsStatus={sheetsStatus}
            onStartAssessment={() => handleNavigate('assess')}
            onOpenAuth={() => handleOpenAuth('assess')}
            onOpenDashboard={() => handleNavigate('dashboard')}
            onOpenSheetsModal={() => setSheetsModalOpen(true)}
          />
        ) : activeTab === 'assess' ? (
          member ? (
            latestResult ? (
              <ResultView
                assessment={latestResult}
                sheetsConnected={Boolean(sheetsStatus?.connected)}
                onOpenSheetsModal={() => setSheetsModalOpen(true)}
                onSheetsSynced={(updated) => setSheetsStatus(updated)}
                onRetake={() => setLatestResult(null)}
                onViewHistory={() => handleNavigate('history')}
                onViewDashboard={() => handleNavigate('dashboard')}
              />
            ) : (
              <AssessmentForm
                member={member}
                onComplete={handleAssessmentComplete}
              />
            )
          ) : (
            <AuthPanel onSuccess={handleAuthSuccess} />
          )
        ) : activeTab === 'history' ? (
          member ? (
            <HistoryView
              member={member}
              sheetsConnected={Boolean(sheetsStatus?.connected)}
              onOpenSheetsModal={() => setSheetsModalOpen(true)}
              onSheetsSynced={(updated) => setSheetsStatus(updated)}
              onStartAssessment={() => handleNavigate('assess')}
            />
          ) : (
            <AuthPanel onSuccess={handleAuthSuccess} />
          )
        ) : (
          <DashboardView
            member={member}
            onStartAssessment={() => handleNavigate('assess')}
            onOpenAuth={() => handleOpenAuth('dashboard')}
          />
        )}
      </main>

      <Footer
        onOpenSheetsModal={() => setSheetsModalOpen(true)}
        sheetsConnected={Boolean(sheetsStatus?.connected)}
      />

      <GoogleSheetsModal
        open={sheetsModalOpen}
        onClose={() => setSheetsModalOpen(false)}
        status={sheetsStatus}
        member={member}
        onStatusUpdated={(updated) => setSheetsStatus(updated)}
        onRequireAuth={() => handleOpenAuth('home')}
      />
    </div>
  );
}
