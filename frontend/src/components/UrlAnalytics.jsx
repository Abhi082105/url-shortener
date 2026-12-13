import { useState } from "react";
import api from "../services/api";

function UrlAnalytics({ shortCode }) {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [visible, setVisible] = useState(false);

  // Fetch URL analytics
  const fetchAnalytics = async () => {
    if (visible) {
      setVisible(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await api.get(`/urls/${shortCode}/analytics`);

      setAnalytics(response.data);
      setVisible(true);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load analytics");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="analytics-section">
      <button
        className="analytics-toggle-btn"
        onClick={fetchAnalytics}
        disabled={loading}
      >
        {loading ? "Loading..." : visible ? "Hide Analytics" : "View Analytics"}
      </button>

      {error && <p className="analytics-error">{error}</p>}

      {visible && analytics && (
        <div className="analytics-card">
          <div className="analytics-header">
            <h3>URL Analytics</h3>

            <span className="analytics-total">
              {analytics.totalClicks} Total Clicks
            </span>
          </div>

          <div className="analytics-details">
            <div className="analytics-detail-item">
              <span>Short Code</span>
              <strong>{analytics.shortCode}</strong>
            </div>

            <div className="analytics-detail-item">
              <span>Original URL</span>
              <a href={analytics.originalUrl} target="_blank" rel="noreferrer">
                {analytics.originalUrl}
              </a>
            </div>

            <div className="analytics-detail-item">
              <span>Total Clicks</span>
              <strong>{analytics.totalClicks}</strong>
            </div>
          </div>

          <h4>Click History</h4>

          {!analytics.analytics || analytics.analytics.length === 0 ? (
            <p className="no-analytics">No click history available.</p>
          ) : (
            <div className="click-history">
              {analytics.analytics.map((click, index) => (
                <div className="click-history-item" key={click._id || index}>
                  <div className="click-history-heading">
                    <strong>Click #{analytics.analytics.length - index}</strong>

                    <span>{new Date(click.clickedAt).toLocaleString()}</span>
                  </div>

                  <p>
                    <strong>Referrer:</strong> {click.referrer || "Direct"}
                  </p>

                  <p>
                    <strong>Browser:</strong> {click.userAgent || "Unknown"}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default UrlAnalytics;
