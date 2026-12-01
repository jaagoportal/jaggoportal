import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

/**
 * Custom Tooltip for Class Attendance Bar Chart
 */
function ClassTooltip({ active, payload, label }) {
  if (active && payload && payload.length) {
    const presentVal = payload.find((p) => p.dataKey === "present")?.value ?? 0;
    const absentVal = payload.find((p) => p.dataKey === "absent")?.value ?? 0;
    const total = presentVal + absentVal;
    const rate = total > 0 ? Math.round((presentVal / total) * 100) : 0;

    return (
      <div className="a1-chart-tooltip">
        <strong className="a1-tooltip-title">{label}</strong>
        <div className="a1-tooltip-row">
          <span className="a1-tooltip-dot" style={{ background: "#0f4d33" }} />
          <span>Present: {presentVal} students</span>
        </div>
        <div className="a1-tooltip-row">
          <span className="a1-tooltip-dot" style={{ background: "#d4a373" }} />
          <span>Absent: {absentVal} students</span>
        </div>
        <div className="a1-tooltip-rate">
          Attendance Rate: <strong>{rate}%</strong>
        </div>
      </div>
    );
  }
  return null;
}

/**
 * Custom Tooltip for Historical Trend Chart
 */
function HistoryTooltip({ active, payload, label, theme = "default" }) {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    const isCinema = theme === "cinema";
    return (
      <div className="a1-chart-tooltip">
        <strong className="a1-tooltip-title">{data.fullDate || label}</strong>
        <div className="a1-tooltip-row">
          <span>Duration: <strong>{data.durationMinutes} min</strong></span>
        </div>
        <div className="a1-tooltip-row">
          <span>
            Status:{" "}
            <strong
              style={{
                color: data.isActive
                  ? isCinema
                    ? "#6ee7b7"
                    : "#0f4d33"
                  : isCinema
                    ? "#e0b85c"
                    : "#596a60",
              }}
            >
              {data.status}
            </strong>
          </span>
        </div>
      </div>
    );
  }
  return null;
}

/**
 * Class-wise Attendance Comparison Chart
 */
