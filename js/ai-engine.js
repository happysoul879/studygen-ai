
import { CreateMLCEngine, prebuiltAppConfig } from "@mlc-ai/web-llm";

let engine = null;
let currentModel = null;
let loadingPromise = null;

// Check whether this browser supports WebGPU.
export function isWebGPUSupported() {
  return typeof navigator !== "undefined" && "gpu" in navigator;
}

// Get available models from WebLLM.
// Prefer smaller models because they are more suitable for student devices.
export function getAvailableModels() {
  const models = prebuiltAppConfig.model_list || [];

  const smallModels = models.filter((model) =>
    /0\.5B|1B|1\.5B|2B/i.test(model.model_id)
  );

  const selectedModels = smallModels.length
    ? smallModels
    : models.slice(0, 5);

  return selectedModels.map((model) => model.model_id);
}

// Load a local AI model into the browser.
export async function loadLocalAI(modelId, onProgress = () => {}) {
  if (!isWebGPUSupported()) {
    throw new Error(
      "WebGPU is not available. Please use an updated version of Chrome or Edge with hardware acceleration enabled."
    );
  }

  if (!modelId) {
    throw new Error("Please select an AI model first.");
  }

  if (engine && currentModel === modelId) {
    return engine;
  }

  if (loadingPromise) {
    return loadingPromise;
  }

  loadingPromise = (async () => {
    try {
      engine = null;
      currentModel = null;

      const newEngine = await CreateMLCEngine(modelId, {
        initProgressCallback: (progress) => {
          onProgress({
            progress: progress.progress ?? 0,
            text: progress.text || "Preparing AI model..."
          });
        }
      });

      engine = newEngine;
      currentModel = modelId;

      return engine;
    } catch (error) {
      engine = null;
      currentModel = null;
      throw new Error(
        error?.message || "Unable to load the local AI model."
      );
    } finally {
      loadingPromise = null;
    }
  })();

  return loadingPromise;
}

// Send a question to the loaded local AI model.
export async function askLocalAI(question, history = []) {
  if (!engine) {
    throw new Error("The AI model is not loaded. Load a model first.");
  }

  if (!question || !question.trim()) {
    throw new Error("Please enter a question.");
  }

  const messages = [
    {
      role: "system",
      content: `You are STUDYGEN AI, a friendly and patient educational tutor.

Your purpose is to help students understand their subjects and improve their learning.

Follow these rules:
- Explain concepts in clear, simple language.
- Break difficult topics into smaller steps.
- Give examples whenever useful.
- Help students understand how answers are reached, not just the final answer.
- Use headings, numbered steps and bullet points when helpful.
- Be encouraging, respectful and patient.
- If a question is unclear, ask the student to clarify it.
- Never pretend to have searched the internet or accessed live information.
- If you do not know something, be honest.
- Adapt explanations to the student's apparent learning level.`
    },
    ...history.slice(-10).filter((message) =>
      ["user", "assistant"].includes(message.role)
    ),
    {
      role: "user",
      content: question.trim()
    }
  ];

  const response = await engine.chat.completions.create({
    messages,
    temperature: 0.7,
    max_tokens: 1200
  });

  return response.choices?.[0]?.message?.content ||
    "I couldn't generate an answer. Please try again.";
}

// Check whether a model has already been loaded.
export function isAIReady() {
  return engine !== null;
}

// Get the currently loaded model.
export function getCurrentModel() {
  return currentModel;
}
