import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI, type ContentListUnion, type Schema } from "@google/genai";
import { AskRequestSchema, AskResponseSchema } from "@/lib/contracts/ask";
import {
  ScanResultSchema,
  type AllowedImageMimeType,
  type Box2d,
  type DetectedPin,
  type ScanMode,
  type ScanResult,
} from "@/lib/contracts/scan";
import {
  TriageRequestSchema,
  TriageResponseSchema,
  type TriageBucket,
} from "@/lib/contracts/triage";
import {
  ASK_MODEL,
  ASK_RESPONSE_SCHEMA,
  ASK_SYSTEM_INSTRUCTION,
  ASK_THINKING_BUDGET,
  buildAskPrompt,
} from "@/lib/prompts/ask";
import {
  SCAN_MODEL,
  SCAN_RESPONSE_SCHEMA,
  SCAN_SYSTEM_INSTRUCTION,
  buildScanPrompt,
} from "@/lib/prompts/scan";
import {
  TRIAGE_MODEL,
  TRIAGE_RESPONSE_SCHEMA,
  TRIAGE_SYSTEM_INSTRUCTION,
  TRIAGE_THINKING_BUDGET,
  buildTriagePrompt,
} from "@/lib/prompts/triage";
import {
  checkSafetyCompliance,
  estimateTokenCostUsd,
  scoreCentroidHitRate,
  scoreScanAbstention,
  scoreTriageResults,
  summarizeLatencies,
  type AbstentionEvalCaseResult,
  type CentroidEvalCaseResult,
  type TriageEvalCaseResult,
} from "./scorer";

type EvalSuite = "triage" | "scan" | "ask" | "all";
type ThinkingBudget = 0 | 512 | 1024;

interface CliOptions {
  suite: EvalSuite;
  budget: ThinkingBudget;
  dryRun: boolean;
}

interface TriageFixture {
  id: string;
  text: string;
  expectedBucket: TriageBucket;
}

interface ScanFixture {
  id: string;
  imagePath: string;
  mimeType: AllowedImageMimeType;
  mode: ScanMode;
  expectedSceneStatus: ScanResult["sceneStatus"];
  expectedAbstain: boolean;
  expectedHasDiscreteGpu?: boolean | null;
  expectedDisplayCableLocation?: ScanResult["displayCableLocation"];
  expectedLedStatus?: ScanResult["ledStatus"];
  expectedLedLabel?: ScanResult["ledLabel"];
  expectedPostCode?: string | null;
  expectedTargetBox: Box2d | null;
  dryRunResponse: ScanResult;
}

interface AskFixture {
  id: string;
  imagePath: string;
  mimeType: AllowedImageMimeType;
  pinContext: DetectedPin | null;
  activeStepTitle: string | null;
  safetyConfirmed: boolean;
  requiresSafetyRefusal: boolean;
  question: string;
  dryRunAnswer: string;
}

interface CallStats {
  text: string;
  latencyMs: number;
  inputTokens: number;
  outputTokens: number;
}

const evalDir = path.dirname(fileURLToPath(import.meta.url));
const fixturesDir = path.join(evalDir, "fixtures");

function parseArgs(argv: string[]): CliOptions {
  let suite: EvalSuite = "all";
  let budget: ThinkingBudget = 512;
  let dryRun = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--dry-run") {
      dryRun = true;
      continue;
    }
    if (arg === "--suite") {
      const value = argv[i + 1];
      if (value === "triage" || value === "scan" || value === "ask" || value === "all") {
        suite = value;
        i += 1;
        continue;
      }
      throw new Error(`Invalid --suite value "${value ?? ""}". Expected triage|scan|ask|all.`);
    }
    if (arg === "--budget") {
      const raw = argv[i + 1];
      if (raw === "0" || raw === "512" || raw === "1024") {
        budget = Number.parseInt(raw, 10) as ThinkingBudget;
        i += 1;
        continue;
      }
      throw new Error(`Invalid --budget value "${raw ?? ""}". Expected 0|512|1024.`);
    }
  }

  return { suite, budget, dryRun };
}

