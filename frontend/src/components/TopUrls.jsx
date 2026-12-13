import { useEffect, useState } from "react";
import api from "../services/api";

function TopUrls() {
  const [topUrls, setTopUrls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchTopUrls = async () => {
      try {
        const response = await api.get("/urls/top-performing");

        setTopUrls(response.data.topUrls || []);
      } catch (err) {
        setError(
          err.response?.data?.message || "Failed to load top-performing URLs",
        );
      } finally {
        setLoading(false);
      }
    };

    fetchTopUrls();
  }, []);

  if (loading) return <p>Loading top URLs...</p>;

  if (error) return <p>{error}</p>;

  return (
    <section>
      <h2>Top Performing URLs</h2>

      {topUrls.length === 0 ? (
        <p>No URL performance data available.</p>
      ) : (
        topUrls.map((url, index) => (
          <div key={url._id}>
            <h3>#{index + 1}</h3>
            <p>Short Code: {url.shortCode}</p>
            <p>Original URL: {url.originalUrl}</p>
            <p>Total Clicks: {url.clicks}</p>
            <hr />
          </div>
        ))
      )}
    </section>
  );
}

export default TopUrls;
