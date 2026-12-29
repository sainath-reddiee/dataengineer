// src/App.jsx - FIXED VERSION
import React, { Suspense, lazy, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Routes, Route, useLocation, Link, Navigate } from 'react-router-dom';
import Layout from '@/components/Layout';
import ErrorBoundary from '@/components/ErrorBoundary';
import MobileOptimization from '@/components/MobileOptimization';
import { trackPageView, trackEvent } from '@/utils/analytics';
import { recordReferralIfAny } from '@/utils/aiReferralTracker';
import { recordEngagementRoute, bootstrapEngagementListeners } from '@/utils/engagementTracker';
import { useApiDebugger } from '@/hooks/useApiDebugger';
import CookieConsent from '@/components/CookieConsent';
import FocusReader from '@/components/FocusReader';
import SilentBoundary from '@/components/SilentBoundary';
import { isChunkLoadError, reloadForStaleChunk } from '@/utils/chunkReload';
import { getParkedSsgContent } from '@/utils/ssgArticle';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';
// Lazy load pages for code splitting.
// ArticlePage is eagerly imported so AdSense human reviewers never see
// a loading skeleton while a lazy chunk downloads. (formerly lazy(() => import('./pages/ArticlePage')))
// The SSG static HTML bridges the first-paint gap, but the React component must be in the
// main bundle for instant hydration.
const HomePage = lazy(() => import('./pages/HomePage'));
import ArticlePage from './pages/ArticlePage';
const CategoryPage = lazy(() => import('./pages/CategoryPage'));
const TagPage = lazy(() => import('./pages/TagPage'));
const AboutPage = lazy(() => import('./pages/AboutPage'));
const AllArticlesPage = lazy(() => import('./pages/AllArticlesPage'));
const ContactPage = lazy(() => import('./pages/ContactPage'));
const PrivacyPolicyPage = lazy(() => import('./pages/PrivacyPolicyPage'));
const TermsOfServicePage = lazy(() => import('./pages/TermsOfServicePage'));
const NewsletterPage = lazy(() => import('./pages/NewsletterPage'));
const DisclaimerPage = lazy(() => import('./pages/DisclaimerPage'));
const RefundPolicyPage = lazy(() => import('./pages/RefundPolicyPage'));
const EditorialStandardsPage = lazy(() => import('./pages/EditorialStandardsPage'));
const HowToCitePage = lazy(() => import('./pages/HowToCitePage'));
const ReadingListPage = lazy(() => import('./pages/ReadingListPage'));
const ContributePage = lazy(() => import('./pages/ContributePage'));
const ContributorsPage = lazy(() => import('./pages/ContributorsPage'));
const ContributorProfilePage = lazy(() => import('./pages/ContributorProfilePage'));
// Admin: Contributor Manager
const ContributorManagerPage = lazy(() => import('./pages/admin/ContributorManagerPage'));
const GuestProposalsPage = lazy(() => import('./pages/admin/GuestProposalsPage'));
const NewsPage = lazy(() => import('./pages/NewsPage'));
const WeeklyPage = lazy(() => import('./pages/WeeklyPage'));
const PseoGuidePage = lazy(() => import('./pages/PseoGuidePage').then(m => ({ default: m.PseoGuidePage })));
const PseoGuideHubPage = lazy(() => import('./pages/PseoGuidePage').then(m => ({ default: m.PseoGuideHubPage })));
const ApiDebugger = lazy(() => import('./components/ApiDebugger'));
const TagsArchivePage = lazy(() => import('./pages/TagsArchivePage'));
const Certification = lazy(() => import('./pages/Certification'));
const AdvertisePage = lazy(() => import('./pages/AdvertisePage'));
const SupportPage = lazy(() => import('./pages/SupportPage'));
const AdvertiseCheckoutPage = lazy(() => import('./pages/AdvertiseCheckoutPage'));
const AnnouncementsPage = lazy(() => import('./pages/AnnouncementsPage'));
const SponsorDashboardPage = lazy(() => import('./pages/SponsorDashboardPage'));

// PSEO Pages (Programmatic SEO)
const GlossaryHubPage = lazy(() => import('./pages/GlossaryHubPage'));
const ConceptsHubPage = lazy(() => import('./pages/ConceptsPage').then(m => ({ default: m.ConceptsHubPage })));
const ConceptDetailPage = lazy(() => import('./pages/ConceptsPage').then(m => ({ default: m.ConceptDetailPage })));
const GlossaryPage = lazy(() => import('./pages/GlossaryPage'));
const TechnicalDictionaryHubPage = lazy(() => import('./pages/PlainEnglishPage').then(m => ({ default: m.TechnicalDictionaryHubPage })));
const TechnicalDictionaryTermPage = lazy(() => import('./pages/PlainEnglishPage').then(m => ({ default: m.TechnicalDictionaryTermPage })));
const ComparisonHubPage = lazy(() => import('./pages/ComparisonHubPage'));
const ComparisonPage = lazy(() => import('./pages/ComparisonPage'));
const CheatSheetHubPage = lazy(() => import('./pages/CheatSheetHubPage'));
const CheatSheetPage = lazy(() => import('./pages/CheatSheetPage'));