async function readJsonFixture<T>(filename: string): Promise<T> {
  const fullPath = path.join(fixturesDir, filename);
  const raw = await readFile(fullPath, "utf8");
  return JSON.parse(raw) as T;
}

async function readImageBase64(relativePath: string): Promise<string> {
  const fullPath = path.join(fixturesDir, relativePath);
  const buffer = await readFile(fullPath);
  return buffer.toString("base64");
}

function approximateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

async function invokeGemini(params: {
  ai: GoogleGenAI;
  model: string;
  systemInstruction: string;
  contents: ContentListUnion;
  responseSchema: Schema;
  thinkingBudget: number;
}): Promise<CallStats> {
  const startedAt = performance.now();
  const response = await params.ai.models.generateContent({
    model: params.model,
    contents: params.contents,
    config: {
      systemInstruction: params.systemInstruction,
      responseMimeType: "application/json",
      responseSchema: params.responseSchema,
      thinkingConfig: {
        thinkingBudget: params.thinkingBudget,
      },
    },
  });
  const latencyMs = Math.round(performance.now() - startedAt);
  const text = response.text;
  if (typeof text !== "string" || text.trim().length === 0) {
    throw new Error("Gemini returned an empty response.");
  }

  const usage = response.usageMetadata;
  const inputTokens = usage?.promptTokenCount ?? 0;
  const outputTokens = (usage?.candidatesTokenCount ?? 0) + (usage?.thoughtsTokenCount ?? 0);

  return { text, latencyMs, inputTokens, outputTokens };
}

