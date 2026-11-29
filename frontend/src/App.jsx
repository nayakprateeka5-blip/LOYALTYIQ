import React, { useCallback, useEffect, useState } from 'react';
import { extractErrorMessage, loyaltyApi } from './services/api';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import OverviewPage from './pages/OverviewPage';
import CustomersPage from './pages/CustomersPage';
import PredictionsPage from './pages/PredictionsPage';
import ExplainableAIPage from './pages/ExplainableAIPage';
import RetentionCenterPage from './pages/RetentionCenterPage';
import AnalyticsPage from './pages/AnalyticsPage';
import SettingsPage from './pages/SettingsPage';

export default function App() {
  const [activeTab, setActiveTab] = useState('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');

  const [systemHealth, setSystemHealth] = useState(null);
  const [modelInfo, setModelInfo] = useState(null);
  const [overview, setOverview] = useState(null);
  const [recentPredictions, setRecentPredictions] = useState([]);
  const [retentionSummary, setRetentionSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [globalError, setGlobalError] = useState('');

  const [prefillCustomer, setPrefillCustomer] = useState(null);
  const [latestAnalysis, setLatestAnalysis] = useState(null);

  const [reviewerName, setReviewerName] = useState('Elena Vance');
  const [reviewerRole, setReviewerRole] = useState('Retention Lead');

  const refreshGlobalData = useCallback(async () => {
    setGlobalError('');
    try {
      const [healthRes, infoRes, overviewRes, predsRes, retSummaryRes] = await Promise.all([
        loyaltyApi.getHealth(),
        loyaltyApi.getModelInfo(),
        loyaltyApi.getOverview(),
        loyaltyApi.getRecentPredictions(12),
        loyaltyApi.getRetentionSummary(),
      ]);
      setSystemHealth(healthRes);
      setModelInfo(infoRes);
      setOverview(overviewRes);
      setRecentPredictions(predsRes);
      setRetentionSummary(retSummaryRes);
    } catch (err) {
      setGlobalError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshGlobalData();
  }, [refreshGlobalData]);

  const handleAnalyzeCustomerFromDirectory = (customer) => {
    setPrefillCustomer(customer);
    setActiveTab('predictions');
  };

  const handleInspectPrediction = (prediction) => {
    setLatestAnalysis(prediction);
    setActiveTab('xai');
  };

  return (
    <div className="app-shell">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        pendingCount={retentionSummary?.pending_actions || 0}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="main-column">
        <Header
          searchQuery={globalSearch}
          onSearchChange={setGlobalSearch}
          onSearchSubmit={() => setActiveTab('customers')}
          systemHealth={systemHealth}
          pendingActionsCount={retentionSummary?.pending_actions || 0}
          recentActivities={retentionSummary?.recent_activities || []}
          reviewerName={reviewerName}
          onToggleMobileMenu={() => setMobileMenuOpen((prev) => !prev)}
          onNavigateRetention={() => setActiveTab('retention')}
        />

        <main className="page-content">
          {globalError && (
            <div className="error-banner">
              <span>Backend connection issue: {globalError}</span>
              <button className="btn btn-secondary btn-sm" onClick={refreshGlobalData}>
                Retry
              </button>
            </div>
          )}

          {activeTab === 'overview' && (
            <OverviewPage
              overview={overview}
              recentPredictions={recentPredictions}
              recentActivities={retentionSummary?.recent_activities || []}
              loading={loading}
              onNavigate={setActiveTab}
              onInspectPrediction={handleInspectPrediction}
            />
          )}

          {activeTab === 'customers' && (
            <CustomersPage
              globalSearch={globalSearch}
              onAnalyzeInWorkbench={handleAnalyzeCustomerFromDirectory}
              onDataChanged={refreshGlobalData}
            />
          )}

          {activeTab === 'predictions' && (
            <PredictionsPage
              prefillCustomer={prefillCustomer}
              latestAnalysis={latestAnalysis}
              onAnalysisResult={(res) => {
                setLatestAnalysis(res);
                refreshGlobalData();
              }}
              onSavedRecommendation={refreshGlobalData}
              onOpenExplainableAI={() => setActiveTab('xai')}
              onOpenRetentionCenter={() => setActiveTab('retention')}
            />
          )}

          {activeTab === 'xai' && (
            <ExplainableAIPage
              activeAnalysis={latestAnalysis}
              recentPredictions={recentPredictions}
              modelInfo={modelInfo}
            />
          )}

          {activeTab === 'retention' && (
            <RetentionCenterPage
              reviewerName={reviewerName}
              reviewerRole={reviewerRole}
              onDataChanged={refreshGlobalData}
            />
          )}

          {activeTab === 'analytics' && <AnalyticsPage />}

          {activeTab === 'settings' && (
            <SettingsPage
              systemHealth={systemHealth}
              modelInfo={modelInfo}
              reviewerName={`${reviewerName} (${reviewerRole})`}
              reviewerRole={reviewerRole}
              onReviewerChange={(name, role) => {
                setReviewerName(name);
                setReviewerRole(role);
              }}
              onRefreshHealth={refreshGlobalData}
            />
          )}
        </main>
      </div>
    </div>
  );
}

