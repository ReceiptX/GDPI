import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { promises as fs } from "node:fs";
import path from "node:path";
import {
  Answers,
  SpringSightAudioMetrics,
  SpringSightFusionResult,
  SpringSightVideoMetrics,
} from "@/types";

const TEMP_ROOT = path.join(process.cwd(), ".tmp", "balance-check");
const KEEP_TEMP = process.env.BALANCE_CHECK_KEEP_TEMP === "true";

type AnalyzerResult = {
  video: {
    api_metrics: SpringSightVideoMetrics;
  };
  audio: {
    api_metrics: SpringSightAudioMetrics;
  };
  fused: SpringSightFusionResult;
  warnings?: string[];
};

export type BalanceCheckInsight = {
  imageCount: number;
  videoCount: number;
  mediaMode: "video_analysis" | "questionnaire_only";
  usedVideoFileName?: string;
  mediaReason?: string;
  analysis?: {
    video: SpringSightVideoMetrics;
    audio: SpringSightAudioMetrics;
    fused: SpringSightFusionResult;
    warnings: string[];
  };
};

function getFileExtension(filename: string) {
  const dot = filename.lastIndexOf(".");
  if (dot < 0 || dot === filename.length - 1) {
    return "";
  }
  return filename.slice(dot);
}

function isVideoFile(file: File) {
  return file.type.startsWith("video/") || /\.(mp4|mov|m4v|webm|avi|mkv)$/i.test(file.name);
}

function labelDoorSetup(value: string) {
  if (value === "single") {
    return "Single door";
  }
  if (value === "double") {
    return "Double door";
  }
  return "Not sure";
}

function labelYesNoUnknown(value: string) {
  if (value === "yes") {
    return "Yes";
  }
  if (value === "no") {
    return "No";
  }
  return "Not sure";
}

function formatHalfwayResult(value: string) {
  if (value === "hovered") {
    return "Hovered near halfway";
  }
  if (value === "drifted_down") {
    return "Drifted or dropped down";
  }
  if (value === "rose_up") {
    return "Rose upward";
  }
  if (value === "unsafe_to_test") {
    return "Did not look safe to test";
  }
  return "Not tested";
}

function getQuestionnaireSignals(answers: Answers) {
  const issueText = answers.q1.toLowerCase();
  return {
    issueText,
    unevenSignal:
      answers.q5 === "yes" || /crook|uneven|lag|one side|twist|tilt|lower/i.test(issueText),
    hesitationSignal:
      answers.q6 === "yes" || /hesitat|strain|slow|stutter|bind|catch|heavy|hold.*level|compens/i.test(issueText),
    soundSignal:
      answers.q4 === "yes" || /pop|snap|grind|screech|bang|click/i.test(issueText),
    explicitUnsafe: /off track|cable|broken|fell|free fall/i.test(issueText),
  };
}

function getQuestionnaireStatus(answers: Answers) {
  const signals = getQuestionnaireSignals(answers);
  const halfTestBad =
    answers.q7 === "drifted_down" ||
    answers.q7 === "rose_up" ||
    answers.q7 === "unsafe_to_test";

  if (signals.explicitUnsafe || (signals.unevenSignal && signals.hesitationSignal) || answers.q7 === "unsafe_to_test") {
    return "Possible unsafe condition";
  }
  if (halfTestBad || signals.unevenSignal || signals.hesitationSignal) {
    return "Service recommended";
  }
  if (signals.soundSignal) {
    return "Slight balance concern";
  }
  return "Looks mostly normal";
}

function mapHomeownerStatus(status: SpringSightFusionResult["homeownerStatus"]) {
  if (status === "unsafe_condition") {
    return "Possible unsafe condition";
  }
  if (status === "service_recommended") {
    return "Service recommended";
  }
  if (status === "uneven_lift_detected") {
    return "Possible uneven lift detected";
  }
  if (status === "abnormal_sound_detected") {
    return "Abnormal sound detected";
  }
  if (status === "slight_imbalance_detected") {
    return "Slight balance concern";
  }
  return "Looks mostly normal";
}

function detectUnderbalancedCompensationPattern(
  video: SpringSightVideoMetrics,
  answers: Answers,
) {
  const signals = getQuestionnaireSignals(answers);
  const sustainedUnevenTravel =
    (video.normalizedLiftAsymmetry >= 0.12 || (video.travelDeltaPx ?? 0) >= 25) &&
    (video.twistSeverity >= 0.45 || (video.maxSlopeDeviationDeg ?? 0) >= 2.0);
  const sustainedCompensation =
    sustainedUnevenTravel && video.jerkScore <= 0.18 && video.smoothnessScore >= 0.55;

  return sustainedCompensation || (signals.hesitationSignal && sustainedUnevenTravel);
}

