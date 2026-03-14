const https = require("https");

const GROQ_API_KEY = process.env.GROQ_API_KEY;
const GROQ_MODEL = "llama-3.3-70b-versatile";
const GROQ_URL = "api.groq.com";

/**
 * Send a chat completion request to Groq's API.
 * Returns the assistant's message content as a string.
 */
function groqChat(systemPrompt, userMessage) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({
      model: GROQ_MODEL,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
      temperature: 0.3,
      max_tokens: 1024,
    });

    const options = {
      hostname: GROQ_URL,
      path: "/openai/v1/chat/completions",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${GROQ_API_KEY}`,
        "Content-Length": Buffer.byteLength(body),
      },
    };

    const req = https.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => { data += chunk; });
      res.on("end", () => {
        try {
          const json = JSON.parse(data);
          if (json.error) {
            reject(new Error(json.error.message || "Groq API error"));
            return;
          }
          const content = json.choices?.[0]?.message?.content || "No response.";
          resolve(content);
        } catch (err) {
          reject(new Error("Failed to parse Groq response: " + err.message));
        }
      });
    });

    req.on("error", (err) => reject(err));
    req.setTimeout(15000, () => {
      req.destroy();
      reject(new Error("Groq API request timed out (15s)"));
    });

    req.write(body);
    req.end();
  });
}

module.exports = { groqChat };
