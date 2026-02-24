import { Router, type Request, type Response, type NextFunction } from "express";
import { runQA } from "../tasks/qa";

export const qaRouter = Router();

qaRouter.post("/qa", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { question, options } = req.body as {
      question?: string;
      options?: string[];
    };
    if (typeof question !== "string" || !question.trim()) {
      res.status(400).json({
        error: "question is required and must be a non-empty string",
      });
      return;
    }
    if (options != null && (!Array.isArray(options) || options.some((o) => typeof o !== "string"))) {
      res.status(400).json({
        error: "options must be an array of strings if provided",
      });
      return;
    }
    const result = await runQA({
      question: question.trim(),
      options: options?.length ? options : undefined,
    });
    res.json({
      answer: result.answer,
      dialogLog: result.dialogLog,
      ...(result.voteDistribution && { voteDistribution: result.voteDistribution }),
    });
  } catch (err) {
    next(err);
  }
});
