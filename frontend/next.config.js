const path = require("node:path");
const fs = require("node:fs");
const { parseEnv } = require("node:util");
const rootEnv = path.resolve(__dirname, "..", ".env");
if (fs.existsSync(rootEnv)) {
  const values = parseEnv(fs.readFileSync(rootEnv, "utf8"));
  for (const [key, value] of Object.entries(values)) {
    if (
      key.startsWith("NEXT_PUBLIC_") ||
      /^(DATABASE_URL|CORS_ORIGINS|APP_ENV|GOOGLE_.*|SMTP_.*|VAPID_.*|DATA_GOV_IN_API_KEY|OPENWEATHER_API_KEY|CRON_SECRET|MARKET_.*|FIELD_CROP_PILOT|RICE_PILOT|MODELS_DIR|PILOT_DIR)$/.test(
        key,
      )
    ) {
      process.env[key] ??= value;
    }
  }
}

module.exports = {
  poweredByHeader: false,
  outputFileTracingRoot: path.resolve(__dirname, ".."),
  outputFileTracingIncludes: {
    "/api/**": ["../backend/rice_pilot/*.onnx", "../backend/rice_pilot/*.npz", "./supabase-ca.crt"],
  },
  devIndicators: false,
  allowedDevOrigins: ["127.0.0.1", "localhost", "192.168.55.104", "10.215.158.38"],
  serverExternalPackages: [
    "@node-rs/argon2",
    "onnxruntime-node",
    "sharp",
    "pg",
    "web-push",
    "nodemailer",
  ],
};
