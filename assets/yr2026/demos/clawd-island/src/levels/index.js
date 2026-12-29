import hub from './hub.js';
import gemini from './gemini.js';
import chatgpt from './chatgpt.js';
import grok from './grok.js';
import deepseek from './deepseek.js';
import kimi from './kimi.js';
import glm from './glm.js';
import minimax from './minimax.js';
import qwen from './qwen.js';

// 每个关卡放在远离小岛的独立区域, x 间隔 400
export function createLevels(api) {
  const list = [gemini, chatgpt, grok, deepseek, kimi, glm, minimax, qwen].map((f, i) => f(api, 2400 + i * 400));
  const out = { hub: hub(api) };
  list.forEach((l) => { out[l.id] = l; });
  return out;
}
