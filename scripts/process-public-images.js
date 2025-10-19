import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "url";
import { removeBackground } from "../lib/backgroundRemoval.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PUBLIC_DIR = path.join(__dirname, "..", "public");

async function processImages() {
  console.log("Starting background removal for public images...\n");

  try {
    const files = await fs.readdir(PUBLIC_DIR);
    const imageFiles = files.filter((file) => {
      const ext = path.extname(file).toLowerCase();
      return [".jpg", ".jpeg", ".png"].includes(ext) && !file.includes("-nobg");
    });

    console.log(`Found ${imageFiles.length} images to process:\n`);
    imageFiles.forEach((file) => console.log(`  - ${file}`));
    console.log("");

    for (const imageFile of imageFiles) {
      const inputPath = path.join(PUBLIC_DIR, imageFile);
      const ext = path.extname(imageFile);
      const baseName = path.basename(imageFile, ext);
      const outputPath = path.join(PUBLIC_DIR, `${baseName}-nobg.png`);

      console.log(`Processing: ${imageFile}...`);

      try {
        const imageBuffer = await fs.readFile(inputPath);
        console.log(
          `  Input size: ${(imageBuffer.length / 1024 / 1024).toFixed(2)} MB`
        );

        const result = await removeBackground(imageBuffer, {
          model: "medium",
          format: "png",
        });
        console.log(
          `  Output size: ${(result.buffer.length / 1024 / 1024).toFixed(2)} MB`
        );
        console.log(`  Content type: ${result.contentType}`);

        await fs.writeFile(outputPath, result.buffer);

        console.log(`✓ Saved: ${baseName}-nobg.png\n`);
      } catch (error) {
        console.error(`✗ Error processing ${imageFile}:`, error.message, "\n");
        console.error(error.stack);
      }
    }

    console.log("All images processed!");
  } catch (error) {
    console.error("Error reading public directory:", error);
    process.exit(1);
  }
}

processImages();
