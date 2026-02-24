import { Router, type Request, type Response, type NextFunction } from "express";
import { runCarePlan } from "../tasks/care-plan";

export const carePlanRouter = Router();

carePlanRouter.post("/care-plan", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { transcript } = req.body as { transcript?: string };
    if (typeof transcript !== "string" || !transcript.trim()) {
      res.status(400).json({
        error: "transcript is required and must be a non-empty string",
      });
      return;
    }
    const result = await runCarePlan({ transcript: transcript.trim() });
    res.json({
      carePlan: result.carePlan,
      dialogLog: result.dialogLog,
      scratchpad: result.scratchpad,
    });
  } catch (err) {
    next(err);
  }
});
