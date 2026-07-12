import { describe, expect, it } from "vitest";
import {
    assertContentPreserved,
    fileBlockForOpenRouter,
    imageBlockForOpenRouter,
    preservedWordRatio,
    type CanonicalReading,
} from "./reading-import";

function readingWith(text: string): CanonicalReading {
    return {
        title: "Title",
        topic: "Topic",
        paragraphs: [{
            text,
            translation: "Translation",
            index: 0,
            sentences: [{ text, translation: "Translation", index: 0 }],
        }],
    };
}

describe("reading import payloads", () => {
    it("encodes image bytes as base64 before LangChain builds the OpenRouter request", () => {
        const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
        const block = imageBlockForOpenRouter({ bytes, mimeType: "image/jpeg" });

        expect(block.type).toBe("image_url");
        const url = typeof block.image_url === "string" ? block.image_url : block.image_url.url;
        expect(url.startsWith("data:image/jpeg;base64,")).toBe(true);
        expect(Buffer.from(url.split(",")[1], "base64")).toEqual(Buffer.from(bytes));
    });

    it("encodes PDF bytes as base64 before LangChain builds the OpenRouter request", () => {
        const bytes = new Uint8Array([0x25, 0x50, 0x44, 0x46]);
        const block = fileBlockForOpenRouter({ bytes, mimeType: "application/pdf", filename: "reading.pdf" });

        expect(block.type).toBe("file");
        const file = block.file as { filename: string; file_data: string };
        expect(file.filename).toBe("reading.pdf");
        expect(file.file_data.startsWith("data:application/pdf;base64,")).toBe(true);
        expect(Buffer.from(file.file_data.split(",")[1], "base64")).toEqual(Buffer.from(bytes));
    });

    it("rejects schema-valid output that discards most of the transcribed source", () => {
        const source = Array.from({ length: 100 }, (_, index) => `parola${index}`).join(" ");
        const reading = readingWith("parola1 parola2 parola3");

        expect(preservedWordRatio(source, reading)).toBe(0.03);
        expect(() => assertContentPreserved(source, reading)).toThrow("discarded too much source text");
    });

    it("allows normal OCR cleanup without requiring byte-for-byte identity", () => {
        const source = Array.from({ length: 100 }, (_, index) => `parola${index}`).join(" ");
        const reading = readingWith(Array.from({ length: 80 }, (_, index) => `parola${index}`).join(" "));

        expect(() => assertContentPreserved(source, reading)).not.toThrow();
    });
});
