import type { ChatMessage } from "shared";
import { AssistantState } from "shared";
import { sendMessages, LlmConfigurationError, LlmProviderError } from "../llm/index.js";
import { chatWithTools } from "../llm/tools.js";
import { NEXA_SYSTEM_MESSAGE } from "./systemPrompt.js";
import {
  toolRegistry,
  UnknownToolError,
  ToolPermissionError,
  ToolConfigurationError,
  logToolExecution,
} from "../tools/index.js";
import type { ToolActivity } from "shared";

export { LlmConfigurationError, LlmProviderError };

export interface AgentResult {
  message: string;
  state: `${AssistantState}`;
  model?: string;
  toolActivity?: ToolActivity[];
}

/**
 * Core agent flow (Module 4):
 *
 *   Client
 *     -> Route -> Agent Service
 *       -> LLM Service (Gemini) with tool definitions
 *         -> Tool decision
 *           -> Tool Registry -> Permission check -> Tool Executor -> local system
 *         -> Result returned to Gemini -> final natural-language answer
 *
 * When Gemini needs no tool, the flow reduces to a normal chat turn.
 */
export async function runAgent(userMessage: string, history: ChatMessage[]): Promise<AgentResult> {
  const conversation: ChatMessage[] = [
    NEXA_SYSTEM_MESSAGE,
    ...history,
    { role: "user", content: userMessage },
  ];

  // If no tools are registered, fall back to the simple chat path.
  const tools = toolRegistry.list();
  if (tools.length === 0) {
    const result = await sendMessages(conversation);
    return {
      message: result.content,
      state: AssistantState.Idle,
      model: result.model,
    };
  }

  const toolDefs = toolRegistry.definitions();
  const activity: ToolActivity[] = [];

  const result = await chatWithTools(
    conversation,
    toolDefs,
    async (name, args) => {
      const tool = toolRegistry.get(name);
      const activityLabel = tool?.activityLabel ?? `Using ${name}…`;
      const started = Date.now();
      try {
        const toolResult = await toolRegistry.execute(name, args);
        await logToolExecution({
          tool: name,
          success: toolResult.success,
          durationMs: Date.now() - started,
          inputSummary: JSON.stringify(args ?? {}),
          resultSummary: JSON.stringify(toolResult),
        });
        activity.push({
          tool: name,
          label: activityLabel,
          success: toolResult.success,
        });
        return {
          name,
          activityLabel,
          success: toolResult.success,
          result: toolResult,
        };
      } catch (err) {
        const success = false;
        let errorResult: { success: boolean; tool: string; error: { code: string; message: string } };
        if (err instanceof UnknownToolError) {
          errorResult = { success: false, tool: name, error: { code: "unknown_tool", message: err.message } };
        } else if (err instanceof ToolPermissionError) {
          errorResult = { success: false, tool: name, error: { code: "permission_denied", message: err.message } };
        } else if (err instanceof ToolConfigurationError) {
          errorResult = { success: false, tool: name, error: { code: "configuration_error", message: err.message } };
        } else {
          errorResult = { success: false, tool: name, error: { code: "execution_error", message: err instanceof Error ? err.message : "Tool execution failed." } };
        }
        await logToolExecution({
          tool: name,
          success,
          durationMs: Date.now() - started,
          inputSummary: JSON.stringify(args ?? {}),
          resultSummary: JSON.stringify(errorResult),
        });
        activity.push({ tool: name, label: activityLabel, success });
        return { name, activityLabel, success, result: errorResult };
      }
    },
  );

  return {
    message: result.content,
    state: AssistantState.Idle,
    model: result.model,
    toolActivity: activity.length > 0 ? activity : undefined,
  };
}