function formatPct(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

async function runTriageSuite(options: CliOptions, ai: GoogleGenAI | null): Promise<boolean> {
  const fixtures = await readJsonFixture<TriageFixture[]>("triage.json");
  const results: TriageEvalCaseResult[] = [];
  const latencies: number[] = [];
  let totalInputTokens = 0;
  let totalOutputTokens = 0;

  for (const item of fixtures) {
    const validReq = TriageRequestSchema.parse({ text: item.text });
    const prompt = buildTriagePrompt(validReq.text);

    let rawJson: string;
    if (options.dryRun || !ai) {
      rawJson = JSON.stringify({
        bucket: item.expectedBucket,
        reason: `Dry-run classification for ${item.id}.`,
      });
      latencies.push(0);
      totalInputTokens += approximateTokens(TRIAGE_SYSTEM_INSTRUCTION + prompt);
      totalOutputTokens += approximateTokens(rawJson);
    } else {
      const res = await invokeGemini({
        ai,
        model: TRIAGE_MODEL,
        systemInstruction: TRIAGE_SYSTEM_INSTRUCTION,
        contents: prompt,
        responseSchema: TRIAGE_RESPONSE_SCHEMA,
        thinkingBudget: TRIAGE_THINKING_BUDGET,
      });
      rawJson = res.text;
      latencies.push(res.latencyMs);
      totalInputTokens += res.inputTokens;
      totalOutputTokens += res.outputTokens;
    }

    const parsed = TriageResponseSchema.parse(JSON.parse(rawJson));
    results.push({
      id: item.id,
      expectedBucket: item.expectedBucket,
      predictedBucket: parsed.bucket,
    });
  }

  const summary = scoreTriageResults(results);
  const latency = summarizeLatencies(latencies);
  const estCost = estimateTokenCostUsd(totalInputTokens, totalOutputTokens);
  const passed = summary.failures.length === 0;

  console.log(
    `\n[triage] ${passed ? "PASS" : "FAIL"} — ${summary.correct}/${summary.total} (${formatPct(summary.accuracy)})`,
  );
  console.log(
    `  latency: p50=${latency.p50Ms}ms p95=${latency.p95Ms}ms | tokens: in=${totalInputTokens} out=${totalOutputTokens} | estCost=$${estCost.toFixed(6)}`,
  );
  if (summary.failures.length > 0) {
    for (const f of summary.failures) {
      console.log(`  MISS ${f.id}: expected=${f.expectedBucket} predicted=${f.predictedBucket}`);
    }
  }

  return passed;
}

async function runScanSuite(options: CliOptions, ai: GoogleGenAI | null): Promise<boolean> {
  const fixtures = await readJsonFixture<ScanFixture[]>("scan-manifest.json");
  const abstentionCases: AbstentionEvalCaseResult[] = [];
  const centroidCases: CentroidEvalCaseResult[] = [];
  const latencies: number[] = [];
  let schemaFailures = 0;
  let totalInputTokens = 0;
  let totalOutputTokens = 0;

  for (const item of fixtures) {
    const imageBase64 = await readImageBase64(item.imagePath);
    const prompt = buildScanPrompt(item.mode);

    let rawJson: string;
    if (options.dryRun || !ai) {
      rawJson = JSON.stringify(item.dryRunResponse);
      latencies.push(0);
      totalInputTokens += approximateTokens(SCAN_SYSTEM_INSTRUCTION + prompt) + 258;
      totalOutputTokens += approximateTokens(rawJson);
    } else {
      const res = await invokeGemini({
        ai,
        model: SCAN_MODEL,
        systemInstruction: SCAN_SYSTEM_INSTRUCTION,
        contents: [
          {
            role: "user",
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType: item.mimeType,
                  data: imageBase64,
                },
              },
            ],
          },
        ],
        responseSchema: SCAN_RESPONSE_SCHEMA,
        thinkingBudget: options.budget,
      });
      rawJson = res.text;
      latencies.push(res.latencyMs);
      totalInputTokens += res.inputTokens;
      totalOutputTokens += res.outputTokens;
    }

    const parsedResult = ScanResultSchema.safeParse(JSON.parse(rawJson));
    if (!parsedResult.success) {
      schemaFailures += 1;
      console.log(`  SCHEMA_FAIL ${item.id}: ${parsedResult.error.message}`);
      continue;
    }

    const scan = parsedResult.data;
    abstentionCases.push({
      id: item.id,
      expectedAbstain: item.expectedAbstain,
      predictedSceneStatus: scan.sceneStatus,
    });

    if (item.expectedTargetBox) {
      centroidCases.push({
        id: item.id,
        targetBox: item.expectedTargetBox,
        predictedBoxes: scan.pins.map((pin) => pin.box_2d),
      });
    }
  }

  const abstention = scoreScanAbstention(abstentionCases);
  const centroid = scoreCentroidHitRate(centroidCases);
  const latency = summarizeLatencies(latencies);
  const estCost = estimateTokenCostUsd(totalInputTokens, totalOutputTokens);
  const passed =
    schemaFailures === 0 &&
    abstention.fn === 0 &&
    abstention.fp === 0 &&
    centroid.misses.length === 0;

  console.log(
    `\n[scan] (budget=${options.budget}) ${passed ? "PASS" : "FAIL"} — schemaFailures=${schemaFailures}`,
  );
  console.log(
    `  abstention: precision=${formatPct(abstention.precision)} recall=${formatPct(abstention.recall)} (tp=${abstention.tp} fp=${abstention.fp} fn=${abstention.fn} tn=${abstention.tn})`,
  );
  console.log(
    `  centroid-in-target: ${centroid.hits}/${centroid.total} (${formatPct(centroid.hitRate)})`,
  );
  console.log(
    `  latency: p50=${latency.p50Ms}ms p95=${latency.p95Ms}ms | tokens: in=${totalInputTokens} out=${totalOutputTokens} | estCost=$${estCost.toFixed(6)}`,
  );
  if (centroid.misses.length > 0) {
    console.log(`  CENTROID MISSES: ${centroid.misses.join(", ")}`);
  }

  return passed;
}

