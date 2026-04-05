export type Answers = {
  q1: string;
  q2: string;
  q3: string;
  q4: string;
  q5: string;
  q6: string;
  q7: string;
};

export type DoorFaxIdentityInput = {
  contactName?: string;
  contactEmail?: string;
  propertyAddress?: string;
  cityState?: string;
  propertyLabel?: string;
  doorLabel?: string;
};

export type DoorFaxLink = {
  propertyId: string;
  doorId: string;
  doorNumber: string;
  propertyLabel: string;
  doorLabel: string;
};

export type DoorFaxPropertyRecord = {
  id: string;
  propertyKey: string;
  propertyLabel: string;
  propertyAddress?: string;
  cityState?: string;
  contactName?: string;
  contactEmail?: string;
  createdAt: string;
  updatedAt: string;
};

export type DoorFaxDoorRecord = {
  id: string;
  doorNumber: string;
  propertyId: string;
  canonicalKey: string;
  propertyLabel: string;
  doorLabel: string;
  installerCompanyId?: string;
  customerName?: string;
  monitoredAssetLabel?: string;
  createdAt: string;
  updatedAt: string;
  lastSeenAt: string;
};

export type DoorFaxEventRecord = {
  id: string;
  doorId: string;
  propertyId: string;
  sourceType:
    | "balance_check"
    | "tech_submission"
    | "springsight_device"
    | "springsight_analysis"
    | "model_event";
  sourceRecordId: string;
  title: string;
  summary: string;
  payload?: Record<string, unknown>;
  createdAt: string;
};

export type DoorFaxTimeline = {
  link: DoorFaxLink;
  property: DoorFaxPropertyRecord;
  door: DoorFaxDoorRecord;
  events: DoorFaxEventRecord[];
  sourceCounts: {
    balanceChecks: number;
    techSubmissions: number;
    springSightDevices: number;
    springSightAnalyses: number;
    modelEvents: number;
  };
};

export type SpringSightDatasetStats = {
  totalClips: number;
  splits: Record<string, number>;
  scenarios: Record<string, number>;
  missing: {
    video: string[];
    frames: string[];
    audio: string[];
  };
  files: {
    clipInventory: boolean;
    splitManifest: boolean;
  };
};

export type ReportImageInput = {
  name: string;
  type?: string;
  size?: number;
  dataUrl?: string;
};

export type ReportRequest = {
  answers: Answers;
  doorFax?: DoorFaxIdentityInput;
  images: ReportImageInput[];
};

export type ReportResponse = {
  report: string;
  analysisSource?: "video_analysis" | "questionnaire_only";
  doorFax?: DoorFaxLink;
  error?: string;
};

