import { useEffect, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";

import api from "../services/api";

function UrlTrendChart({ shortCode }) {
  const [period, setPeriod] = useState("daily");
  const [chartData, setChartData] = useState([]);
  const [totalClicks, setTotalClicks] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchChartData = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await api.get(
          `/urls/${shortCode}/${period}-analytics`,
        );

        const data = response.data;

        setChartData(data[`${period}Clicks`] || []);

        const totalKey = `total${period.charAt(0).toUpperCase() + period.slice(1)}Clicks`;

        setTotalClicks(data[totalKey] || 0);
      } catch (err) {
        setError(err.response?.data?.message || "Failed to load chart data");
      } finally {
        setLoading(false);
      }
    };

    fetchChartData();
  }, [shortCode, period]);

  const periods = ["daily", "weekly", "monthly"];

  return (
    <div
      style={{
        background: "#ffffff",
        color: "#1e293b",
        padding: "24px",
        borderRadius: "14px",
        margin: "24px auto",
        maxWidth: "850px",
        width: "calc(100% - 32px)",
        boxSizing: "border-box",
        boxShadow: "0 4px 18px rgba(15, 23, 42, 0.08)",
        textAlign: "left",
      }}
    >
      <h3 style={{ marginTop: 0, color: "#0f172a" }}>Click Statistics</h3>

      <div style={{ display: "flex", gap: "10px", marginBottom: "22px" }}>
        {periods.map((item) => (
          <button
            key={item}
            onClick={() => setPeriod(item)}
            style={{
              background: period === item ? "#2563eb" : "#eff6ff",
              color: period === item ? "#ffffff" : "#2563eb",
              border: "none",
              borderRadius: "7px",
              padding: "9px 18px",
              cursor: "pointer",
              fontWeight: "600",
              textTransform: "capitalize",
            }}
          >
            {item}
          </button>
        ))}
      </div>

      <div
        style={{
          background: "#f8fafc",
          borderRadius: "10px",
          padding: "16px",
          marginBottom: "20px",
        }}
      >
        <p style={{ margin: 0, color: "#64748b", fontSize: "14px" }}>
          Total {period} clicks
        </p>

        <h2 style={{ margin: "6px 0 0", color: "#2563eb" }}>{totalClicks}</h2>
      </div>

      {loading && <p>Loading chart...</p>}

      {error && <p style={{ color: "#dc2626" }}>{error}</p>}

      {!loading &&
        !error &&
        (chartData.length === 0 ? (
          <p style={{ color: "#64748b" }}>
            No click data available for this period.
          </p>
        ) : (
          <div style={{ width: "100%", height: "300px", minWidth: 0 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{
                  top: 10,
                  right: 20,
                  left: 0,
                  bottom: 10,
                }}
                barCategoryGap="35%"
              >
                <CartesianGrid
                  stroke="#e2e8f0"
                  strokeDasharray="4 4"
                  vertical={false}
                />

                <XAxis
                  dataKey="_id"
                  tick={{ fill: "#64748b", fontSize: 12 }}
                  axisLine={{ stroke: "#cbd5e1" }}
                  tickLine={false}
                />

                <YAxis
                  allowDecimals={false}
                  tick={{ fill: "#64748b", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  width={35}
                />

                <Tooltip
                  contentStyle={{
                    background: "#ffffff",
                    border: "1px solid #e2e8f0",
                    borderRadius: "8px",
                    color: "#1e293b",
                    boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
                  }}
                  cursor={{ fill: "#eff6ff" }}
                />

                <Bar
                  dataKey="clicks"
                  name="Clicks"
                  fill="#2563eb"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={55}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ))}
    </div>
  );
}

export default UrlTrendChart;
