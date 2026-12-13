import { useState } from "react";
import api from "../services/api";

function UrlForm({ onUrlCreated }) {
  const [originalUrl, setOriginalUrl] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [shortUrl, setShortUrl] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Get current local date and time for the minimum expiry
  const getMinDateTime = () => {
    const now = new Date();
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  };

  // Create short URL
  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setShortUrl("");

    if (!originalUrl.trim()) {
      setError("Please enter a URL");
      return;
    }

    if (expiresAt && new Date(expiresAt) <= new Date()) {
      setError("Expiration date must be in the future");
      return;
    }

    setLoading(true);

    try {
      const response = await api.post("/urls/shorten", {
        originalUrl: originalUrl.trim(),
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
      });

      setShortUrl(response.data.shortUrl);
      setOriginalUrl("");
      setExpiresAt("");

      if (onUrlCreated) {
        await onUrlCreated();
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to shorten URL");
    } finally {
      setLoading(false);
    }
  };

  // Copy shortened URL
  const copyShortUrl = async () => {
    try {
      await navigator.clipboard.writeText(shortUrl);
      alert("Short URL copied successfully!");
    } catch {
      alert("Unable to copy URL");
    }
  };

  return (
    <div className="url-form-section">
      <h2>Create Short URL</h2>

      <form className="url-form" onSubmit={handleSubmit}>
        <label htmlFor="originalUrl">Enter your long URL</label>

        <input
          id="originalUrl"
          type="url"
          placeholder="https://example.com/your-long-url"
          value={originalUrl}
          onChange={(e) => setOriginalUrl(e.target.value)}
          required
        />

        <label htmlFor="expiresAt">Expiration Date and Time (Optional)</label>

        <input
          id="expiresAt"
          type="datetime-local"
          value={expiresAt}
          min={getMinDateTime()}
          onChange={(e) => setExpiresAt(e.target.value)}
        />

        <button type="submit" disabled={loading}>
          {loading ? "Creating..." : "Shorten URL"}
        </button>
      </form>

      {/* Error Message */}
      {error && <div className="url-error">{error}</div>}

      {/* Successfully Created URL */}
      {shortUrl && (
        <div className="short-url-result">
          <h3>Your shortened URL is ready!</h3>

          <div className="short-url-display">
            <a href={shortUrl} target="_blank" rel="noreferrer">
              {shortUrl}
            </a>

            <button type="button" onClick={copyShortUrl}>
              Copy
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default UrlForm;
