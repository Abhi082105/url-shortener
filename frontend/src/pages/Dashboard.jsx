
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import UrlForm from "../components/UrlForm";
import UrlAnalytics from "../components/UrlAnalytics";
import UrlTrendChart from "../components/UrlTrendChart";
import TopUrls from "../components/TopUrls";

function Dashboard() {
  const navigate = useNavigate();

  const [summary, setSummary] = useState(null);
  const [urls, setUrls] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const urlsPerPage = 5;

  // Search and filter URLs
  const filteredUrls = urls.filter((url) => {
    const search = searchTerm.toLowerCase();

    return (
      url.shortCode.toLowerCase().includes(search) ||
      url.originalUrl.toLowerCase().includes(search)
    );
  });

  // Pagination calculations
  const totalPages = Math.ceil(filteredUrls.length / urlsPerPage);

  const startIndex = (currentPage - 1) * urlsPerPage;

  const currentUrls = filteredUrls.slice(
    startIndex,
    startIndex + urlsPerPage
  );

  // Fetch dashboard data
  const fetchDashboard = useCallback(async () => {
    try {
      const [summaryResponse, urlsResponse] = await Promise.all([
        api.get("/urls/dashboard-summary"),
        api.get("/urls/my-urls"),
      ]);

      setSummary(summaryResponse.data);
      setUrls(urlsResponse.data.urls);
      setError("");
    } catch (err) {
      if (err.response?.status === 401) {
        localStorage.removeItem("token");
        navigate("/login");
      } else {
        setError("Failed to load dashboard data");
      }
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  // Keep current page valid after searching or deleting
  useEffect(() => {
    if (totalPages > 0 && currentPage > totalPages) {
      setCurrentPage(totalPages);
    } else if (totalPages === 0 && currentPage !== 1) {
      setCurrentPage(1);
    }
  }, [currentPage, totalPages]);

  // Logout
  const handleLogout = () => {
    localStorage.removeItem("token");
    navigate("/login");
  };

  // Copy short URL
  const handleCopy = async (shortUrl) => {
    try {
      await navigator.clipboard.writeText(shortUrl);
      alert("Short URL copied successfully!");
    } catch {
      alert("Unable to copy URL");
    }
  };

  // Delete URL
  const handleDelete = async (shortCode) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this URL?"
    );

    if (!confirmed) return;

    try {
      await api.delete(`/urls/${shortCode}`);
      alert("URL deleted successfully!");
      await fetchDashboard();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to delete URL");
    }
  };

  // Edit destination URL
  const handleEdit = async (url) => {
    const updatedUrl = window.prompt(
      "Enter the new destination URL:",
      url.originalUrl
    );

    if (updatedUrl === null) return;

    if (!updatedUrl.trim()) {
      alert("URL cannot be empty");
      return;
    }

    try {
      await api.patch(`/urls/${url.shortCode}`, {
        originalUrl: updatedUrl.trim(),
      });

      alert("URL updated successfully!");
      await fetchDashboard();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to update URL");
    }
  };

  // Edit expiration date
  const handleEditExpiration = async (url) => {
    const currentExpiry = url.expiresAt
      ? new Date(url.expiresAt).toISOString().slice(0, 16)
      : "";

    const newExpiry = window.prompt(
      "Enter expiry date and time (YYYY-MM-DDTHH:mm). Leave blank for Never:",
      currentExpiry
    );

    if (newExpiry === null) return;

    let expiresAt = null;

    if (newExpiry.trim()) {
      const expiryDate = new Date(newExpiry);

      if (Number.isNaN(expiryDate.getTime())) {
        alert("Invalid expiration date");
        return;
      }

      if (expiryDate <= new Date()) {
        alert("Expiration date must be in the future");
        return;
      }

      expiresAt = expiryDate.toISOString();
    }

    try {
      await api.patch(`/urls/${url.shortCode}`, {
        expiresAt,
      });

      alert("Expiration updated successfully!");
      await fetchDashboard();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to update expiration");
    }
  };

  // Pagination handlers
  const handlePrevious = () => {
    setCurrentPage((prev) => Math.max(prev - 1, 1));
  };

  const handleNext = () => {
    setCurrentPage((prev) => Math.min(prev + 1, totalPages));
  };

  // Loading state
  if (loading) {
    return <h2>Loading dashboard...</h2>;
  }

  // Error state
  if (error) {
    return <p>{error}</p>;
  }

  return (
    <div className="dashboard-container">

      {/* Header */}
      <header>
        <h1>URL Shortener Dashboard</h1>
        <button onClick={handleLogout}>Logout</button>
      </header>

      <hr />

      {/* Dashboard Summary */}
      <section className="stats-container">
        <div className="stat-card">
          <h3>Total URLs</h3>
          <p>{summary?.totalUrls ?? 0}</p>
        </div>

        <div className="stat-card">
          <h3>Total Clicks</h3>
          <p>{summary?.totalClicks ?? 0}</p>
        </div>

        <div className="stat-card">
          <h3>Today's Clicks</h3>
          <p>{summary?.todayClicks ?? 0}</p>
        </div>

        <div className="stat-card">
          <h3>Weekly Clicks</h3>
          <p>{summary?.totalWeeklyClicks ?? 0}</p>
        </div>

        <div className="stat-card">
          <h3>Monthly Clicks</h3>
          <p>{summary?.totalMonthlyClicks ?? 0}</p>
        </div>
      </section>

      {/* Create Short URL */}
      <UrlForm onUrlCreated={fetchDashboard} />

      {/* Top Performing URLs */}
      <TopUrls />

      <hr />

      {/* My URLs */}
      <section className="my-urls-section">
        <h2>My URLs</h2>

        {/* Search */}
        <input
          type="text"
          placeholder="Search by short code or original URL..."
          value={searchTerm}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            setCurrentPage(1);
          }}
          className="url-search-input"
        />

        {urls.length === 0 ? (
          <p>You haven't created any URLs yet.</p>
        ) : filteredUrls.length === 0 ? (
          <p>No matching URLs found.</p>
        ) : (
          <>
            {/* Pagination information */}
            <p>
              Showing {startIndex + 1}–
              {Math.min(startIndex + urlsPerPage, filteredUrls.length)} of{" "}
              {filteredUrls.length} URLs
            </p>

            {/* URL Cards */}
            {currentUrls.map((url) => {
              const shortUrl = `http://localhost:5000/${url.shortCode}`;

              // Determine URL status
              const isExpired =
                url.expiresAt &&
                new Date(url.expiresAt) <= new Date();

              const status = !url.expiresAt
                ? "No Expiry"
                : isExpired
                ? "Expired"
                : "Active";

              return (
                <div key={url._id} className="url-card">

                  {/* URL Status */}
                  <div className="url-status">
                    <strong>Status:</strong>

                    <span
                      className={`status-badge ${
                        status === "Active"
                          ? "status-active"
                          : status === "Expired"
                          ? "status-expired"
                          : "status-no-expiry"
                      }`}
                    >
                      {status}
                    </span>
                  </div>

                  {/* Short URL */}
                  <p>
                    Short URL:{" "}
                    <a
                      href={shortUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {shortUrl}
                    </a>
                  </p>

                  <button onClick={() => handleCopy(shortUrl)}>
                    Copy
                  </button>

                  {/* Original URL */}
                  <p>Original URL: {url.originalUrl}</p>

                  {/* Clicks */}
                  <p>Clicks: {url.clicks}</p>

                  {/* Expiration */}
                  <p>
                    Expires At:{" "}
                    {url.expiresAt
                      ? new Date(url.expiresAt).toLocaleString()
                      : "Never"}
                  </p>

                  {/* URL Actions */}
                  <button onClick={() => handleEdit(url)}>
                    Edit
                  </button>

                  <button onClick={() => handleEditExpiration(url)}>
                    Edit Expiration
                  </button>

                  <button onClick={() => handleDelete(url.shortCode)}>
                    Delete
                  </button>

                  {/* URL Analytics */}
                  <UrlAnalytics shortCode={url.shortCode} />

                  {/* Click Trend Chart */}
                  <UrlTrendChart shortCode={url.shortCode} />

                  <hr />
                </div>
              );
            })}

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="pagination-container">
                <button
                  onClick={handlePrevious}
                  disabled={currentPage === 1}
                >
                  Previous
                </button>

                <span>
                  Page {currentPage} of {totalPages}
                </span>

                <button
                  onClick={handleNext}
                  disabled={currentPage === totalPages}
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

export default Dashboard;
