const express = require("express");
const cors = require("cors");
const multer = require("multer");
const {
  S3Client,
  ListObjectsV2Command,
  GetObjectCommand,
  PutObjectCommand,
  DeleteObjectCommand,
  HeadBucketCommand,
} = require("@aws-sdk/client-s3");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");

const app = express();
app.use(cors());
app.use(express.json());

// ── S3 Client ──────────────────────────────────────────────────────────────
const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

const BUCKET = process.env.S3_BUCKET_NAME;

// multer: memory storage — no disk writes inside container
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB cap
});

// ── Health / bucket connectivity check ────────────────────────────────────
app.get("/api/health", async (req, res) => {
  try {
    await s3.send(new HeadBucketCommand({ Bucket: BUCKET }));
    res.json({
      status: "ok",
      bucket: BUCKET,
      region: process.env.AWS_REGION,
    });
  } catch (err) {
    res.status(500).json({
      status: "error",
      message: err.message,
      code: err.name,
    });
  }
});

// ── List objects ───────────────────────────────────────────────────────────
// Shows: Key, Size, LastModified, StorageClass
app.get("/api/objects", async (req, res) => {
  try {
    const prefix = req.query.prefix || "";
    const command = new ListObjectsV2Command({
      Bucket: BUCKET,
      Prefix: prefix,
      MaxKeys: 100,
    });
    const data = await s3.send(command);
    res.json({
      bucket: BUCKET,
      prefix: prefix,
      count: data.KeyCount,
      isTruncated: data.IsTruncated,
      objects: (data.Contents || []).map((obj) => ({
        key: obj.Key,
        size: obj.Size,
        lastModified: obj.LastModified,
        storageClass: obj.StorageClass,
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message, code: err.name });
  }
});

// ── Generate pre-signed GET URL ────────────────────────────────────────────
// Students see: presigned URLs let you share private objects without making
// the bucket public. URL expires after `expiresIn` seconds.
app.get("/api/presign/:key(*)", async (req, res) => {
  try {
    const expiresIn = parseInt(req.query.expires) || 300; // default 5 min
    const command = new GetObjectCommand({
      Bucket: BUCKET,
      Key: req.params.key,
    });
    const url = await getSignedUrl(s3, command, { expiresIn });
    res.json({
      key: req.params.key,
      url,
      expiresIn,
      expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString(),
    });
  } catch (err) {
    res.status(500).json({ error: err.message, code: err.name });
  }
});

// ── Upload object ──────────────────────────────────────────────────────────
app.post("/api/upload", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No file provided" });

    const key = req.body.folder
      ? `${req.body.folder}/${req.file.originalname}`
      : req.file.originalname;

    const command = new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: req.file.buffer,
      ContentType: req.file.mimetype,
    });

    await s3.send(command);

    res.json({
      message: "Uploaded successfully",
      key,
      size: req.file.size,
      contentType: req.file.mimetype,
    });
  } catch (err) {
    res.status(500).json({ error: err.message, code: err.name });
  }
});

// ── Delete object ──────────────────────────────────────────────────────────
app.delete("/api/objects/:key(*)", async (req, res) => {
  try {
    await s3.send(
      new DeleteObjectCommand({ Bucket: BUCKET, Key: req.params.key })
    );
    res.json({ message: "Deleted", key: req.params.key });
  } catch (err) {
    res.status(500).json({ error: err.message, code: err.name });
  }
});

// ── Raw API response demo ──────────────────────────────────────────────────
// Lets students see the actual SDK response object — great for teaching
app.get("/api/raw/list", async (req, res) => {
  try {
    const data = await s3.send(
      new ListObjectsV2Command({ Bucket: BUCKET, MaxKeys: 5 })
    );
    res.json(data); // raw SDK response — $metadata, Contents, etc.
  } catch (err) {
    res.status(500).json({ error: err.message, code: err.name });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`S3 Demo API running on :${PORT}`);
  console.log(`Bucket: ${BUCKET} | Region: ${process.env.AWS_REGION}`);
});
