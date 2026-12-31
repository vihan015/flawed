const MAX_CODE_BYTES = 100 * 1024; // 50KB

export function sizeGuard(req, res) {
  const code = req.body?.code || "";
  const bytes = Buffer.byteLength(code, "utf8");

  if (bytes > MAX_CODE_BYTES) {
    res.status(413).json({
      error: `Code payload too large (${(bytes / 1024).toFixed(1)}KB). Maximum is 50KB.`,
      code: "PAYLOAD_TOO_LARGE",
    });
    return true; // blocked
  }

  return false;
}