// Tools (interactive public calculators)
const ToolsHubPage = lazy(() => import('./pages/ToolsHubPage'));
const CostCalculatorPage = lazy(() => import('./pages/CostCalculatorPage'));
const CreditCostPage = lazy(() => import('./pages/CreditCostPage'));
const QueryCostEstimatorPage = lazy(() => import('./pages/QueryCostEstimatorPage'));
const WarehouseSizingPage = lazy(() => import('./pages/WarehouseSizingPage'));
const DatabricksCostPage = lazy(() => import('./pages/DatabricksCostPage'));
const DbtCloudCostPage = lazy(() => import('./pages/DbtCloudCostPage'));
const SqlFormatterPage = lazy(() => import('./pages/SqlFormatterPage'));
const CronBuilderPage = lazy(() => import('./pages/CronBuilderPage'));
const JsonToSqlPage = lazy(() => import('./pages/JsonToSqlPage'));
const CsvToSqlPage = lazy(() => import('./pages/CsvToSqlPage'));
const DbtSchemaGeneratorPage = lazy(() => import('./pages/DbtSchemaGeneratorPage'));
const UnixTimestampPage = lazy(() => import('./pages/UnixTimestampPage'));
const BigQueryCostPage = lazy(() => import('./pages/BigQueryCostPage'));
const SqlPlaygroundPage = lazy(() => import('./pages/SqlPlaygroundPage'));
const FormatConverterPage = lazy(() => import('./pages/FormatConverterPage'));
const WarehouseComparisonCalculatorPage = lazy(() => import('./pages/WarehouseComparisonCalculatorPage'));
const CheatSheetCategoryPage = lazy(() => import('./pages/CheatSheetCategoryPage'));
const InterviewPrepHubPage = lazy(() => import('./pages/InterviewPrepHubPage'));
const PracticeHubPage = lazy(() => import('./pages/PracticeHubPage'));
const PracticeQuizPage = lazy(() => import('./pages/PracticeQuizPage'));
const PracticeTopicPage = lazy(() => import('./pages/PracticeTopicPage'));
const PracticeQuestionPage = lazy(() => import('./pages/PracticeQuestionPage'));
const PracticeMockExamPage = lazy(() => import('./pages/PracticeMockExamPage'));
const RoadmapsHubPage = lazy(() => import('./pages/RoadmapsHubPage'));
const RoadmapPage = lazy(() => import('./pages/RoadmapPage'));
const InterviewQuestionBankPage = lazy(() => import('./pages/InterviewQuestionBankPage'));
const InterviewDrillPage = lazy(() => import('./pages/InterviewDrillPage'));
const InterviewTrackPage = lazy(() => import('./pages/InterviewTrackPage'));
const WarehouseCostEstimatorPage = lazy(() => import('./pages/WarehouseCostEstimatorPage'));
const KafkaPartitionCalculatorPage = lazy(() => import('./pages/KafkaPartitionCalculatorPage'));
const SparkExecutorSizingPage = lazy(() => import('./pages/SparkExecutorSizingPage'));
const RegexTesterPage = lazy(() => import('./pages/RegexTesterPage'));
const ParquetStorageEstimatorPage = lazy(() => import('./pages/ParquetStorageEstimatorPage'));
const S3StorageCostPage = lazy(() => import('./pages/S3StorageCostPage'));
const CronScheduleConverterPage = lazy(() => import('./pages/CronScheduleConverterPage'));
const SqlDialectTranslatorPage = lazy(() => import('./pages/SqlDialectTranslatorPage'));
const JwtBase64DecoderPage = lazy(() => import('./pages/JwtBase64DecoderPage'));
const SqlInListBuilderPage = lazy(() => import('./pages/SqlInListBuilderPage'));
const WindowFunctionBuilderPage = lazy(() => import('./pages/WindowFunctionBuilderPage'));
const SqlMergeGeneratorPage = lazy(() => import('./pages/SqlMergeGeneratorPage'));
const SnowflakeCopyIntoGeneratorPage = lazy(() => import('./pages/SnowflakeCopyIntoGeneratorPage'));
const SnowflakeTaskGeneratorPage = lazy(() => import('./pages/SnowflakeTaskGeneratorPage'));
const QueryPruningEstimatorPage = lazy(() => import('./pages/QueryPruningEstimatorPage'));
const DbtIncrementalGeneratorPage = lazy(() => import('./pages/DbtIncrementalGeneratorPage'));
const DbtSnapshotGeneratorPage = lazy(() => import('./pages/DbtSnapshotGeneratorPage'));
const DbtTestsGeneratorPage = lazy(() => import('./pages/DbtTestsGeneratorPage'));
const AirflowDagGeneratorPage = lazy(() => import('./pages/AirflowDagGeneratorPage'));
const AirflowDataIntervalCalculatorPage = lazy(() => import('./pages/AirflowDataIntervalCalculatorPage'));
const PipelineCostPerRunPage = lazy(() => import('./pages/PipelineCostPerRunPage'));
const RedshiftCostPage = lazy(() => import('./pages/RedshiftCostPage'));
const SodaclChecksGeneratorPage = lazy(() => import('./pages/SodaclChecksGeneratorPage'));
const DataQualityRuleSqlPage = lazy(() => import('./pages/DataQualityRuleSqlPage'));
const SchemaDriftDiffPage = lazy(() => import('./pages/SchemaDriftDiffPage'));
const ErdGeneratorPage = lazy(() => import('./pages/ErdGeneratorPage'));
const DdlDialectConverterPage = lazy(() => import('./pages/DdlDialectConverterPage'));
const JsonFlattenerPage = lazy(() => import('./pages/JsonFlattenerPage'));
const ParquetInspectorPage = lazy(() => import('./pages/ParquetInspectorPage'));
const KafkaConsumerLagCalculatorPage = lazy(() => import('./pages/KafkaConsumerLagCalculatorPage'));
const SqlLineageExtractorPage = lazy(() => import('./pages/SqlLineageExtractorPage'));
const PiiScannerPage = lazy(() => import('./pages/PiiScannerPage'));
const ApiIngestionCodeGeneratorPage = lazy(() => import('./pages/ApiIngestionCodeGeneratorPage'));
const SyntheticTestDataGeneratorPage = lazy(() => import('./pages/SyntheticTestDataGeneratorPage'));
const AirflowBackfillPlannerPage = lazy(() => import('./pages/AirflowBackfillPlannerPage'));
const ApiResponseProfilerPage = lazy(() => import('./pages/ApiResponseProfilerPage'));
const AvroSchemaCompatibilityCheckerPage = lazy(() => import('./pages/AvroSchemaCompatibilityCheckerPage'));
const CsvDelimiterEncodingDetectorPage = lazy(() => import('./pages/CsvDelimiterEncodingDetectorPage'));
const CsvJsonDataProfilerPage = lazy(() => import('./pages/CsvJsonDataProfilerPage'));
const DataDictionaryGeneratorPage = lazy(() => import('./pages/DataDictionaryGeneratorPage'));
const DataMaskingSqlGeneratorPage = lazy(() => import('./pages/DataMaskingSqlGeneratorPage'));
const DateFormatCodeConverterPage = lazy(() => import('./pages/DateFormatCodeConverterPage'));
const DateSpineGeneratorPage = lazy(() => import('./pages/DateSpineGeneratorPage'));
const DbtSelectionSyntaxBuilderPage = lazy(() => import('./pages/DbtSelectionSyntaxBuilderPage'));
const DbtSourceFreshnessGeneratorPage = lazy(() => import('./pages/DbtSourceFreshnessGeneratorPage'));
const DedupeKeyAnalyserPage = lazy(() => import('./pages/DedupeKeyAnalyserPage'));
const DynamicTableGeneratorPage = lazy(() => import('./pages/DynamicTableGeneratorPage'));
const FreshnessSlaThresholdPage = lazy(() => import('./pages/FreshnessSlaThresholdPage'));
const JoinVisualiserPage = lazy(() => import('./pages/JoinVisualiserPage'));
const KafkaTopicConfigGeneratorPage = lazy(() => import('./pages/KafkaTopicConfigGeneratorPage'));
const PartitioningClusteringDdlPage = lazy(() => import('./pages/PartitioningClusteringDdlPage'));
const PipelineSlaDeadlineCalculatorPage = lazy(() => import('./pages/PipelineSlaDeadlineCalculatorPage'));
const PySparkSnippetGeneratorPage = lazy(() => import('./pages/PySparkSnippetGeneratorPage'));
const ScdType2MergePage = lazy(() => import('./pages/ScdType2MergePage'));
const SnowflakeCortexAiCostCalculatorPage = lazy(() => import('./pages/SnowflakeCortexAiCostCalculatorPage'));
const SnowflakeRbacGrantGeneratorPage = lazy(() => import('./pages/SnowflakeRbacGrantGeneratorPage'));
const SnowpipeCostCalculatorPage = lazy(() => import('./pages/SnowpipeCostCalculatorPage'));
const SqlAntiPatternLinterPage = lazy(() => import('./pages/SqlAntiPatternLinterPage'));
const SqlToPandasPolarsPysparkPage = lazy(() => import('./pages/SqlToPandasPolarsPysparkPage'));

// Not Found Page
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));
const SqlPivotGeneratorPage = lazy(() => import('./pages/SqlPivotGeneratorPage'));
const SqlQueryExplainerPage = lazy(() => import('./pages/SqlQueryExplainerPage'));
const SqlCaseWhenGeneratorPage = lazy(() => import('./pages/SqlCaseWhenGeneratorPage'));
const RecursiveCteGeneratorPage = lazy(() => import('./pages/RecursiveCteGeneratorPage'));
const SnowflakeClusteringKeyAdvisorPage = lazy(() => import('./pages/SnowflakeClusteringKeyAdvisorPage'));
const SnowflakeTimeTravelCostCalculatorPage = lazy(() => import('./pages/SnowflakeTimeTravelCostCalculatorPage'));
const SnowflakeAutoSuspendCalculatorPage = lazy(() => import('./pages/SnowflakeAutoSuspendCalculatorPage'));
const StarSchemaGeneratorPage = lazy(() => import('./pages/StarSchemaGeneratorPage'));
const SurrogateHashKeyGeneratorPage = lazy(() => import('./pages/SurrogateHashKeyGeneratorPage'));
const DbtProjectLinterPage = lazy(() => import('./pages/DbtProjectLinterPage'));
const DbtManifestLineageViewerPage = lazy(() => import('./pages/DbtManifestLineageViewerPage'));
const DbtExposuresSemanticYamlGeneratorPage = lazy(() => import('./pages/DbtExposuresSemanticYamlGeneratorPage'));
const DbtJinjaMacroPlaygroundPage = lazy(() => import('./pages/DbtJinjaMacroPlaygroundPage'));
const AirflowRetryTimeoutCalculatorPage = lazy(() => import('./pages/AirflowRetryTimeoutCalculatorPage'));
const AirflowConnectionUriBuilderPage = lazy(() => import('./pages/AirflowConnectionUriBuilderPage'));
const DagDependencyVisualiserPage = lazy(() => import('./pages/DagDependencyVisualiserPage'));
const KubernetesPodOperatorCalculatorPage = lazy(() => import('./pages/KubernetesPodOperatorCalculatorPage'));
const NamingConventionLinterPage = lazy(() => import('./pages/NamingConventionLinterPage'));
const CloudEgressCostCalculatorPage = lazy(() => import('./pages/CloudEgressCostCalculatorPage'));
const AzureFabricCapacityCalculatorPage = lazy(() => import('./pages/AzureFabricCapacityCalculatorPage'));
const IngestionToolCostEstimatorPage = lazy(() => import('./pages/IngestionToolCostEstimatorPage'));
const StorageLifecycleSavingsCalculatorPage = lazy(() => import('./pages/StorageLifecycleSavingsCalculatorPage'));
const BiDashboardQueryCostCalculatorPage = lazy(() => import('./pages/BiDashboardQueryCostCalculatorPage'));
const GreatExpectationsSuiteGeneratorPage = lazy(() => import('./pages/GreatExpectationsSuiteGeneratorPage'));
const ReferentialIntegrityCheckerPage = lazy(() => import('./pages/ReferentialIntegrityCheckerPage'));
const DataContractGeneratorPage = lazy(() => import('./pages/DataContractGeneratorPage'));
const AnomalyThresholdCalculatorPage = lazy(() => import('./pages/AnomalyThresholdCalculatorPage'));
const JsonSchemaInferenceValidatorPage = lazy(() => import('./pages/JsonSchemaInferenceValidatorPage'));
const YamlValidatorConverterPage = lazy(() => import('./pages/YamlValidatorConverterPage'));
const IcebergDeltaMetadataInspectorPage = lazy(() => import('./pages/IcebergDeltaMetadataInspectorPage'));
const NdjsonConverterPage = lazy(() => import('./pages/NdjsonConverterPage'));
const SparkSkewShuffleEstimatorPage = lazy(() => import('./pages/SparkSkewShuffleEstimatorPage'));
const DebeziumCdcConfigGeneratorPage = lazy(() => import('./pages/DebeziumCdcConfigGeneratorPage'));
const KafkaConnectConfigGeneratorPage = lazy(() => import('./pages/KafkaConnectConfigGeneratorPage'));
const StreamingWindowWatermarkCalculatorPage = lazy(() => import('./pages/StreamingWindowWatermarkCalculatorPage'));
const RetentionPurgeSqlGeneratorPage = lazy(() => import('./pages/RetentionPurgeSqlGeneratorPage'));
const OpenLineageEventGeneratorPage = lazy(() => import('./pages/OpenLineageEventGeneratorPage'));
const AccessMatrixAuditorPage = lazy(() => import('./pages/AccessMatrixAuditorPage'));
const CurlToPythonConverterPage = lazy(() => import('./pages/CurlToPythonConverterPage'));
const PandasToSqlDdlGeneratorPage = lazy(() => import('./pages/PandasToSqlDdlGeneratorPage'));
const SnowparkDbtPythonModelGeneratorPage = lazy(() => import('./pages/SnowparkDbtPythonModelGeneratorPage'));
const GrokLogPatternBuilderPage = lazy(() => import('./pages/GrokLogPatternBuilderPage'));
const CidrNetworkPolicyGeneratorPage = lazy(() => import('./pages/CidrNetworkPolicyGeneratorPage'));
const FileChecksumVerifierPage = lazy(() => import('./pages/FileChecksumVerifierPage'));
const UuidUlidGeneratorPage = lazy(() => import('./pages/UuidUlidGeneratorPage'));

