import "dotenv/config";
import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import nodemailer from "nodemailer";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = express();
const here = path.dirname(fileURLToPath(import.meta.url));
app.use(helmet());
app.use(express.json({limit:"16kb"}));
app.use(rateLimit({windowMs:60_000,limit:30}));
app.use(express.static(path.join(here,"public")));

const smtpReady = ["SMTP_HOST","SMTP_USER","SMTP_PASS","MAIL_FROM"].every(k=>process.env[k]);
const transporter = smtpReady ? nodemailer.createTransport({
  host:process.env.SMTP_HOST, port:Number(process.env.SMTP_PORT||587),
  secure:String(process.env.SMTP_SECURE).toLowerCase()==="true",
  auth:{user:process.env.SMTP_USER,pass:process.env.SMTP_PASS}
}) : null;

app.get("/api/health",(_req,res)=>res.json({ok:true,mailConfigured:Boolean(transporter)}));
app.post("/api/test-email",async(req,res)=>{
  const to=typeof req.body?.to==="string"?req.body.to.trim():"";
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return res.status(400).json({error:"Enter a valid recipient email address."});
  if(!transporter) return res.status(503).json({error:"Email is not configured. Add SMTP settings to the server .env file."});
  try {
    const info=await transporter.sendMail({from:process.env.MAIL_FROM,to,subject:"Your Resend test email",text:"Success! Your Resend email integration is working."});
    res.json({ok:true,messageId:info.messageId});
  } catch(err) {
    console.error("SMTP send failed:",err?.message||"unknown error");
    res.status(502).json({error:"Email delivery failed. Check the server SMTP settings."});
  }
});
const port=Number(process.env.PORT||3000);
app.listen(port,()=>console.log(`Resend dashboard running on http://localhost:${port}`));