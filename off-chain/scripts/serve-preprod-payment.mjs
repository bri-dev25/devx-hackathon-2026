import { createServer } from "node:http";
import { PaymentPreviewError, preparePayment, preprodProvider } from "./preprod-payment.mjs";

const provider = preprodProvider();
const allowedOrigins = new Set(["http://localhost:5173", "http://127.0.0.1:5173"]);
const server = createServer(async (request, response) => {
  const json = (status, data) => {
    response.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
    response.end(JSON.stringify(data));
  };
  if (request.method !== "POST" || request.url !== "/api/preprod/installments/prepare") {
    return json(404, { code: "NOT_FOUND", message: "Ruta desconocida.", retryable: false });
  }
  if (request.headers.origin && !allowedOrigins.has(request.headers.origin)) {
    return json(403, { code: "FORBIDDEN", message: "Solo se admite el frontend local.", retryable: false });
  }
  if (request.headers["content-type"]?.split(";")[0] !== "application/json") {
    return json(415, { code: "INVALID_INPUT", message: "Se esperaba un cuerpo JSON.", retryable: false });
  }
  try {
    const chunks = [];
    let size = 0;
    for await (const chunk of request) {
      size += chunk.length;
      if (size > 262_144) {
        json(413, { code: "INVALID_INPUT", message: "El contexto de billetera supera el límite.", retryable: false });
        return;
      }
      chunks.push(chunk);
    }
    let body;
    try {
      body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      if (!body || typeof body !== "object" || Array.isArray(body)) throw new SyntaxError();
    } catch {
      throw new PaymentPreviewError("INVALID_INPUT", "El cuerpo de la solicitud no es válido.");
    }
    return json(200, await preparePayment(provider, body));
  } catch (error) {
    if (error instanceof PaymentPreviewError) {
      return json(422, { code: error.code, message: error.message, retryable: error.retryable });
    }
    // The provider can include its authenticated hostname in transport errors.
    return json(503, { code: "UNAVAILABLE", message: "No pude preparar la cuota en Preprod.", retryable: true });
  }
});
server.listen(4318, "127.0.0.1", () => console.log("Preparación Preprod disponible en el puerto 4318."));