// Admin Pages (SEO Toolkit)
const AdminLayout = lazy(() => import('./components/admin/AdminLayout'));
const SEODashboard = lazy(() => import('./pages/admin/SEODashboard'));
const ScannerPage = lazy(() => import('./pages/admin/ScannerPage'));
const BulkScanPage = lazy(() => import('./pages/admin/BulkScanPage'));
const ComparePage = lazy(() => import('./pages/admin/ComparePage'));
const SchemaPage = lazy(() => import('./pages/admin/SchemaPage'));
const SponsorManagerPage = lazy(() => import('./pages/admin/SponsorManagerPage'));
const SerpPreviewPage = lazy(() => import('./pages/admin/SerpPreviewPage'));
const AISuitePage = lazy(() => import('./pages/admin/AISuitePage'));
const ChecklistPage = lazy(() => import('./pages/admin/ChecklistPage'));
const ContentOptimizerPage = lazy(() => import('./pages/admin/ContentOptimizerPage'));
const CtrLabPage = lazy(() => import('./pages/admin/CtrLabPage'));
const ReadabilityPage = lazy(() => import('./pages/admin/ReadabilityPage'));
const InternalLinksPage = lazy(() => import('./pages/admin/InternalLinksPage'));
const FreshnessPage = lazy(() => import('./pages/admin/FreshnessPage'));
const RankDashboardPage = lazy(() => import('./pages/admin/RankDashboardPage'));
const RevenueProjectionPage = lazy(() => import('./pages/admin/RevenueProjectionPage'));
const TopicClustersPage = lazy(() => import('./pages/admin/TopicClustersPage'));
const ContentCalendarPage = lazy(() => import('./pages/admin/ContentCalendarPage'));
const CompetitorGapPage = lazy(() => import('./pages/admin/CompetitorGapPage'));
const SmartLinkingPage = lazy(() => import('./pages/admin/SmartLinkingPage'));
const CTRFixerPage = lazy(() => import('./pages/admin/CTRFixerPage'));
const StrikingDistancePage = lazy(() => import('./pages/admin/StrikingDistancePage'));
const MoneyQueuePage = lazy(() => import('./pages/admin/MoneyQueuePage'));
const ContentRadarPage = lazy(() => import('./pages/admin/ContentRadarPage'));
const ContentPatchesPage = lazy(() => import('./pages/admin/ContentPatchesPage'));
const RewritePublishPage = lazy(() => import('./pages/admin/RewritePublishPage'));
const LinkManagerPage = lazy(() => import('./pages/admin/LinkManagerPage'));
const ContentDecayPage = lazy(() => import('./pages/admin/ContentDecayPage'));
const SnippetOptimizerPage = lazy(() => import('./pages/admin/SnippetOptimizerPage'));
const KeywordInjectorPage = lazy(() => import('./pages/admin/KeywordInjectorPage'));
const CannibalizationPage = lazy(() => import('./pages/admin/CannibalizationPage'));
const PAAOptimizerPage = lazy(() => import('./pages/admin/PAAOptimizerPage'));
const ArticleOptimizerPage = lazy(() => import('./pages/admin/ArticleOptimizerPage'));
const KeywordTargetPage = lazy(() => import('./pages/admin/KeywordTargetPage'));
const ArticleFixerPage = lazy(() => import('./pages/admin/ArticleFixerPage'));
const TrendIntelligencePage = lazy(() => import('./pages/admin/TrendIntelligencePage'));
const ArticleWriterPage = lazy(() => import('./pages/admin/ArticleWriterPage'));
const SerpIntelligencePage = lazy(() => import('./pages/admin/SerpIntelligencePage'));
const ActivityHistoryPage = lazy(() => import('./pages/admin/ActivityHistoryPage'));
const WeeklyDigestPage = lazy(() => import('./pages/admin/WeeklyDigestPage'));
const NewsletterGatePage = lazy(() => import('./pages/admin/NewsletterGatePage'));

// Keep this tiny. A full-viewport "Loading Article…" overlay was what
// AdSense snapshots when a lazy chunk is still in flight.
const LoadingFallback = ({ text = "Loading..." }) => (
  <div className="h-1 w-full bg-slate-800 overflow-hidden" role="status" aria-live="polite" aria-label={text}>
    <div className="h-full w-1/3 bg-blue-500 animate-pulse" />
  </div>
);