function buildQuestionnaireOnlyReport(answers: Answers, insight: BalanceCheckInsight) {
  const signals = getQuestionnaireSignals(answers);
  const possibleFindings: string[] = [];

  if (signals.unevenSignal) {
    possibleFindings.push("Possible uneven lift or side-to-side travel mismatch.");
  }
  if (signals.hesitationSignal) {
    possibleFindings.push("Possible underbalanced or opener-compensation behavior.");
  }
  if (signals.soundSignal) {
    possibleFindings.push("Abnormal sound may point to wear, friction, or changing spring load.");
  }
  if (answers.q7 === "drifted_down") {
    possibleFindings.push("A halfway test that drifts down can be consistent with an underbalanced door.");
  }
  if (answers.q7 === "rose_up") {
    possibleFindings.push("A halfway test that rises can be consistent with an overbalanced door.");
  }
  if (!possibleFindings.length) {
    possibleFindings.push("No strong balance-warning signal was reported from the questionnaire alone.");
  }

  const mediaSummary = [
    `- ${insight.imageCount} photo(s) uploaded.`,
    insight.videoCount
      ? `- ${insight.videoCount} video clip(s) were uploaded, but automatic video analysis was not available in this run.`
      : "- No video clip was available for motion analysis.",
    ...(insight.mediaReason ? [`- Analysis note: ${insight.mediaReason}`] : []),
    "- This result is based on symptom answers and uploaded media count, not measured motion tracking.",
  ];

  return [
    "GARAGEGUARD AI BALANCE CHECK",
    "MEDIA SUMMARY:",
    ...mediaSummary,
    "BALANCE CHECK RESULT:",
    `- Status: ${getQuestionnaireStatus(answers)}`,
    "REPORTED SIGNALS:",
    `- Door behavior described: ${answers.q1}`,
    `- Door setup: ${labelDoorSetup(answers.q2)}`,
    `- Door age / spring history: ${answers.q3 || "Not provided"}`,
    `- Unusual sounds reported: ${labelYesNoUnknown(answers.q4)}`,
    `- One side uneven or lower: ${labelYesNoUnknown(answers.q5)}`,
    `- Opener hesitation or strain: ${labelYesNoUnknown(answers.q6)}`,
    `- Halfway test result: ${formatHalfwayResult(answers.q7)}`,
    "WHAT THIS MAY MEAN:",
    ...possibleFindings.map((line) => `- ${line}`),
    "SAFE NEXT STEP:",
    "- A short open/close video gives the strongest balance result. If the door dips, hesitates, or looks uneven, arrange professional inspection.",
    "- Ask the technician whether the door is carrying its own weight through travel or whether the opener appears to be compensating.",
    "WHAT TO ASK A TECHNICIAN:",
    "- Does the door stay near halfway when disconnected, or does it drift?",
    "- Do you see uneven lift, track drag, or opener compensation during travel?",
    "- What visible evidence supports the recommended repair?",
    "SAFETY NOTICE:",
    "- Informational only. Do not adjust springs, torsion hardware, opener force settings, or safety sensors.",
  ].join("\n");
}

function buildVideoAnalysisReport(
  answers: Answers,
  insight: BalanceCheckInsight & {
    mediaMode: "video_analysis";
    analysis: NonNullable<BalanceCheckInsight["analysis"]>;
  },
) {
  const { analysis } = insight;
  const { video, audio, fused } = analysis;
  const underbalancedPattern = detectUnderbalancedCompensationPattern(video, answers);
  const lines: string[] = [];

  if (video.normalizedLiftAsymmetry >= 0.1 || (video.maxSlopeDeviationDeg ?? 0) >= 1.5) {
    lines.push("Measured motion suggests uneven lift or side-to-side travel mismatch.");
  }
  if (underbalancedPattern) {
    lines.push("The video pattern is consistent with possible underbalanced or weak-spring behavior with opener compensation.");
  }
  if (video.jerkScore >= 0.35) {
    lines.push("Measured motion includes noticeable hesitation or binding.");
  }
  if (audio.overallSeverity >= 0.35) {
    lines.push("The clip also contains abnormal sound activity during travel.");
  }
  if (!lines.length) {
    lines.push("The uploaded video did not show a strong balance-warning pattern in this pass.");
  }

  const nextSteps = [
    fused.alertSeverity === "unsafe_urgent"
      ? "- The motion pattern is strong enough that professional service is recommended before continued use."
      : "- If the door still hesitates, dips, or strains in person, arrange professional inspection.",
    "- Ask the technician whether the door is balanced on its own or whether the opener appears to be holding it level.",
  ];

  return [
    "GARAGEGUARD AI BALANCE CHECK",
    "MEDIA SUMMARY:",
    `- ${insight.imageCount} photo(s) uploaded.`,
    `- ${insight.videoCount} video clip(s) uploaded.`,
    `- Video analysis used: ${insight.usedVideoFileName || "uploaded clip"}`,
    ...(analysis.warnings.length
      ? analysis.warnings.map((warning) => `- Analysis note: ${warning}`)
      : []),
    "BALANCE CHECK RESULT:",
    `- Status: ${mapHomeownerStatus(fused.homeownerStatus)}`,
    `- Motion-based Door Health Score: ${fused.doorHealthScore}/100`,
    `- Primary company-grade signal: ${fused.companySummary}`,
    "REPORTED SIGNALS:",
    `- Door behavior described: ${answers.q1}`,
    `- Door setup: ${labelDoorSetup(answers.q2)}`,
    `- Halfway test result: ${formatHalfwayResult(answers.q7)}`,
    `- Measured lift asymmetry: ${(video.normalizedLiftAsymmetry * 100).toFixed(1)}%`,
    `- Measured max slope deviation: ${(video.maxSlopeDeviationDeg ?? 0).toFixed(1)} degrees`,
    `- Measured travel difference: ${(video.travelDeltaPx ?? 0).toFixed(1)} px`,
    "WHAT THIS MAY MEAN:",
    ...lines.map((line) => `- ${line}`),
    ...fused.explanation.map((line) => `- ${line}`),
    "SAFE NEXT STEP:",
    ...nextSteps,
    "WHAT TO ASK A TECHNICIAN:",
    "- Does the opener appear to be compensating to keep the door level during closing?",
    "- Are the springs carrying the door weight correctly through travel, or is the door underbalanced?",
    "- Do you see one side lagging, extra track drag, or top section twist during movement?",
    "SAFETY NOTICE:",
    "- Informational only. Do not adjust springs, torsion hardware, opener force settings, or safety sensors.",
  ].join("\n");
}

