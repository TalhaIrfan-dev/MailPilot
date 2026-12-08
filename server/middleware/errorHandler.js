export function notFoundHandler(_request, response) {
  response.status(404).json({
    success: false,
    message: "The requested API endpoint was not found."
  });
}

export function errorHandler(error, _request, response, _next) {
  const statusCode = Number(error.statusCode) ||
    (error.name === "MulterError" ? 400 : 500);

  if (process.env.NODE_ENV !== "production") {
    console.error(error);
  }

  const message = statusCode >= 500
    ? "An unexpected server error occurred."
    : error.message;

  response.status(statusCode).json({ success: false, message });
}
