import { askQuestionWithRAG } from "../services/ragService.js";

/**
 * POST /api/chat
 * Expected JSON body:
 * {
 *   "question": "How many vacation days do employees get?",
 *   "history": [
 *     { "role": "user", "content": "..." },
 *     { "role": "assistant", "content": "..." }
 *   ]
 * }
 */
export async function chat(req, res, next) {
  try {
    const { question, history = [] } = req.body || {};

    if (!question || typeof question !== "string" || !question.trim()) {
      return res.status(400).json({
        error: "Please provide a non-empty 'question' string.",
      });
    }

    const result = await askQuestionWithRAG({
      question: question.trim(),
      history,
    });

    return res.json(result);
  } catch (error) {
    next(error);
  }
}
