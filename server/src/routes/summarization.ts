import { Router, type Request, type Response, type NextFunction } from "express";
import { runSummarization } from "../tasks/summarization";

export const summarizationRouter = Router();

summarizationRouter.post("/summarize", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { transcript, corruptionLevel } = req.body as {
      transcript?: string;
      corruptionLevel?: "low" | "medium" | "high";
    };
    if (typeof transcript !== "string" || !transcript.trim()) {
      res.status(400).json({ error: "transcript is required and must be a non-empty string" });
      return;
    }
    if (
      corruptionLevel != null &&
      !["low", "medium", "high"].includes(corruptionLevel)
    ) {
      res.status(400).json({
        error: "corruptionLevel must be one of: low, medium, high",
      });
      return;
    }
    const result = await runSummarization({
      transcript: transcript.trim(),
      corruptionLevel,
    });
    res.json({
      summary: result.summary,
      dialogLog: result.dialogLog,
      scratchpad: result.scratchpad,
    });
  } catch (err) {
    next(err);
  }
});
