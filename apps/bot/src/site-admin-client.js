export class SiteAdminApiError extends Error {
  constructor(status, message) {
    super(message);
    this.name = "SiteAdminApiError";
    this.status = status;
  }
}

function createSignal(externalSignal, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error("Website API request timed out")), timeoutMs);
  const abort = () => controller.abort(externalSignal.reason);
  externalSignal?.addEventListener("abort", abort, { once: true });
  return {
    signal: controller.signal,
    cleanup() {
      clearTimeout(timer);
      externalSignal?.removeEventListener("abort", abort);
    },
  };
}

export class SiteAdminClient {
  constructor({ baseUrl, secret, fetchImpl = globalThis.fetch }) {
    this.baseUrl = baseUrl.replace(/\/$/u, "");
    this.secret = secret;
    this.fetch = fetchImpl;
  }

  async call(path, options = {}) {
    const request = createSignal(options.signal, options.timeoutMs ?? 30_000);
    const headers = { authorization: `Bearer ${this.secret}`, ...options.headers };
    if (options.body !== undefined && !(options.body instanceof FormData)) {
      headers["content-type"] = "application/json";
    }

    try {
      const response = await this.fetch(`${this.baseUrl}${path}`, {
        method: options.method ?? "GET",
        headers,
        body:
          options.body === undefined || options.body instanceof FormData
            ? options.body
            : JSON.stringify(options.body),
        signal: request.signal,
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new SiteAdminApiError(
          response.status,
          data.error || "Сайт не выполнил административный запрос",
        );
      }
      return data;
    } catch (error) {
      if (error instanceof SiteAdminApiError) throw error;
      if (request.signal.aborted) {
        throw new SiteAdminApiError(504, "Сайт слишком долго обрабатывает запрос");
      }
      throw new SiteAdminApiError(502, "Не удалось связаться с сайтом");
    } finally {
      request.cleanup();
    }
  }

  async listPhotos() {
    const data = await this.call("/photos");
    return data.photos;
  }

  async uploadPhoto({ buffer, fileName, mimeType, fields = {} }) {
    const form = new FormData();
    form.append("photo", new Blob([buffer], { type: mimeType }), fileName);
    for (const [key, value] of Object.entries(fields)) {
      form.append(key, String(value));
    }
    const data = await this.call("/photos", {
      method: "POST",
      body: form,
      timeoutMs: 90_000,
    });
    return data.photo;
  }

  async updatePhoto(photoId, patch) {
    const data = await this.call(`/photos/${encodeURIComponent(photoId)}`, {
      method: "PATCH",
      body: patch,
    });
    return data.photo;
  }

  async reorderPhotos(ids) {
    const data = await this.call("/photos/reorder", {
      method: "POST",
      body: { ids },
    });
    return data.photos;
  }

  async deletePhoto(photoId) {
    await this.call(`/photos/${encodeURIComponent(photoId)}`, { method: "DELETE" });
  }
}
