function buildQuery(params = {}) {
  const searchParams = new URLSearchParams();

  if (params.blog) {
    searchParams.set("blog", params.blog);
  }

  if (params.limit) {
    searchParams.set("limit", String(params.limit));
  }

  const query = searchParams.toString();
  return query ? `?${query}` : "";
}

async function readJsonResponse(response, fallbackMessage) {
  if (response.ok) {
    return response.json();
  }

  let message = fallbackMessage;

  try {
    const errorPayload = await response.json();
    message = errorPayload.error || message;
  } catch {
    // Ignore invalid JSON error bodies and keep the default message.
  }

  throw new Error(message);
}

export async function fetchSlides(params = {}) {
  const response = await fetch(`/api/slides${buildQuery(params)}`);
  return readJsonResponse(response, "Failed to fetch slides.");
}

export async function fetchSourceStatus(params = {}) {
  const response = await fetch(`/api/source-status${buildQuery(params)}`);
  return readJsonResponse(response, "Failed to fetch source status.");
}
