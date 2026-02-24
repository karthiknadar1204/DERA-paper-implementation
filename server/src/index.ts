import express from "express";
import { summarizationRouter } from "./routes/summarization";
import { carePlanRouter } from "./routes/care-plan";
import { qaRouter } from "./routes/qa";
import { errorHandler } from "./routes/error-handler";

const app = express();
app.use(express.json());

app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") {
    res.sendStatus(204);
    return;
  }
  next();
});

app.use("/api", summarizationRouter);
app.use("/api", carePlanRouter);
app.use("/api", qaRouter);
app.use(errorHandler);

const PORT = process.env.PORT ?? 3004;
app.listen(PORT, () => {
  console.log(`DERA server listening on http://localhost:${PORT}`);
});