export function ClassAttendanceBarChart({ students = [] }) {
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const reducedMotion =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (!students || students.length === 0) {
    return (
      <div className="a1-chart-empty-state">
        <p>No student attendance data recorded for today yet.</p>
      </div>
    );
  }

  // Aggregate by class
  const classMap = {};
  students.forEach((s) => {
    const className = s.class || "General";
    if (!classMap[className]) {
      classMap[className] = { className, present: 0, absent: 0, total: 0 };
    }
    if (s.status === "PRESENT") {
      classMap[className].present += 1;
    } else {
      classMap[className].absent += 1;
    }
    classMap[className].total += 1;
  });

  const chartData = Object.values(classMap).map((item) => ({
    ...item,
    attendanceRate: item.total > 0 ? Math.round((item.present / item.total) * 100) : 0,
  }));

  if (!isMounted) {
    return <div style={{ height: 220 }} className="a1-chart-loading-placeholder" />;
  }

  return (
    <div className="a1-chart-container" style={{ width: "100%", height: 230 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={chartData}
          margin={{ top: 10, right: 15, left: -15, bottom: 5 }}
          barCategoryGap="25%"
        >
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eae3d2" />
          <XAxis
            dataKey="className"
            stroke="#596a60"
            fontSize={12}
            tickLine={false}
            axisLine={{ stroke: "#e3d9c7" }}
          />
          <YAxis
            stroke="#596a60"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
          />
          <Tooltip content={<ClassTooltip />} />
          <Legend
            iconType="circle"
            wrapperStyle={{ paddingTop: 8, fontSize: 12 }}
            formatter={(value) => (value === "present" ? "Present Students" : "Absent Students")}
          />
          <Bar
            dataKey="present"
            fill="#0f4d33"
            radius={[4, 4, 0, 0]}
            name="present"
            isAnimationActive={!reducedMotion}
            animationDuration={720}
            animationEasing="ease-out"
          />
          <Bar
            dataKey="absent"
            fill="#d4a373"
            radius={[4, 4, 0, 0]}
            name="absent"
            isAnimationActive={!reducedMotion}
            animationDuration={720}
            animationEasing="ease-out"
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/**
 * Historical Sessions Trend Line Chart
 */
export function HistoricalTrendLineChart({ sessions = [], theme = "default" }) {
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const reducedMotion =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const isCinema = theme === "cinema";
  const gridStroke = isCinema ? "rgba(200, 155, 60, 0.14)" : "#eae3d2";
  const tickColor = isCinema ? "rgba(250, 247, 242, 0.65)" : "#596a60";
  const axisLineColor = isCinema ? "rgba(200, 155, 60, 0.25)" : "#e3d9c7";
  const lineColor = isCinema ? "#c89b3c" : "#0f4d33";
  const dotFill = isCinema ? "#faf7f2" : "#c89b3c";
  const dotStroke = isCinema ? "#c89b3c" : "#0f4d33";
  const activeDotFill = isCinema ? "#e0b85c" : "#0f4d33";

  if (!sessions || sessions.length === 0) {
    return (
      <div className="a1-chart-empty-state">
        <p>No past attendance sessions recorded in the history log.</p>
      </div>
    );
  }

  // Take the last 10 sessions in chronological order
  const sorted = [...sessions].reverse().slice(-10);
  const chartData = sorted.map((s, index) => {
    const d = new Date(s.session_date);
    const label = !isNaN(d.getTime())
      ? `${d.getMonth() + 1}/${d.getDate()}`
      : `Session ${index + 1}`;

    let durationMinutes = 10;
    if (s.started_at && s.ended_at) {
      const start = new Date(s.started_at).getTime();
      const end = new Date(s.ended_at).getTime();
      const diffMin = Math.round((end - start) / 60000);
      if (diffMin > 0 && diffMin <= 60) durationMinutes = diffMin;
    }

    return {
      name: label,
      fullDate: s.session_date,
      durationMinutes,
      status: s.is_active ? "Active" : s.has_expired ? "Expired (10m window)" : "Closed",
      isActive: s.is_active,
    };
  });

  if (!isMounted) {
    return <div style={{ height: 200 }} className="a1-chart-loading-placeholder" />;
  }

  return (
    <div className="a1-chart-container" style={{ width: "100%", height: 215 }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={chartData}
          margin={{ top: 14, right: 22, left: -12, bottom: 6 }}
        >
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
          <XAxis
            dataKey="name"
            stroke={tickColor}
            tick={{ fill: tickColor, fontSize: 12 }}
            tickLine={false}
            axisLine={{ stroke: axisLineColor }}
            padding={{ left: 18, right: 18 }}
          />
          <YAxis
            stroke={tickColor}
            tick={{ fill: tickColor, fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            domain={[0, 15]}
            allowDecimals={false}
            unit="m"
          />
          <Tooltip content={<HistoryTooltip theme={theme} />} />
          <Line
            type="monotone"
            dataKey="durationMinutes"
            stroke={lineColor}
            strokeWidth={isCinema ? 2.75 : 2.5}
            dot={({ cx, cy, index }) =>
              typeof cx === "number" && typeof cy === "number" ? (
                <circle
                  key={`dot-${index}`}
                  cx={cx}
                  cy={cy}
                  r={isCinema ? 4.5 : 4}
                  fill={dotFill}
                  stroke={dotStroke}
                  strokeWidth={1.75}
                />
              ) : null
            }
            activeDot={{ r: 6.5, fill: activeDotFill, stroke: "#faf7f2", strokeWidth: 2 }}
            name="Session Duration"
            isAnimationActive={!reducedMotion}
            animationDuration={620}
            animationEasing="ease-out"
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
