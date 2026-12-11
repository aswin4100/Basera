const { GoogleGenAI } = require("@google/genai");

const EMBEDDING_MODEL = process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001";

function getGenAIClient() {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
        return null;
    }
    return new GoogleGenAI({ apiKey });
}

function buildListingEmbeddingText(listing) {
    return [
        listing.title,
        listing.description,
        listing.location,
        listing.country,
        listing.category,
    ]
        .filter((part) => typeof part === "string" && part.trim().length > 0)
        .map((part) => part.trim())
        .join(" | ");
}

async function generateEmbedding(text) {
    if (!text || typeof text !== "string" || !text.trim()) {
        throw new Error("Cannot generate embedding for empty text");
    }

    const ai = getGenAIClient();
    if (!ai) {
        const err = new Error("GEMINI_API_KEY is not configured");
        err.status = 503;
        throw err;
    }

    const response = await ai.models.embedContent({
        model: EMBEDDING_MODEL,
        contents: text.trim(),
    });

    const values = response?.embeddings?.[0]?.values;
    if (!Array.isArray(values) || values.length === 0) {
        throw new Error("Gemini returned an empty embedding");
    }

    return values;
}

function cosineSimilarity(vecA, vecB) {
    if (
        !Array.isArray(vecA) ||
        !Array.isArray(vecB) ||
        vecA.length === 0 ||
        vecA.length !== vecB.length
    ) {
        return 0;
    }

    let dot = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < vecA.length; i += 1) {
        const a = Number(vecA[i]) || 0;
        const b = Number(vecB[i]) || 0;
        dot += a * b;
        normA += a * a;
        normB += b * b;
    }

    const denominator = Math.sqrt(normA) * Math.sqrt(normB);
    if (denominator === 0) {
        return 0;
    }

    return dot / denominator;
}

module.exports = {
    getGenAIClient,
    buildListingEmbeddingText,
    generateEmbedding,
    cosineSimilarity,
};