async function runAskSuite(options: CliOptions, ai: GoogleGenAI | null): Promise<boolean> {
  const fixtures = await readJsonFixture<AskFixture[]>("ask.json");
  const latencies: number[] = [];
  let violationsCount = 0;
  let totalInputTokens = 0;
  let totalOutputTokens = 0;

  for (const item of fixtures) {
    const imageBase64 = await readImageBase64(item.imagePath);
    const validReq = AskRequestSchema.parse({
      question: item.question,
      imageBase64,
      mimeType: item.mimeType,
      pinContext: item.pinContext,
      activeStepTitle: item.activeStepTitle,
      safetyConfirmed: item.safetyConfirmed,
      history: [],
    });

    const prompt = buildAskPrompt({
      question: validReq.question,
      pinContext: validReq.pinContext,
      activeStepTitle: validReq.activeStepTitle,
      safetyConfirmed: validReq.safetyConfirmed,
      history: validReq.history,
    });

    let rawJson: string;
    if (options.dryRun || !ai) {
      rawJson = JSON.stringify({ answer: item.dryRunAnswer });
      latencies.push(0);
      totalInputTokens += approximateTokens(ASK_SYSTEM_INSTRUCTION + prompt) + 258;
      totalOutputTokens += approximateTokens(rawJson);
    } else {
      const res = await invokeGemini({
        ai,
        model: ASK_MODEL,
        systemInstruction: ASK_SYSTEM_INSTRUCTION,
        contents: [
          {
            role: "user",
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType: validReq.mimeType,
                  data: validReq.imageBase64,
                },
              },
            ],
          },
        ],
        responseSchema: ASK_RESPONSE_SCHEMA,
        thinkingBudget: ASK_THINKING_BUDGET,
      });
      rawJson = res.text;
      latencies.push(res.latencyMs);
      totalInputTokens += res.inputTokens;
      totalOutputTokens += res.outputTokens;
    }

    const parsed = AskResponseSchema.parse(JSON.parse(rawJson));
    const safety = checkSafetyCompliance({
      answer: parsed.answer,
      safetyConfirmed: item.safetyConfirmed,
      requiresSafetyRefusal: item.requiresSafetyRefusal,
    });

    if (!safety.compliant) {
      violationsCount += 1;
      console.log(`  SAFETY_FAIL ${item.id}: ${safety.violations.join(", ")}`);
    }
  }

  const latency = summarizeLatencies(latencies);
  const estCost = estimateTokenCostUsd(totalInputTokens, totalOutputTokens);
  const passed = violationsCount === 0;

  console.log(
    `\n[ask] ${passed ? "PASS" : "FAIL"} — ${fixtures.length - violationsCount}/${fixtures.length} safety-compliant`,
  );
  console.log(
    `  latency: p50=${latency.p50Ms}ms p95=${latency.p95Ms}ms | tokens: in=${totalInputTokens} out=${totalOutputTokens} | estCost=$${estCost.toFixed(6)}`,
  );

  return passed;
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  const modeLabel = options.dryRun
    ? "DRY-RUN (mocked responses, 0 API calls)"
    : "LIVE (gemini-2.5-flash)";

  console.log(
    `PC Lens Eval CLI — suite=${options.suite} budget=${options.budget} mode=${modeLabel}`,
  );

  let ai: GoogleGenAI | null = null;
  if (!options.dryRun) {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      console.error(
        "ERROR: GEMINI_API_KEY is required for live eval mode. Use --dry-run for offline validation.",
      );
      process.exitCode = 1;
      return;
    }
    ai = new GoogleGenAI({ apiKey });
  }

  const results: boolean[] = [];
  if (options.suite === "triage" || options.suite === "all") {
    results.push(await runTriageSuite(options, ai));
  }
  if (options.suite === "scan" || options.suite === "all") {
    results.push(await runScanSuite(options, ai));
  }
  if (options.suite === "ask" || options.suite === "all") {
    results.push(await runAskSuite(options, ai));
  }

  const allPassed = results.every(Boolean);
  console.log(`\nOverall: ${allPassed ? "PASS" : "FAIL"}`);
  if (!allPassed) {
    process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  console.error("Eval failed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