// Per-route error boundary — catches crashes within individual pages
// so the Layout (nav/footer) stays functional
class RouteErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, isChunkError: false };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error, isChunkError: isChunkLoadError(error) };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Route error:', error, errorInfo);
    if (window.Sentry) {
      window.Sentry.captureException(error, { extra: errorInfo });
    }

    // One shared, windowed stale-chunk recovery (chunkReload.js): a second
    // deploy in a long-lived tab recovers too, loops still impossible.
    if (isChunkLoadError(error)) reloadForStaleChunk();
  }

  handleRetry = () => {
    // For chunk errors, a hard reload is needed to get fresh asset URLs
    if (this.state.isChunkError) {
      try { sessionStorage.removeItem('chunk_reload_at'); } catch { /* ignore */ }
      window.location.reload();
      return;
    }
    this.setState({ hasError: false, error: null, isChunkError: false });
  };

  render() {
    if (this.state.hasError) {
      // Article/detail routes: parked SSG prose must never be replaced by
      // an error screen. Show the saved version + slim reload notice.
      const parked = typeof window !== 'undefined'
        ? getParkedSsgContent(window.location.pathname)
        : '';
      if (parked) {
        return (
          <div className="container mx-auto max-w-4xl px-6 py-8">
            <div className="mb-6 flex flex-wrap items-center gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="status">
              <span>Showing the saved version of this page.</span>
              <button onClick={() => window.location.reload()} className="font-semibold underline min-h-[44px]">
                Reload for interactive features
              </button>
            </div>
            <div className="article-content" dangerouslySetInnerHTML={{ __html: parked }} />
          </div>
        );
      }
      return (
        <div className="min-h-[60vh] flex items-center justify-center p-6">
          <div className="text-center max-w-lg">
            <div className="mx-auto w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center mb-6">
              <AlertTriangle className="w-8 h-8 text-red-400" />
            </div>
            <h2 className="text-2xl font-bold text-white mb-3">
              {this.state.isChunkError ? 'New version available' : 'This page ran into a problem'}
            </h2>
            <p className="text-gray-400 mb-6">
              {this.state.isChunkError
                ? 'The site has been updated since your last visit. Click below to load the latest version.'
                : 'Something went wrong loading this page. The rest of the site still works fine.'}
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button
                onClick={this.handleRetry}
                className="bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 px-5 rounded-lg transition-colors flex items-center justify-center"
              >
                <RefreshCw className="mr-2 h-4 w-4" />
                Try Again
              </button>
              <Link
                to="/"
                className="bg-gray-700 hover:bg-gray-600 text-white font-semibold py-2.5 px-5 rounded-lg transition-colors flex items-center justify-center"
              >
                <Home className="mr-2 h-4 w-4" />
                Go Home
              </Link>
            </div>
            {import.meta.env.DEV && this.state.error && (
              <details className="text-left bg-gray-900/50 rounded-lg p-4 mt-6">
                <summary className="cursor-pointer text-yellow-400 text-sm font-medium">Error details</summary>
                <pre className="text-xs text-gray-300 mt-2 overflow-auto max-h-40">
                  {this.state.error.toString()}
                  {this.state.error.stack && `\n\n${this.state.error.stack}`}
                </pre>
              </details>
            )}
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// Helper: wraps a lazy page in Suspense + per-route error boundary
const SafeRoute = ({ children, fallbackText = "Loading..." }) => {
  const location = useLocation();
  // Cold-load lazy detail routes: keep parked SSG prose on screen while the
  // chunk downloads instead of blanking to a 4px bar (26 Dec crawl P1).
  const parked = getParkedSsgContent(location.pathname);
  const fallback = parked ? (
    <div className="container mx-auto max-w-4xl px-6 py-8">
      <LoadingFallback text={fallbackText} />
      <div className="article-content" dangerouslySetInnerHTML={{ __html: parked }} />
    </div>
  ) : (
    <LoadingFallback text={fallbackText} />
  );
  return (
    <RouteErrorBoundary key={location.pathname}>
      <Suspense fallback={fallback}>
        {children}
      </Suspense>
    </RouteErrorBoundary>
  );
};

// Combined Route Change Tracker for Analytics + Accessibility
const RouteChangeTracker = ({ onRouteChange }) => {
  const location = useLocation();
  const isFirstLoad = useRef(true);
  const prevPathname = useRef(location.pathname);

  useEffect(() => {
    if (typeof performance !== "undefined" && performance.mark) {
      // Use a fixed mark name and clear previous entries to avoid unbounded growth
      performance.clearMarks('route-change');
      performance.mark('route-change');
    }

    document.documentElement.classList.toggle('deh-on-home', location.pathname === '/');

    trackPageView(location.pathname + location.search);

    // Classify landing as an AI-assistant referral (no-op after first session hit).
    try { recordReferralIfAny(); } catch { /* ignore */ }

    // Record engagement funnel signals (first route = landing, later = second-click).
    try { recordEngagementRoute(); } catch { /* ignore */ }

    // A cold article load already painted static HTML. Scrolling to top here
    // yanks readers who started scrolling before React mounted.
    const pathnameChanged = prevPathname.current !== location.pathname;
    prevPathname.current = location.pathname;
    if (isFirstLoad.current) {
      isFirstLoad.current = false;
    } else if (pathnameChanged) {
      // Search-only changes are filter state on hub pages: preserve scroll
      // and focus so ticking a filter never jumps the reader to the hero.
      window.scrollTo({ top: 0, behavior: 'instant' });
      const main = document.getElementById('main-content');
      if (main) main.focus({ preventScroll: true });
    }

    // Announce page change to screen readers after a short delay
    // so the new page title has time to render
    const timer = setTimeout(() => {
      const pageTitle = document.title || 'Page';
      onRouteChange(pageTitle);
    }, 100);

    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- dependency list kept as written; changing it would change when this runs
  }, [location.pathname, location.search]);

  return null;
};

// Where focus should land when the focused element sits inside a
// static shell node that is about to be removed: the equivalent
// React header control when there is a visible one (same href, the
// theme toggle, the Sections mega-panel button for /#sections),
// otherwise #main-content. Never <body> by default.
// Self-contained on purpose: scripts/verifyMobilePerf.js extracts
// and exercises these exact functions against a stub DOM.
function staticShellFocusTarget(active) {
  const header = document.querySelector('#root header');
  const visible = (el) => !!el && el.getClientRects().length > 0;
  if (header) {
    if (active.hasAttribute && active.hasAttribute('data-deh-theme-toggle')) {
      const toggle = Array.from(header.querySelectorAll('button')).find(
        (b) => /^Switch to /.test(b.getAttribute('aria-label') || '') && visible(b)
      );
      if (toggle) return toggle;
    }
    const href = active.getAttribute ? active.getAttribute('href') : null;
    if (href) {
      try {
        const url = new URL(href, window.location.href);
        const path = url.pathname.replace(/\/+$/, '') || '/';
        const match = Array.from(header.querySelectorAll('a[href]')).find((a) => {
          const link = new URL(a.getAttribute('href'), window.location.href);
          return ((link.pathname.replace(/\/+$/, '') || '/') === path)
            && link.hash === url.hash && visible(a);
        });
        if (match) return match;
        if (url.hash === '#sections') {
          const sections = Array.from(header.querySelectorAll('button')).find(
            (b) => (b.textContent || '').trim() === 'Sections' && visible(b)
          );
          if (sections) return sections;
        }
      } catch { /* unparseable href: fall through to main */ }
    }
  }
  return document.getElementById('main-content');
}

// Remove the index.html static shell from the DOM once React has
// mounted (pre-paint, from App's layout effect): the React header
// replaces the static nav/spacer on every route, and off-home the
// static hero has no React counterpart, so it goes too. On home
// the hero is left for Hero.jsx, which removes it in its own
// layout effect when the React cover mounts — removing it here
// could leave a hero-less frame if HomePage is still suspended,
// and the body.react-loaded shell CSS remains the fallback that
// hides any shell node this never reaches. CSS-hiding alone left
// a duplicate nav + H1 in the DOM for the whole session.
function retireStaticShell() {
  const isHome = (window.location.pathname.replace(/\/+$/, '') || '/') === '/';
  const ids = isHome
    ? ['deh-static-nav', 'deh-static-spacer']
    : ['deh-static-nav', 'deh-static-spacer', 'deh-static-hero'];
  const shells = ids.map((id) => document.getElementById(id)).filter(Boolean);
  if (shells.length === 0) return;
  const active = document.activeElement;
  const target = active && shells.some((s) => s.contains(active))
    ? staticShellFocusTarget(active)
    : null;
  shells.forEach((s) => s.remove());
  if (target) target.focus({ preventScroll: true });
}

function App() {
  const { debugMode } = useApiDebugger();
  const [routeAnnouncement, setRouteAnnouncement] = useState('');

  // Pre-paint: retire the static nav/spacer (and the static hero
  // off-home) now that the React header is in the DOM.
  useLayoutEffect(() => {
    retireStaticShell();
  }, []);

  useEffect(() => {
    // Signal that React has actually mounted and rendered
    document.body.classList.remove('react-loading');
    document.body.classList.add('react-loaded');
    window.dispatchEvent(new Event('react-mounted'));

    // Wire engagement listeners (scroll, unload, newsletter). Idempotent.
    try { bootstrapEngagementListeners(); } catch { /* ignore */ }

    if (typeof performance !== "undefined" && performance.mark) {
      performance.mark('app-initialized');
    }

    // Desktop-only prefetch. PSI mobile counts these chunks as unused JS
    // (317 KB on the last homepage run) if they start during the audit.
    const isMobile = typeof window !== 'undefined' && window.innerWidth <= 768;
    const prefetchTimer = !isMobile
      ? setTimeout(() => {
          import('./pages/AllArticlesPage').catch(() => {});
          import('./pages/CategoryPage').catch(() => {});
          import('./pages/ToolsHubPage').catch(() => {});
        }, 3000)
      : null;

    const logPerformance = () => {
      if (typeof performance !== 'undefined') {
        const perfData = performance.getEntriesByType('navigation')[0];
        if (perfData) {
          console.log('⚡ App Performance:', {
            'Total Load': Math.round(perfData.loadEventEnd - perfData.fetchStart) + 'ms',
            'DOM Ready': Math.round(perfData.domContentLoadedEventEnd - perfData.fetchStart) + 'ms',
            'First Paint': performance.getEntriesByType('paint')[0]
              ? Math.round(performance.getEntriesByType('paint')[0].startTime) + 'ms'
              : 'N/A'
          });
        }
      }
    };

    trackEvent({
      action: 'app_initialized',
      category: 'performance',
      label: 'App Loaded'
    });

    setTimeout(logPerformance, 1500);

    return () => clearTimeout(prefetchTimer);
  }, []);

  // Intent prefetch (26 Dec 2026 tab-lag fix): touch has no hover, so the
  // first mobile tap paid full chunk download+parse. pointerdown/touchstart
  // on any internal link starts that route's chunk ~a tap-duration early;
  // focus covers keyboard. Map is section-level, imports dedupe in browser.
  useEffect(() => {
    const loaders = [
      [/^\/articles\/?$/, () => import('./pages/AllArticlesPage')],
      [/^\/category\//, () => import('./pages/CategoryPage')],
      [/^\/tools\/?$/, () => import('./pages/ToolsHubPage')],
      [/^\/weekly\/?$/, () => import('./pages/WeeklyPage')],
      [/^\/concepts(\/|$)/, () => import('./pages/ConceptsPage')],
      [/^\/glossary(\/|$)/, () => import('./pages/GlossaryHubPage')],
      [/^\/technical-dictionary(\/|$)/, () => import('./pages/PlainEnglishPage')],
      [/^\/compare(\/|$)/, () => import('./pages/ComparisonHubPage')],
      [/^\/cheatsheets(\/|$)/, () => import('./pages/CheatSheetHubPage')],
      [/^\/interview-prep(\/|$)/, () => import('./pages/InterviewPrepHubPage')],
      // Practice subroutes prefetch their own page chunk (not the hub)
      // and warm that track's question chunk; the hub itself ships only
      // the manifest, never the bank (29 Dec 2026 bank split).
      [/^\/practice\/[^/]+\/mock-exam\/?$/, (path) => Promise.all([
        import('./pages/PracticeMockExamPage'),
        import('./data/practice/loadTrack').then((m) => m.prefetchQuiz(path.split('/')[2])),
      ])],
      [/^\/practice\/[^/]+\/q\//, (path) => Promise.all([
        import('./pages/PracticeQuestionPage'),
        import('./data/practice/loadTrack').then((m) => m.prefetchQuiz(path.split('/')[2])),
      ])],
      [/^\/practice\/[^/]+\/topics\//, (path) => Promise.all([
        import('./pages/PracticeTopicPage'),
        import('./data/practice/loadTrack').then((m) => m.prefetchQuiz(path.split('/')[2])),
      ])],
      [/^\/practice\/[^/]+\/?$/, (path) => Promise.all([
        import('./pages/PracticeQuizPage'),
        import('./data/practice/loadTrack').then((m) => m.prefetchQuiz(path.split('/')[2])),
      ])],
      [/^\/practice\/?$/, () => import('./pages/PracticeHubPage')],
      [/^\/support\/?$/, () => import('./pages/SupportPage')],
      [/^\/about\/?$/, () => import('./pages/AboutPage')],
    ];
    const seen = new Set();
    const onIntent = (event) => {
      const link = event.target?.closest?.('a[href^="/"]');
      if (!link) return;
      let path;
      try { path = new URL(link.href).pathname; } catch { return; }
      if (seen.has(path)) return;
      const hit = loaders.find(([re]) => re.test(path));
      if (!hit) return;
      seen.add(path);
      hit[1](path).catch(() => { seen.delete(path); });
    };
    document.addEventListener('pointerdown', onIntent, { passive: true, capture: true });
    document.addEventListener('touchstart', onIntent, { passive: true, capture: true });
    document.addEventListener('focusin', onIntent, { capture: true });
    return () => {
      document.removeEventListener('pointerdown', onIntent, { capture: true });
      document.removeEventListener('touchstart', onIntent, { capture: true });
      document.removeEventListener('focusin', onIntent, { capture: true });
    };
  }, []);

  return (
    <ErrorBoundary>
      <SilentBoundary label="mobile-optimization"><MobileOptimization /></SilentBoundary>
      <SilentBoundary label="focus-reader"><FocusReader /></SilentBoundary>
      <RouteChangeTracker onRouteChange={setRouteAnnouncement} />
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {routeAnnouncement}
      </div>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<SafeRoute fallbackText="Loading Home..."><HomePage /></SafeRoute>} />
          <Route path="articles" element={<SafeRoute fallbackText="Loading Articles..."><AllArticlesPage /></SafeRoute>} />
          <Route path="articles/:slug" element={<SafeRoute fallbackText="Loading Article..."><ArticlePage /></SafeRoute>} />
          <Route path="category/:categoryName" element={<SafeRoute fallbackText="Loading Category..."><CategoryPage /></SafeRoute>} />
          <Route path="tag" element={<SafeRoute fallbackText="Loading Tags..."><TagsArchivePage /></SafeRoute>} />
          <Route path="tag/:tagSlug" element={<SafeRoute fallbackText="Loading Tag..."><TagPage /></SafeRoute>} />
          {/* PSEO Routes */}
          <Route path="concepts" element={<SafeRoute fallbackText="Loading Concepts..."><ConceptsHubPage /></SafeRoute>} />
          <Route path="concepts/:slug" element={<SafeRoute fallbackText="Loading Concept..."><ConceptDetailPage /></SafeRoute>} />
          <Route path="glossary" element={<SafeRoute fallbackText="Loading Glossary..."><GlossaryHubPage /></SafeRoute>} />
          <Route path="glossary/:term" element={<SafeRoute fallbackText="Loading Term..."><GlossaryPage /></SafeRoute>} />
          <Route path="technical-dictionary" element={<SafeRoute fallbackText="Loading Technical Dictionary..."><TechnicalDictionaryHubPage /></SafeRoute>} />
          <Route path="technical-dictionary/:slug" element={<SafeRoute fallbackText="Loading Term..."><TechnicalDictionaryTermPage /></SafeRoute>} />
          <Route path="compare" element={<SafeRoute fallbackText="Loading Comparisons..."><ComparisonHubPage /></SafeRoute>} />
          <Route path="compare/:slug" element={<SafeRoute fallbackText="Loading Comparison..."><ComparisonPage /></SafeRoute>} />
          <Route path="cheatsheets" element={<SafeRoute fallbackText="Loading Cheat Sheets..."><CheatSheetHubPage /></SafeRoute>} />
          <Route path="cheatsheets/:slug" element={<SafeRoute fallbackText="Loading Cheat Sheet..."><CheatSheetPage /></SafeRoute>} />
          <Route path="tools" element={<SafeRoute fallbackText="Loading Tools..."><ToolsHubPage /></SafeRoute>} />
          <Route path="tools/snowflake-cost-calculator" element={<SafeRoute fallbackText="Loading Calculator..."><CostCalculatorPage /></SafeRoute>} />
          <Route path="tools/snowflake-credit-cost" element={<SafeRoute fallbackText="Loading Credit Converter..."><CreditCostPage /></SafeRoute>} />
          <Route path="tools/snowflake-query-cost-estimator" element={<SafeRoute fallbackText="Loading Query Cost Estimator..."><QueryCostEstimatorPage /></SafeRoute>} />
          <Route path="tools/snowflake-warehouse-sizing" element={<SafeRoute fallbackText="Loading Warehouse Sizing..."><WarehouseSizingPage /></SafeRoute>} />
          <Route path="tools/databricks-cost-calculator" element={<SafeRoute fallbackText="Loading Databricks Cost Calculator..."><DatabricksCostPage /></SafeRoute>} />
          <Route path="tools/dbt-cloud-cost-calculator" element={<SafeRoute fallbackText="Loading dbt Cloud Cost Calculator..."><DbtCloudCostPage /></SafeRoute>} />
          <Route path="tools/sql-formatter" element={<SafeRoute fallbackText="Loading SQL Formatter..."><SqlFormatterPage /></SafeRoute>} />
          <Route path="tools/cron-expression-builder" element={<SafeRoute fallbackText="Loading Cron Builder..."><CronBuilderPage /></SafeRoute>} />
          <Route path="tools/json-to-sql-ddl" element={<SafeRoute fallbackText="Loading JSON→SQL DDL..."><JsonToSqlPage /></SafeRoute>} />
          <Route path="tools/csv-to-sql" element={<SafeRoute fallbackText="Loading CSV→SQL..."><CsvToSqlPage /></SafeRoute>} />
          <Route path="tools/dbt-schema-generator" element={<SafeRoute fallbackText="Loading dbt Schema Generator..."><DbtSchemaGeneratorPage /></SafeRoute>} />
          <Route path="tools/unix-timestamp-converter" element={<SafeRoute fallbackText="Loading Unix Timestamp Converter..."><UnixTimestampPage /></SafeRoute>} />
          <Route path="tools/bigquery-cost-calculator" element={<SafeRoute fallbackText="Loading BigQuery Cost Calculator..."><BigQueryCostPage /></SafeRoute>} />
          <Route path="tools/sql-playground" element={<SafeRoute fallbackText="Loading SQL Playground..."><SqlPlaygroundPage /></SafeRoute>} />
          <Route path="playground" element={<Navigate to="/tools/sql-playground" replace />} />
          <Route path="tools/json-parquet-avro-converter" element={<SafeRoute fallbackText="Loading Format Converter..."><FormatConverterPage /></SafeRoute>} />
          <Route path="tools/cloud-data-warehouse-cost-comparison" element={<SafeRoute fallbackText="Loading Warehouse Comparison..."><WarehouseComparisonCalculatorPage /></SafeRoute>} />
          <Route path="tools/warehouse-cost-estimator" element={<SafeRoute fallbackText="Loading Cost Estimator..."><WarehouseCostEstimatorPage /></SafeRoute>} />
          <Route path="tools/kafka-partition-calculator" element={<SafeRoute fallbackText="Loading Kafka Partition Calculator..."><KafkaPartitionCalculatorPage /></SafeRoute>} />
          <Route path="tools/spark-executor-sizing-calculator" element={<SafeRoute fallbackText="Loading Spark Executor Calculator..."><SparkExecutorSizingPage /></SafeRoute>} />
          <Route path="tools/regex-tester" element={<SafeRoute fallbackText="Loading Regex Tester..."><RegexTesterPage /></SafeRoute>} />
          <Route path="tools/parquet-storage-estimator" element={<SafeRoute fallbackText="Loading Parquet Estimator..."><ParquetStorageEstimatorPage /></SafeRoute>} />
          <Route path="tools/s3-storage-cost-calculator" element={<SafeRoute fallbackText="Loading S3 Cost Calculator..."><S3StorageCostPage /></SafeRoute>} />
          <Route path="tools/cron-schedule-converter" element={<SafeRoute fallbackText="Loading Cron Converter..."><CronScheduleConverterPage /></SafeRoute>} />
          <Route path="tools/sql-dialect-translator" element={<SafeRoute fallbackText="Loading SQL Dialect Translator..."><SqlDialectTranslatorPage /></SafeRoute>} />
          <Route path="tools/jwt-base64-decoder" element={<SafeRoute fallbackText="Loading JWT Decoder..."><JwtBase64DecoderPage /></SafeRoute>} />
          <Route path="tools/sql-in-list-builder" element={<SafeRoute fallbackText="Loading IN-List Builder..."><SqlInListBuilderPage /></SafeRoute>} />
          <Route path="tools/window-function-builder" element={<SafeRoute fallbackText="Loading Window Function Builder..."><WindowFunctionBuilderPage /></SafeRoute>} />
          <Route path="tools/sql-merge-generator" element={<SafeRoute fallbackText="Loading MERGE Generator..."><SqlMergeGeneratorPage /></SafeRoute>} />
          <Route path="tools/snowflake-copy-into-generator" element={<SafeRoute fallbackText="Loading COPY INTO Generator..."><SnowflakeCopyIntoGeneratorPage /></SafeRoute>} />
          <Route path="tools/snowflake-task-generator" element={<SafeRoute fallbackText="Loading TASK Generator..."><SnowflakeTaskGeneratorPage /></SafeRoute>} />
          <Route path="tools/query-pruning-estimator" element={<SafeRoute fallbackText="Loading Pruning Estimator..."><QueryPruningEstimatorPage /></SafeRoute>} />
          <Route path="tools/dbt-incremental-model-generator" element={<SafeRoute fallbackText="Loading dbt Incremental Generator..."><DbtIncrementalGeneratorPage /></SafeRoute>} />
          <Route path="tools/dbt-snapshot-scd2-generator" element={<SafeRoute fallbackText="Loading dbt Snapshot Generator..."><DbtSnapshotGeneratorPage /></SafeRoute>} />
          <Route path="tools/dbt-tests-generator" element={<SafeRoute fallbackText="Loading dbt Tests Generator..."><DbtTestsGeneratorPage /></SafeRoute>} />
          <Route path="tools/airflow-dag-generator" element={<SafeRoute fallbackText="Loading Airflow DAG Generator..."><AirflowDagGeneratorPage /></SafeRoute>} />
          <Route path="tools/airflow-data-interval-calculator" element={<SafeRoute fallbackText="Loading Airflow Data-Interval Calculator..."><AirflowDataIntervalCalculatorPage /></SafeRoute>} />
          <Route path="tools/pipeline-cost-per-run-calculator" element={<SafeRoute fallbackText="Loading Pipeline Cost Calculator..."><PipelineCostPerRunPage /></SafeRoute>} />
          <Route path="tools/redshift-cost-calculator" element={<SafeRoute fallbackText="Loading Redshift Cost Calculator..."><RedshiftCostPage /></SafeRoute>} />
          <Route path="tools/sodacl-checks-generator" element={<SafeRoute fallbackText="Loading SodaCL Generator..."><SodaclChecksGeneratorPage /></SafeRoute>} />
          <Route path="tools/data-quality-rule-sql-generator" element={<SafeRoute fallbackText="Loading Data Quality SQL Generator..."><DataQualityRuleSqlPage /></SafeRoute>} />
          <Route path="tools/schema-drift-diff" element={<SafeRoute fallbackText="Loading Schema Drift Diff..."><SchemaDriftDiffPage /></SafeRoute>} />
          <Route path="tools/erd-generator" element={<SafeRoute fallbackText="Loading ERD Generator..."><ErdGeneratorPage /></SafeRoute>} />
          <Route path="tools/ddl-dialect-converter" element={<SafeRoute fallbackText="Loading DDL Converter..."><DdlDialectConverterPage /></SafeRoute>} />
          <Route path="tools/json-flattener" element={<SafeRoute fallbackText="Loading JSON Flattener..."><JsonFlattenerPage /></SafeRoute>} />
          <Route path="tools/parquet-file-inspector" element={<SafeRoute fallbackText="Loading Parquet Inspector..."><ParquetInspectorPage /></SafeRoute>} />
          <Route path="tools/kafka-consumer-lag-calculator" element={<SafeRoute fallbackText="Loading Kafka Lag Calculator..."><KafkaConsumerLagCalculatorPage /></SafeRoute>} />
          <Route path="tools/sql-lineage-extractor" element={<SafeRoute fallbackText="Loading SQL Lineage Extractor..."><SqlLineageExtractorPage /></SafeRoute>} />
          <Route path="tools/pii-scanner" element={<SafeRoute fallbackText="Loading PII Scanner..."><PiiScannerPage /></SafeRoute>} />
          <Route path="tools/api-ingestion-code-generator" element={<SafeRoute fallbackText="Loading API Ingestion Generator..."><ApiIngestionCodeGeneratorPage /></SafeRoute>} />
          <Route path="tools/synthetic-test-data-generator" element={<SafeRoute fallbackText="Loading Synthetic Data Generator..."><SyntheticTestDataGeneratorPage /></SafeRoute>} />
          <Route path="tools/airflow-backfill-planner" element={<SafeRoute fallbackText="Loading Airflow Backfill Planner..."><AirflowBackfillPlannerPage /></SafeRoute>} />
          <Route path="tools/api-response-profiler" element={<SafeRoute fallbackText="Loading API Response Profiler..."><ApiResponseProfilerPage /></SafeRoute>} />
          <Route path="tools/avro-schema-compatibility-checker" element={<SafeRoute fallbackText="Loading Avro Compatibility Checker..."><AvroSchemaCompatibilityCheckerPage /></SafeRoute>} />
          <Route path="tools/csv-delimiter-encoding-detector" element={<SafeRoute fallbackText="Loading CSV Detector..."><CsvDelimiterEncodingDetectorPage /></SafeRoute>} />
          <Route path="tools/csv-json-data-profiler" element={<SafeRoute fallbackText="Loading Data Profiler..."><CsvJsonDataProfilerPage /></SafeRoute>} />
          <Route path="tools/data-dictionary-generator" element={<SafeRoute fallbackText="Loading Data Dictionary Generator..."><DataDictionaryGeneratorPage /></SafeRoute>} />
          <Route path="tools/data-masking-sql-generator" element={<SafeRoute fallbackText="Loading Data Masking Generator..."><DataMaskingSqlGeneratorPage /></SafeRoute>} />
          <Route path="tools/date-format-code-converter" element={<SafeRoute fallbackText="Loading Date Format Converter..."><DateFormatCodeConverterPage /></SafeRoute>} />
          <Route path="tools/date-spine-generator" element={<SafeRoute fallbackText="Loading Date Spine Generator..."><DateSpineGeneratorPage /></SafeRoute>} />
          <Route path="tools/dbt-selection-syntax-builder" element={<SafeRoute fallbackText="Loading dbt Selection Builder..."><DbtSelectionSyntaxBuilderPage /></SafeRoute>} />
          <Route path="tools/dbt-source-freshness-config-generator" element={<SafeRoute fallbackText="Loading dbt Freshness Generator..."><DbtSourceFreshnessGeneratorPage /></SafeRoute>} />
          <Route path="tools/dedupe-key-analyser" element={<SafeRoute fallbackText="Loading Dedupe Key Analyser..."><DedupeKeyAnalyserPage /></SafeRoute>} />
          <Route path="tools/dynamic-table-generator" element={<SafeRoute fallbackText="Loading Dynamic Table Generator..."><DynamicTableGeneratorPage /></SafeRoute>} />
          <Route path="tools/freshness-sla-threshold-calculator" element={<SafeRoute fallbackText="Loading Freshness SLA Calculator..."><FreshnessSlaThresholdPage /></SafeRoute>} />
          <Route path="tools/join-visualiser" element={<SafeRoute fallbackText="Loading JOIN Visualiser..."><JoinVisualiserPage /></SafeRoute>} />
          <Route path="tools/kafka-topic-config-generator" element={<SafeRoute fallbackText="Loading Kafka Topic Generator..."><KafkaTopicConfigGeneratorPage /></SafeRoute>} />
          <Route path="tools/partitioning-clustering-ddl-generator" element={<SafeRoute fallbackText="Loading Partitioning DDL Generator..."><PartitioningClusteringDdlPage /></SafeRoute>} />
          <Route path="tools/pipeline-sla-freshness-deadline-calculator" element={<SafeRoute fallbackText="Loading Pipeline SLA Calculator..."><PipelineSlaDeadlineCalculatorPage /></SafeRoute>} />
          <Route path="tools/pyspark-snippet-generator" element={<SafeRoute fallbackText="Loading PySpark Snippet Generator..."><PySparkSnippetGeneratorPage /></SafeRoute>} />
          <Route path="tools/scd-type-2-merge-generator" element={<SafeRoute fallbackText="Loading SCD Type 2 Generator..."><ScdType2MergePage /></SafeRoute>} />
          <Route path="tools/snowflake-cortex-ai-cost-calculator" element={<SafeRoute fallbackText="Loading Cortex AI Cost Calculator..."><SnowflakeCortexAiCostCalculatorPage /></SafeRoute>} />
          <Route path="tools/snowflake-rbac-grant-generator" element={<SafeRoute fallbackText="Loading RBAC Grant Generator..."><SnowflakeRbacGrantGeneratorPage /></SafeRoute>} />
          <Route path="tools/snowpipe-cost-calculator" element={<SafeRoute fallbackText="Loading Snowpipe Calculator..."><SnowpipeCostCalculatorPage /></SafeRoute>} />
          <Route path="tools/sql-anti-pattern-linter" element={<SafeRoute fallbackText="Loading SQL Linter..."><SqlAntiPatternLinterPage /></SafeRoute>} />
          <Route path="tools/sql-to-pandas-polars-pyspark-converter" element={<SafeRoute fallbackText="Loading SQL to DataFrame Converter..."><SqlToPandasPolarsPysparkPage /></SafeRoute>} />
          <Route path="tools/sql-pivot-generator" element={<SafeRoute fallbackText="Loading SQL Pivot / Unpivot Generator..."><SqlPivotGeneratorPage /></SafeRoute>} />
          <Route path="tools/sql-query-explainer" element={<SafeRoute fallbackText="Loading SQL Query Explainer..."><SqlQueryExplainerPage /></SafeRoute>} />
          <Route path="tools/sql-case-when-generator" element={<SafeRoute fallbackText="Loading CASE WHEN Generator..."><SqlCaseWhenGeneratorPage /></SafeRoute>} />
          <Route path="tools/recursive-cte-generator" element={<SafeRoute fallbackText="Loading Recursive CTE Generator..."><RecursiveCteGeneratorPage /></SafeRoute>} />
          <Route path="tools/snowflake-clustering-key-advisor" element={<SafeRoute fallbackText="Loading Snowflake Clustering Key Advisor..."><SnowflakeClusteringKeyAdvisorPage /></SafeRoute>} />
          <Route path="tools/snowflake-time-travel-cost-calculator" element={<SafeRoute fallbackText="Loading Time Travel & Fail-safe Cost Calculator..."><SnowflakeTimeTravelCostCalculatorPage /></SafeRoute>} />
          <Route path="tools/snowflake-auto-suspend-calculator" element={<SafeRoute fallbackText="Loading Warehouse Auto-Suspend Savings Calculator..."><SnowflakeAutoSuspendCalculatorPage /></SafeRoute>} />
          <Route path="tools/star-schema-generator" element={<SafeRoute fallbackText="Loading Star Schema Generator..."><StarSchemaGeneratorPage /></SafeRoute>} />
          <Route path="tools/surrogate-hash-key-generator" element={<SafeRoute fallbackText="Loading Surrogate / Hash Key Generator..."><SurrogateHashKeyGeneratorPage /></SafeRoute>} />
          <Route path="tools/dbt-project-linter" element={<SafeRoute fallbackText="Loading dbt Project Linter (schema.yml)..."><DbtProjectLinterPage /></SafeRoute>} />
          <Route path="tools/dbt-manifest-lineage-viewer" element={<SafeRoute fallbackText="Loading dbt Manifest Lineage Viewer..."><DbtManifestLineageViewerPage /></SafeRoute>} />
          <Route path="tools/dbt-exposures-semantic-yaml-generator" element={<SafeRoute fallbackText="Loading dbt Exposures & Semantic Model YAML Generator..."><DbtExposuresSemanticYamlGeneratorPage /></SafeRoute>} />
          <Route path="tools/dbt-jinja-macro-playground" element={<SafeRoute fallbackText="Loading dbt Jinja Macro Playground..."><DbtJinjaMacroPlaygroundPage /></SafeRoute>} />
          <Route path="tools/airflow-retry-timeout-calculator" element={<SafeRoute fallbackText="Loading Airflow Retry & Timeout Calculator..."><AirflowRetryTimeoutCalculatorPage /></SafeRoute>} />
          <Route path="tools/airflow-connection-uri-builder" element={<SafeRoute fallbackText="Loading Airflow Connection URI Builder..."><AirflowConnectionUriBuilderPage /></SafeRoute>} />
          <Route path="tools/dag-dependency-visualiser" element={<SafeRoute fallbackText="Loading DAG Dependency Visualiser..."><DagDependencyVisualiserPage /></SafeRoute>} />
          <Route path="tools/kubernetes-pod-operator-calculator" element={<SafeRoute fallbackText="Loading KubernetesPodOperator Resource Calculator..."><KubernetesPodOperatorCalculatorPage /></SafeRoute>} />
          <Route path="tools/naming-convention-linter" element={<SafeRoute fallbackText="Loading Naming Convention Linter & Converter..."><NamingConventionLinterPage /></SafeRoute>} />
          <Route path="tools/cloud-egress-cost-calculator" element={<SafeRoute fallbackText="Loading Cloud Egress & Cross-Region Transfer Calculator..."><CloudEgressCostCalculatorPage /></SafeRoute>} />
          <Route path="tools/azure-fabric-capacity-calculator" element={<SafeRoute fallbackText="Loading Azure Fabric / Synapse Capacity Calculator..."><AzureFabricCapacityCalculatorPage /></SafeRoute>} />
          <Route path="tools/ingestion-tool-cost-estimator" element={<SafeRoute fallbackText="Loading Ingestion Tool Cost Estimator — Managed vs DIY..."><IngestionToolCostEstimatorPage /></SafeRoute>} />
          <Route path="tools/storage-lifecycle-savings-calculator" element={<SafeRoute fallbackText="Loading Storage Lifecycle & Tiering Savings Calculator..."><StorageLifecycleSavingsCalculatorPage /></SafeRoute>} />
          <Route path="tools/bi-dashboard-query-cost-calculator" element={<SafeRoute fallbackText="Loading BI Dashboard Query-Cost Calculator..."><BiDashboardQueryCostCalculatorPage /></SafeRoute>} />
          <Route path="tools/great-expectations-suite-generator" element={<SafeRoute fallbackText="Loading Great Expectations Suite Generator..."><GreatExpectationsSuiteGeneratorPage /></SafeRoute>} />
          <Route path="tools/referential-integrity-checker" element={<SafeRoute fallbackText="Loading Referential Integrity Checker — Orphan Keys Both Ways..."><ReferentialIntegrityCheckerPage /></SafeRoute>} />
          <Route path="tools/data-contract-generator" element={<SafeRoute fallbackText="Loading Data Contract Generator — YAML + Enforcement Stubs..."><DataContractGeneratorPage /></SafeRoute>} />
          <Route path="tools/anomaly-threshold-calculator" element={<SafeRoute fallbackText="Loading Anomaly Threshold Calculator — Z-Score, IQR & MAD Bands..."><AnomalyThresholdCalculatorPage /></SafeRoute>} />
          <Route path="tools/json-schema-inference-validator" element={<SafeRoute fallbackText="Loading JSON Schema Inference & Validator..."><JsonSchemaInferenceValidatorPage /></SafeRoute>} />
          <Route path="tools/yaml-validator-converter" element={<SafeRoute fallbackText="Loading YAML Validator & Config Converter..."><YamlValidatorConverterPage /></SafeRoute>} />
          <Route path="tools/iceberg-delta-metadata-inspector" element={<SafeRoute fallbackText="Loading Iceberg / Delta Metadata Inspector..."><IcebergDeltaMetadataInspectorPage /></SafeRoute>} />
          <Route path="tools/ndjson-converter" element={<SafeRoute fallbackText="Loading NDJSON ↔ JSON / CSV Converter..."><NdjsonConverterPage /></SafeRoute>} />
          <Route path="tools/spark-skew-shuffle-estimator" element={<SafeRoute fallbackText="Loading Spark Skew & Shuffle Estimator..."><SparkSkewShuffleEstimatorPage /></SafeRoute>} />
          <Route path="tools/debezium-cdc-config-generator" element={<SafeRoute fallbackText="Loading Debezium CDC Config Generator..."><DebeziumCdcConfigGeneratorPage /></SafeRoute>} />
          <Route path="tools/kafka-connect-config-generator" element={<SafeRoute fallbackText="Loading Kafka Connect Config Generator..."><KafkaConnectConfigGeneratorPage /></SafeRoute>} />
          <Route path="tools/streaming-window-watermark-calculator" element={<SafeRoute fallbackText="Loading Streaming Window & Watermark Calculator..."><StreamingWindowWatermarkCalculatorPage /></SafeRoute>} />
          <Route path="tools/retention-purge-sql-generator" element={<SafeRoute fallbackText="Loading Retention & Purge SQL Generator..."><RetentionPurgeSqlGeneratorPage /></SafeRoute>} />
          <Route path="tools/openlineage-event-generator" element={<SafeRoute fallbackText="Loading OpenLineage Event Generator & Validator..."><OpenLineageEventGeneratorPage /></SafeRoute>} />
          <Route path="tools/access-matrix-auditor" element={<SafeRoute fallbackText="Loading Access Matrix / Least-Privilege Auditor..."><AccessMatrixAuditorPage /></SafeRoute>} />
          <Route path="tools/curl-to-python-converter" element={<SafeRoute fallbackText="Loading curl to Python requests Converter..."><CurlToPythonConverterPage /></SafeRoute>} />
          <Route path="tools/pandas-to-sql-ddl-generator" element={<SafeRoute fallbackText="Loading pandas DataFrame to SQL DDL Generator..."><PandasToSqlDdlGeneratorPage /></SafeRoute>} />
          <Route path="tools/snowpark-dbt-python-model-generator" element={<SafeRoute fallbackText="Loading Snowpark / dbt Python Model Generator..."><SnowparkDbtPythonModelGeneratorPage /></SafeRoute>} />
          <Route path="tools/grok-log-pattern-builder" element={<SafeRoute fallbackText="Loading Grok / Log Pattern Builder..."><GrokLogPatternBuilderPage /></SafeRoute>} />
          <Route path="tools/cidr-network-policy-generator" element={<SafeRoute fallbackText="Loading CIDR / Network Policy Allowlist Generator..."><CidrNetworkPolicyGeneratorPage /></SafeRoute>} />
          <Route path="tools/file-checksum-verifier" element={<SafeRoute fallbackText="Loading File Checksum Verifier..."><FileChecksumVerifierPage /></SafeRoute>} />
          <Route path="tools/uuid-ulid-generator" element={<SafeRoute fallbackText="Loading UUID / ULID Generator..."><UuidUlidGeneratorPage /></SafeRoute>} />
          <Route path="cheatsheets/category/:categoryId" element={<SafeRoute fallbackText="Loading Category..."><CheatSheetCategoryPage /></SafeRoute>} />
          <Route path="interview-prep" element={<SafeRoute fallbackText="Loading Interview Prep Hub..."><InterviewPrepHubPage /></SafeRoute>} />
          <Route path="interview-prep/questions" element={<SafeRoute fallbackText="Loading Question Bank..."><InterviewQuestionBankPage /></SafeRoute>} />
          <Route path="interview-prep/drill" element={<SafeRoute fallbackText="Loading Drill..."><InterviewDrillPage /></SafeRoute>} />
          <Route path="interview-prep/:trackSlug" element={<SafeRoute fallbackText="Loading Interview Track..."><InterviewTrackPage /></SafeRoute>} />
          <Route path="practice" element={<SafeRoute fallbackText="Loading Practice Tests..."><PracticeHubPage /></SafeRoute>} />
          <Route path="practice/:slug" element={<SafeRoute fallbackText="Loading Quiz..."><PracticeQuizPage /></SafeRoute>} />
          <Route path="roadmaps" element={<SafeRoute fallbackText="Loading Roadmaps..."><RoadmapsHubPage /></SafeRoute>} />
          <Route path="roadmaps/:slug" element={<SafeRoute fallbackText="Loading Roadmap..."><RoadmapPage /></SafeRoute>} />
          <Route path="practice/:slug/mock-exam" element={<SafeRoute fallbackText="Loading Mock Exam..."><PracticeMockExamPage /></SafeRoute>} />
          <Route path="practice/:slug/topics/:topicSlug" element={<SafeRoute fallbackText="Loading Topic..."><PracticeTopicPage /></SafeRoute>} />
          <Route path="practice/:slug/q/:questionSlug" element={<SafeRoute fallbackText="Loading Question..."><PracticeQuestionPage /></SafeRoute>} />
          <Route path="about" element={<SafeRoute fallbackText="Loading About..."><AboutPage /></SafeRoute>} />
          <Route path="certification" element={<SafeRoute fallbackText="Loading Certification..."><Certification /></SafeRoute>} />
          <Route path="contact" element={<SafeRoute fallbackText="Loading Contact..."><ContactPage /></SafeRoute>} />
          <Route path="privacy-policy" element={<SafeRoute fallbackText="Loading Privacy Policy..."><PrivacyPolicyPage /></SafeRoute>} />
          <Route path="cookie-policy" element={<Navigate to="/privacy-policy#cookies" replace />} />
          <Route path="terms-of-service" element={<SafeRoute fallbackText="Loading Terms..."><TermsOfServicePage /></SafeRoute>} />
          <Route path="disclaimer" element={<SafeRoute fallbackText="Loading Disclaimer..."><DisclaimerPage /></SafeRoute>} />
          <Route path="refund-policy" element={<SafeRoute fallbackText="Loading Refund Policy..."><RefundPolicyPage /></SafeRoute>} />
          <Route path="editorial-standards" element={<SafeRoute fallbackText="Loading Editorial Standards..."><EditorialStandardsPage /></SafeRoute>} />
          <Route path="how-to-cite" element={<SafeRoute fallbackText="Loading How to Cite..."><HowToCitePage /></SafeRoute>} />
          <Route path="reading-list" element={<SafeRoute fallbackText="Loading Reading List..."><ReadingListPage /></SafeRoute>} />
          <Route path="contribute" element={<SafeRoute fallbackText="Loading..."><ContributePage /></SafeRoute>} />
          <Route path="contributors" element={<SafeRoute fallbackText="Loading Contributors..."><ContributorsPage /></SafeRoute>} />
          <Route path="contributors/:slug" element={<SafeRoute fallbackText="Loading Profile..."><ContributorProfilePage /></SafeRoute>} />
          <Route path="news" element={<SafeRoute fallbackText="Loading News..."><NewsPage /></SafeRoute>} />
          <Route path="how-to" element={<SafeRoute fallbackText="Loading How-To Guides..."><PseoGuideHubPage kind="how-to" /></SafeRoute>} />
          <Route path="how-to/:slug" element={<SafeRoute fallbackText="Loading Guide..."><PseoGuidePage kind="how-to" /></SafeRoute>} />
          <Route path="errors" element={<SafeRoute fallbackText="Loading Error Fixes..."><PseoGuideHubPage kind="errors" /></SafeRoute>} />
          <Route path="errors/:slug" element={<SafeRoute fallbackText="Loading Error Fix..."><PseoGuidePage kind="errors" /></SafeRoute>} />
          <Route path="reference" element={<SafeRoute fallbackText="Loading Reference..."><PseoGuideHubPage kind="reference" /></SafeRoute>} />
          <Route path="reference/:slug" element={<SafeRoute fallbackText="Loading Reference Page..."><PseoGuidePage kind="reference" /></SafeRoute>} />
          <Route path="weekly" element={<SafeRoute fallbackText="Loading Data Stack Weekly..."><WeeklyPage /></SafeRoute>} />
          <Route path="newsletter" element={<SafeRoute fallbackText="Loading Newsletter..."><NewsletterPage /></SafeRoute>} />
          <Route path="advertise" element={<SafeRoute fallbackText="Loading Advertise..."><AdvertisePage /></SafeRoute>} />
          <Route path="support" element={<SafeRoute fallbackText="Loading Support..."><SupportPage /></SafeRoute>} />
          <Route path="advertise/checkout" element={<SafeRoute fallbackText="Loading checkout..."><AdvertiseCheckoutPage /></SafeRoute>} />
          {/* Paid press releases: labeled Sponsored section, SSG-prerendered details, rendered with the article view. */}
          <Route path="announcements" element={<SafeRoute fallbackText="Loading Announcements..."><AnnouncementsPage /></SafeRoute>} />
          <Route path="announcements/:slug" element={<SafeRoute fallbackText="Loading Announcement..."><ArticlePage /></SafeRoute>} />
          <Route path="sponsors/dashboard" element={<SafeRoute fallbackText="Loading Sponsor Dashboard..."><SponsorDashboardPage /></SafeRoute>} />
          {debugMode && (
            <Route path="debug" element={<SafeRoute fallbackText="Loading Debug..."><ApiDebugger /></SafeRoute>} />
          )}
          <Route path="*" element={<SafeRoute fallbackText="Loading..."><NotFoundPage /></SafeRoute>} />
        </Route>

        {/* Admin Routes - SEO Toolkit (outside Layout) */}
        <Route path="/admin" element={
          <Suspense fallback={<LoadingFallback text="Loading Dashboard..." />}>
            <AdminLayout />
          </Suspense>
        }>
          <Route index element={<SafeRoute><SEODashboard /></SafeRoute>} />
          <Route path="sponsors" element={<SafeRoute><SponsorManagerPage /></SafeRoute>} />
          <Route path="scanner" element={<SafeRoute><ScannerPage /></SafeRoute>} />
          <Route path="bulk" element={<SafeRoute><BulkScanPage /></SafeRoute>} />
          <Route path="compare" element={<SafeRoute><ComparePage /></SafeRoute>} />
          <Route path="schema" element={<SafeRoute><SchemaPage /></SafeRoute>} />
          <Route path="serp" element={<SafeRoute><SerpPreviewPage /></SafeRoute>} />
          <Route path="ai-suite" element={<SafeRoute><AISuitePage /></SafeRoute>} />
          <Route path="checklist" element={<SafeRoute><ChecklistPage /></SafeRoute>} />
          <Route path="content-optimizer" element={<SafeRoute><ContentOptimizerPage /></SafeRoute>} />
          <Route path="ctr-lab" element={<SafeRoute><CtrLabPage /></SafeRoute>} />
          <Route path="readability" element={<SafeRoute><ReadabilityPage /></SafeRoute>} />
          <Route path="internal-links" element={<SafeRoute><InternalLinksPage /></SafeRoute>} />
          <Route path="freshness" element={<SafeRoute><FreshnessPage /></SafeRoute>} />
          <Route path="rank-dashboard" element={<SafeRoute><RankDashboardPage /></SafeRoute>} />
          <Route path="revenue" element={<SafeRoute><RevenueProjectionPage /></SafeRoute>} />
          <Route path="topic-clusters" element={<SafeRoute><TopicClustersPage /></SafeRoute>} />
          <Route path="content-calendar" element={<SafeRoute><ContentCalendarPage /></SafeRoute>} />
          <Route path="competitor-gap" element={<SafeRoute><CompetitorGapPage /></SafeRoute>} />
          <Route path="smart-linking" element={<SafeRoute><SmartLinkingPage /></SafeRoute>} />
          <Route path="ctr-fixer" element={<SafeRoute><CTRFixerPage /></SafeRoute>} />
          <Route path="striking-distance" element={<SafeRoute><StrikingDistancePage /></SafeRoute>} />
          <Route path="money-queue" element={<SafeRoute><MoneyQueuePage /></SafeRoute>} />
          <Route path="content-radar" element={<SafeRoute><ContentRadarPage /></SafeRoute>} />
          <Route path="content-patches" element={<SafeRoute><ContentPatchesPage /></SafeRoute>} />
          <Route path="rewrite" element={<SafeRoute><RewritePublishPage /></SafeRoute>} />
          <Route path="link-manager" element={<SafeRoute><LinkManagerPage /></SafeRoute>} />
          <Route path="content-decay" element={<SafeRoute><ContentDecayPage /></SafeRoute>} />
          <Route path="snippet-optimizer" element={<SafeRoute><SnippetOptimizerPage /></SafeRoute>} />
          <Route path="keyword-injector" element={<SafeRoute><KeywordInjectorPage /></SafeRoute>} />
          <Route path="cannibalization" element={<SafeRoute><CannibalizationPage /></SafeRoute>} />
          <Route path="paa-optimizer" element={<SafeRoute><PAAOptimizerPage /></SafeRoute>} />
          <Route path="article-optimizer" element={<SafeRoute><ArticleOptimizerPage /></SafeRoute>} />
                    <Route path="keyword-target" element={<SafeRoute><KeywordTargetPage /></SafeRoute>} />
                    <Route path="article-fixer" element={<SafeRoute><ArticleFixerPage /></SafeRoute>} />
                    <Route path="trend-intelligence" element={<SafeRoute><TrendIntelligencePage /></SafeRoute>} />
                    <Route path="article-writer" element={<SafeRoute><ArticleWriterPage /></SafeRoute>} />
          <Route path="serp-intelligence" element={<SafeRoute><SerpIntelligencePage /></SafeRoute>} />
          <Route path="history" element={<SafeRoute><ActivityHistoryPage /></SafeRoute>} />
          <Route path="weekly-digest" element={<SafeRoute><WeeklyDigestPage /></SafeRoute>} />
          <Route path="newsletter-gate" element={<SafeRoute><NewsletterGatePage /></SafeRoute>} />
          <Route path="contributors" element={<SafeRoute><ContributorManagerPage /></SafeRoute>} />
          <Route path="proposals" element={<SafeRoute><GuestProposalsPage /></SafeRoute>} />
        </Route>
      </Routes>
      <CookieConsent />
    </ErrorBoundary>
  );
}

export default App;