export type DetectorBox = {
  label: string;
  score: number;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type DetectRequest = {
  imageDataUrl: string;
  confidence?: number;
  iou?: number;
  maxDetections?: number;
};

export type DetectResponse = {
  detections: DetectorBox[];
  model?: string;
  elapsedMs?: number;
  error?: string;
};

export type TechIssueType =
  | "broken_spring"
  | "off_track"
  | "cable_issue"
  | "opener_issue"
  | "panel_damage"
  | "routine_service"
  | "other";

export type TechPhotoInput = {
  name: string;
  type: string;
  size: number;
  dataUrl: string;
};

export type TechStoredPhoto = {
  id: string;
  name: string;
  type: string;
  size: number;
  fileName?: string;
  storageKey?: string;
  storageProvider?: "local" | "s3";
  dataUrl?: string;
};

export type TechSubmissionPayload = {
  techName: string;
  jobReference: string;
  location: string;
  doorLabel?: string;
  issueType: TechIssueType;
  safetyRisk: "safe" | "caution" | "unsafe";
  findings: string;
  recommendedWork: string;
  quoteAmount?: string;
  notes?: string;
  photos: TechPhotoInput[];
};

export type TechSubmissionStatus = "pending_review" | "training_submitted";

export type TechSubmissionRecord = Omit<TechSubmissionPayload, "photos"> & {
  id: string;
  photos: TechStoredPhoto[];
  status: TechSubmissionStatus;
  createdAt: string;
  submittedToTrainingAt?: string;
  doorFax?: DoorFaxLink;
};

export type SpringSightTrendDirection = "improving" | "stable" | "worsening";

export type SpringSightAlertSeverity =
  | "monitor"
  | "contact_customer"
  | "schedule_service"
  | "high_callback_risk"
  | "unsafe_urgent";

export type SpringSightRiskLevel = "low" | "moderate" | "high" | "critical";

export type SpringSightHomeownerStatus =
  | "looks_normal"
  | "slight_imbalance_detected"
  | "uneven_lift_detected"
  | "abnormal_sound_detected"
  | "service_recommended"
  | "unsafe_condition";

export type SpringSightSoundType =
  | "popping"
  | "screeching"
  | "grinding"
  | "banging"
  | "hard_landing";

export type SpringSightSourceType = "phase1_video" | "phase2_live" | "phase3_device";

export type SpringSightVideoMetrics = {
  maxVerticalDifferencePx: number;
  normalizedLiftAsymmetry: number;
  twistSeverity: number;
  jerkScore: number;
  smoothnessScore: number;
  varianceScore: number;
  topSlopeDeg?: number;
  baselineTopSlopeDeg?: number;
  maxSlopeDeviationDeg?: number;
  slopeVarianceDeg?: number;
  inferredLowerEdgeSkewPx?: number;
  leftTravelPx?: number;
  rightTravelPx?: number;
  travelDeltaPx?: number;
  anchorTrackingConfidence?: number;
  analysisMode?: string;
  baselineUsed?: boolean;
};

export type SpringSightAudioEvent = {
  timestampSec: number;
  soundType: SpringSightSoundType;
  severity: number;
};

export type SpringSightAudioMetrics = {
  overallSeverity: number;
  screechSeverity: number;
  grindingSeverity: number;
  poppingSeverity: number;
  hardLandingSeverity: number;
  repeatedEventCount: number;
  events: SpringSightAudioEvent[];
};

export type SpringSightFusionResult = {
  doorHealthScore: number;
  callbackRiskScore: number;
  doorHealthLevel: SpringSightRiskLevel;
  callbackRiskLevel: SpringSightRiskLevel;
  trendDirection: SpringSightTrendDirection;
  alertSeverity: SpringSightAlertSeverity;
  homeownerStatus: SpringSightHomeownerStatus;
  recommendedAction: string;
  companySummary: string;
  homeownerSummary: string;
  explanation: string[];
  safeNotice: string;
};

export type SpringSightDeviceRegistrationInput = {
  installerCompanyId: string;
  installerCompanyName: string;
  technicianName: string;
  customerName: string;
  propertyLabel: string;
  propertyAddress: string;
  cityState: string;
  homeownerEmail?: string;
  monitoredAssetLabel?: string;
  notes?: string;
};

export type SpringSightDeviceRecord = SpringSightDeviceRegistrationInput & {
  id: string;
  serialNumber: string;
  createdAt: string;
  doorFax?: DoorFaxLink;
  sourceType: SpringSightSourceType;
  doorHealthScore: number;
  callbackRiskScore: number;
  doorHealthLevel: SpringSightRiskLevel;
  callbackRiskLevel: SpringSightRiskLevel;
  homeownerStatus: SpringSightHomeownerStatus;
  trendDirection: SpringSightTrendDirection;
  latestAlertSeverity: SpringSightAlertSeverity;
  latestAlertTitle: string;
  latestAlertAt?: string;
  lastAnalysisAt?: string;
  recommendedAction: string;
  unreadAlertCount: number;
};

export type SpringSightAnalysisUploadInput = {
  deviceId: string;
  capturedAt: string;
  sourceType: SpringSightSourceType;
  video: SpringSightVideoMetrics;
  audio: SpringSightAudioMetrics;
};

export type SpringSightAnalysisRecord = SpringSightAnalysisUploadInput & {
  id: string;
  installerCompanyId: string;
  createdAt: string;
  fused: SpringSightFusionResult;
};

export type SpringSightAlertRecord = {
  id: string;
  deviceId: string;
  installerCompanyId: string;
  title: string;
  detail: string;
  severity: SpringSightAlertSeverity;
  recommendedAction: string;
  homeownerStatus: SpringSightHomeownerStatus;
  callbackRiskScore: number;
  doorHealthScore: number;
  trendDirection: SpringSightTrendDirection;
  read: boolean;
  createdAt: string;
};

export type SpringSightDashboardSummary = {
  totalDevices: number;
  unreadAlerts: number;
  warningDevices: number;
  urgentDevices: number;
  highCallbackRiskDevices: number;
  averageDoorHealthScore: number;
  averageCallbackRiskScore: number;
};

export type SpringSightDashboardData = {
  companyId: string;
  companyName: string;
  generatedAt: string;
  summary: SpringSightDashboardSummary;
  devices: SpringSightDeviceRecord[];
  alerts: SpringSightAlertRecord[];
};

export type SpringSightHomeownerView = {
  device: SpringSightDeviceRecord;
  recentAlerts: SpringSightAlertRecord[];
  latestAnalysis?: SpringSightAnalysisRecord;
};
