import express from "express";
//import bodyParser from 'body-parser';
import simRouter from "./routes/registration.js";

import dotenv from "dotenv"

dotenv.config();

const port = process.env.PORT || 8000

const app = express();
app.use(express.json({ limit: '10mb' }));
app.use(express.json());

app.use("/api/v1/sim", simRouter);

app.listen(port, () => console.log(`server up on port ${port}`));