async function writeBrowserFile(file: File, filePath: string) {
  const buffer = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(filePath, buffer);
}

function getPythonCandidates() {
  const candidates: Array<{ command: string; args: string[] }> = [];
  const configured = process.env.BALANCE_CHECK_PYTHON_BIN || process.env.SPRINGSIGHT_PYTHON_BIN;
  if (configured) {
    candidates.push({ command: configured, args: [] });
  }
  if (process.platform === "win32") {
    candidates.push({ command: "py", args: ["-3.11"] });
  }
  candidates.push({ command: "python3", args: [] });
  candidates.push({ command: "python", args: [] });
  return candidates;
}

async function runAnalyzerCommand(
  command: string,
  args: string[],
  cwd: string,
) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(command, args, {
      cwd,
      windowsHide: true,
      env: process.env,
    });

    let stderr = "";
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        resolve();
        return;
      }
      reject(new Error(stderr.trim() || `Analyzer exited with status ${code}`));
    });
  });
}

export async function collectBalanceCheckInsight(
  files: File[],
): Promise<BalanceCheckInsight> {
  const imageCount = files.filter((file) => !isVideoFile(file)).length;
  const videos = files.filter(isVideoFile);
  const videoCount = videos.length;

  if (!videos.length) {
    return {
      imageCount,
      videoCount,
      mediaMode: "questionnaire_only",
      mediaReason: "No video clip was uploaded for motion analysis.",
    };
  }

  const workId = randomUUID();
  const workDir = path.join(TEMP_ROOT, workId);
  const inputVideo = path.join(workDir, `input${getFileExtension(videos[0].name) || ".mp4"}`);
  const jsonOutput = path.join(workDir, "analysis.json");
  const annotatedOutput = path.join(workDir, "annotated.mp4");

  try {
    await fs.mkdir(workDir, { recursive: true });
    await writeBrowserFile(videos[0], inputVideo);

    const analyzerArgs = [
      "-m",
      "ml.scripts.springsight_monitor_analyze",
      "--video",
      inputVideo,
      "--json-output",
      jsonOutput,
      "--annotated-output",
      annotatedOutput,
      "--device-id",
      `balance_${workId}`,
      "--source-type",
      "phase1_video",
    ];

    let lastError: Error | null = null;
    for (const candidate of getPythonCandidates()) {
      try {
        await runAnalyzerCommand(
          candidate.command,
          [...candidate.args, ...analyzerArgs],
          process.cwd(),
        );
        const parsed = JSON.parse(await fs.readFile(jsonOutput, "utf-8")) as AnalyzerResult;
        return {
          imageCount,
          videoCount,
          mediaMode: "video_analysis",
          usedVideoFileName: videos[0].name,
          analysis: {
            video: parsed.video.api_metrics,
            audio: parsed.audio.api_metrics,
            fused: parsed.fused,
            warnings: parsed.warnings || [],
          },
        };
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
      }
    }

    return {
      imageCount,
      videoCount,
      mediaMode: "questionnaire_only",
      usedVideoFileName: videos[0].name,
      mediaReason: lastError?.message || "Automatic video analysis could not run.",
    };
  } finally {
    if (!KEEP_TEMP) {
      await fs.rm(workDir, { recursive: true, force: true }).catch(() => undefined);
    }
  }
}

export function buildBalanceCheckReport(args: {
  answers: Answers;
  insight: BalanceCheckInsight;
}) {
  const { answers, insight } = args;
  if (insight.mediaMode === "video_analysis" && insight.analysis) {
    return buildVideoAnalysisReport(answers, {
      ...insight,
      mediaMode: "video_analysis",
      analysis: insight.analysis,
    });
  }
  return buildQuestionnaireOnlyReport(answers, insight);
}
