const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const http = require("node:http");
const errorHandler = require("../src/middleware/errorHandler");
const { hasAllowedImageMetadata, imageExtension, storeImage, upload } = require("../src/utils/upload");

const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0x00]);
const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

test("upload metadata requires a supported and matching extension and MIME type", () => {
  assert.equal(hasAllowedImageMetadata({ originalname: "photo.jpeg", mimetype: "image/jpeg" }), true);
  assert.equal(hasAllowedImageMetadata({ originalname: "photo.png", mimetype: "image/png" }), true);
  assert.equal(hasAllowedImageMetadata({ originalname: "photo.webp", mimetype: "image/webp" }), true);
  assert.equal(hasAllowedImageMetadata({ originalname: "payload.exe", mimetype: "image/jpeg" }), false);
  assert.equal(hasAllowedImageMetadata({ originalname: "photo.jpg", mimetype: "image/png" }), false);
});

test("file signatures must agree with the accepted type and extension", async () => {
  assert.equal(imageExtension(jpeg), ".jpg");
  assert.equal(imageExtension(png), ".png");

  await assert.rejects(
    storeImage({ originalname: "payload.jpg", mimetype: "image/jpeg", buffer: Buffer.from("MZ executable") }),
    (error) => error.statusCode === 400
  );
  await assert.rejects(
    storeImage({ originalname: "payload.exe", mimetype: "image/jpeg", buffer: jpeg }),
    (error) => error.statusCode === 400
  );
  await assert.rejects(
    storeImage({ originalname: "photo.jpg", mimetype: "image/jpeg", buffer: png }),
    (error) => error.statusCode === 400
  );
});

test("multipart uploads enforce size and file-count limits", async (t) => {
  const app = express();
  app.post("/upload", upload.array("images", 5), (req, res) => res.json({ count: req.files.length }));
  app.use(errorHandler);
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));
  const url = `http://127.0.0.1:${server.address().port}/upload`;

  const oversized = new FormData();
  oversized.append(
    "images",
    new Blob([Buffer.concat([jpeg, Buffer.alloc(5 * 1024 * 1024 - jpeg.length + 1)])], { type: "image/jpeg" }),
    "large.jpg"
  );
  const sizeResponse = await fetch(url, { method: "POST", body: oversized });
  assert.equal(sizeResponse.status, 413);

  const overCount = new FormData();
  for (let index = 0; index < 6; index += 1) {
    overCount.append("images", new Blob([jpeg], { type: "image/jpeg" }), `photo-${index}.jpg`);
  }
  const countResponse = await fetch(url, { method: "POST", body: overCount });
  assert.equal(countResponse.status, 400);
});
