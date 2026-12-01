import { useEffect, useState, useMemo } from "react";
import { PageHead, Badge } from "./Admin2Layout";
import API from "../services/api";
import "./Admin2.css";
import {
  Users,
  Calendar,
  CheckCircle2,
  XCircle,
  Clock,
  BookOpen,
  Search,
  Plus,
  Send,
  FileText,
  Paperclip,
  AlertCircle,
  HelpCircle,
  ShieldAlert,
  UserCheck,
} from "lucide-react";

/* "Registered Volunteers" dashboard:
     - Registered tab  -> GET /admin2/volunteers/
     - Assigned tab    -> GET /admin2/assignments/today/?scope=tomorrow
     - Assign Module   -> POST /admin2/assignments/send/ (multipart)
   Admin 2 assigns volunteers a day ahead: the "Assigned" tab and the
   assignment itself both target TOMORROW, so today's Assign action is
   for tomorrow's duty. */

const CLASS_CHOICES = [
  { value: "ClassA", label: "Group A (LKG & UKG)" },
  { value: "ClassB", label: "Group B (Classes 1 - 3)" },
  { value: "ClassC", label: "Group C (Classes 4 - 6)" },
  { value: "ClassD", label: "Group D (Classes 7 - 8)" },
  { value: "ClassE", label: "Group E (Classes 9 - 10)" },
];

const RAW_GROUP_TO_LABEL = {
  ClassA: "Group A",
  ClassB: "Group B",
  ClassC: "Group C",
  ClassD: "Group D",
  ClassE: "Group E",
};

const TASK_CHOICES = [
  { value: "TEACHING", label: "Teaching Duty", desc: "Live classroom or lecture session" },
  { value: "CHECKING", label: "Homework Checking", desc: "Evaluate student homework & worksheets" },
  { value: "INVIGILATOR", label: "Exam Invigilator", desc: "Supervise student testing" },
];

const weekdayOfIsoDate = (isoDate) => {
  if (!isoDate) return "";
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    weekday: "long",
    timeZone: "UTC",
  });
};

export default function Admin2Roster() {
  const [tab, setTab] = useState("registered");
  const [volunteers, setVolunteers] = useState([]);
  const [tomorrowAssignments, setTomorrowAssignments] = useState([]);
  const [tomorrowWeekday, setTomorrowWeekday] = useState("");
  const [tomorrowDate, setTomorrowDate] = useState("");
  const [availableModules, setAvailableModules] = useState([]);
  const [selectedModuleIds, setSelectedModuleIds] = useState([]);
  const [showCheckingModules, setShowCheckingModules] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Filters
  const [search, setSearch] = useState("");
  const [filterSubject, setFilterSubject] = useState("");

  const [pickerOpen, setPickerOpen] = useState(false);
  const [modalVolunteer, setModalVolunteer] = useState(null);
  const [form, setForm] = useState({
    assigned_class: "",
    task: "TEACHING",
    instruction: "",
    attachment: null,
    homework: "",
    homeworkFile: null,
  });
  const [msg, setMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [volRes, assignRes, modulesRes] = await Promise.all([
        API.get("/admin2/volunteers/"),
        API.get("/admin2/assignments/today/?scope=tomorrow"),
        API.get("/admin2/modules/"),
      ]);
      setVolunteers(volRes.data.volunteers || []);
      setTomorrowAssignments(assignRes.data.assignments || []);
      setTomorrowDate(assignRes.data.date || "");
      setTomorrowWeekday(weekdayOfIsoDate(assignRes.data.date));
      setAvailableModules(modulesRes.data.modules || []);
    } catch (err) {
      setError(err?.response?.data?.detail || "Unable to load roster data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const assignedVolunteerIds = useMemo(
    () => new Set(tomorrowAssignments.map((a) => a.volunteer)),
    [tomorrowAssignments]
  );

  const free = useMemo(() => {
    if (tomorrowWeekday === "Sunday") return [];
    return volunteers.filter(
      (v) =>
        !assignedVolunteerIds.has(v.id) &&
        v.status !== "REMOVED" &&
        (v.free_days || []).includes(tomorrowWeekday)
    );
  }, [volunteers, assignedVolunteerIds, tomorrowWeekday]);

  const allSubjects = useMemo(() => {
    const set = new Set();
    volunteers.forEach((v) => {
      if (v.subject_name) set.add(v.subject_name);
    });
    return Array.from(set).sort();
  }, [volunteers]);

  const filteredVolunteers = useMemo(() => {
    const q = search.toLowerCase().trim();
    return volunteers.filter((v) => {
      const matchesSearch =
        !q ||
        (v.name && v.name.toLowerCase().includes(q)) ||
        (v.user_id && String(v.user_id).toLowerCase().includes(q)) ||
        (v.subject_name && v.subject_name.toLowerCase().includes(q));
      const matchesSubject = !filterSubject || v.subject_name === filterSubject;
      return matchesSearch && matchesSubject;
    });
  }, [volunteers, search, filterSubject]);

  const openModal = (volunteer) => {
    setModalVolunteer(volunteer);
    setMsg("");
    setSelectedModuleIds([]);
    setShowCheckingModules(false);
    setForm({
      assigned_class: "",
      task: "TEACHING",
      instruction: "",
      attachment: null,
      homework: "",
      homeworkFile: null,
    });
    setPickerOpen(false);
  };

  const toggleModule = (id) => {
    setSelectedModuleIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const submitAssignment = async (e) => {
    e.preventDefault();
    if (!form.assigned_class || !form.instruction.trim()) {
      setMsg("Please select a target class group and describe teaching instructions.");
      return;
    }
    setSubmitting(true);
    setMsg("");
    try {
      const body = new FormData();
      body.append("volunteer", modalVolunteer.id);
      body.append("assigned_class", form.assigned_class);
      body.append("task", form.task);
      body.append("instruction", form.instruction.trim());
      if (form.attachment) body.append("attachment", form.attachment);
      if (form.homeworkFile) body.append("homework_attachment", form.homeworkFile);

      // Checking volunteers must not receive teaching modules unless explicitly selected
      selectedModuleIds.forEach((id) => {
        body.append("module_ids", id);
      });

      await API.post("/admin2/assignments/send/", body, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      setModalVolunteer(null);
      await load();
      setTab("assigned");
    } catch (err) {
      const data = err?.response?.data;
      const detail =
        data?.detail || data?.volunteer?.[0] || (Array.isArray(data) ? data[0] : null);
      setMsg(detail || "Unable to dispatch assignment email.");
    } finally {
      setSubmitting(false);
    }
  };

  const assignmentCoveragePercent = free.length + tomorrowAssignments.length > 0
    ? Math.round((tomorrowAssignments.length / (free.length + tomorrowAssignments.length)) * 100)
    : 0;

  return (
    <>
      <PageHead
        title="Faculty Roster & Tomorrow's Assignments"
        subtitle="Manage registered volunteers and dispatch next-day teaching and checking assignments"
      />

      {/* KPI Summary Strip */}
      <div className="a2-overview-kpi-grid" style={{ marginBottom: 20 }}>
        <article className="a2-card white a2-stat-card">
          <div className="a2-stat-header">
            <span className="a2-stat-label">Registered Faculty</span>
            <div className="a2-stat-icon-wrap green">
              <Users className="h-4 w-4 text-emerald-800" />
            </div>
          </div>
          <strong className="a2-stat-value">{volunteers.length}</strong>
          <span className="a2-stat-caption">Total active & listed faculty</span>
        </article>

        <article className="a2-card white a2-stat-card">
          <div className="a2-stat-header">
            <span className="a2-stat-label">Tomorrow's Duty Day</span>
            <div className="a2-stat-icon-wrap gold">
              <Calendar className="h-4 w-4 text-amber-800" />
            </div>
          </div>
          <strong className="a2-stat-value">
            {tomorrowWeekday || "Next Day"}
          </strong>
          <span className="a2-stat-caption">
            {tomorrowDate ? `Scheduled date: ${tomorrowDate}` : "Calendar target"}
          </span>
        </article>

        <article className="a2-card white a2-stat-card">
          <div className="a2-stat-header">
            <span className="a2-stat-label">Available for Tomorrow</span>
            <div className="a2-stat-icon-wrap violet">
              <UserCheck className="h-4 w-4 text-teal-800" />
            </div>
          </div>
          <strong className="a2-stat-value a2-green-num">
            {tomorrowWeekday === "Sunday" ? "0 (Sunday)" : free.length}
          </strong>
          <span className="a2-stat-caption">
            {tomorrowWeekday === "Sunday"
              ? "No scheduled classes on Sunday"
              : "Free on weekday & not yet assigned"}
          </span>
        </article>

        <article className="a2-card white a2-stat-card">
          <div className="a2-stat-header">
            <span className="a2-stat-label">Assigned Tomorrow</span>
            <div className="a2-stat-icon-wrap green">
              <Send className="h-4 w-4 text-emerald-800" />
            </div>
          </div>
          <strong className="a2-stat-value text-emerald-700">
            {tomorrowAssignments.length}
          </strong>
          <span className="a2-stat-caption">
            {assignmentCoveragePercent}% of available faculty assigned
          </span>
        </article>
      </div>

      {/* Navigation Tabs */}
      <div className="a2-tabs" role="tablist" style={{ marginBottom: 16 }}>
        <button
          type="button"
          className={`a2-tab ${tab === "registered" ? "active" : ""}`}
          onClick={() => setTab("registered")}
        >
          Registered Faculty Roster
          <span className="a2-tab-badge">{volunteers.length}</span>
        </button>
        <button
          type="button"
          className={`a2-tab ${tab === "assigned" ? "active" : ""}`}
          onClick={() => setTab("assigned")}
        >
          Tomorrow's Duty Assignments
          <span className="a2-tab-badge">{tomorrowAssignments.length}</span>
        </button>
      </div>

      {error && <p className="a2-note" style={{ color: "#b3261e" }}>{error}</p>}

      {/* Quick Assign Drawer for Tomorrow */}
      {tab === "assigned" && (
        <section className="a2-panel" style={{ marginBottom: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
            <div>
              <h3 style={{ margin: "0 0 4px", fontSize: "1.05rem", color: "var(--a2-ink-strong)" }}>
                Duty Planning for {tomorrowWeekday || "Tomorrow"}
              </h3>
              <p style={{ margin: 0, fontSize: "0.85em", color: "var(--a2-muted)" }}>
                {free.length} volunteer(s) are free and available to be assigned duty.
              </p>
            </div>
            <button
              type="button"
              className="a2-button small"
              onClick={() => setPickerOpen((v) => !v)}
            >
              {pickerOpen ? "− Close Available Faculty" : "+ Assign Volunteer to Tomorrow"}
            </button>
          </div>

          {pickerOpen && (
            <div style={{ marginTop: 16, borderTop: "1px solid var(--a2-line)", paddingTop: 16 }}>
              {tomorrowWeekday === "Sunday" ? (
                <div className="a2-note">
                  Tomorrow is Sunday. Jaago Portal operates no scheduled regular classes on Sundays.
                </div>
              ) : free.length === 0 ? (
                <p className="a2-empty">
                  All volunteers free on {tomorrowWeekday} are already assigned, or no volunteers have marked {tomorrowWeekday} as a free day.
                </p>
              ) : (
                <div>
                  <span style={{ fontSize: "0.85em", fontWeight: 600, color: "var(--a2-ink)" }}>
                    Select an available volunteer to configure their class, task, and modules:
                  </span>
                  <div className="a2-free-volunteers-grid" style={{ marginTop: 10 }}>
                    {free.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        className="a2-free-volunteer-btn"
                        onClick={() => openModal(v)}
                      >
                        <div className="a2-free-avatar">
                          {(v.name || "V").slice(0, 2).toUpperCase()}
                        </div>
                        <div style={{ textAlign: "left", flex: 1, minWidth: 0 }}>
                          <strong style={{ display: "block", color: "var(--a2-ink-strong)", fontSize: "0.9em" }}>
                            {v.name}
                          </strong>
                          <span style={{ fontSize: "0.75em", color: "var(--a2-muted)" }}>
                            #{v.user_id} · {v.subject_name || "General"}
                          </span>
                        </div>
                        <span className="a2-assign-tag">+ Assign</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Main Content Panels */}
      {!loading && (
        <section className="a2-panel">
          {tab === "registered" ? (
            <>
              {/* Filter Row for Registered Roster */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 12,
                  marginBottom: 16,
                }}
              >
                <div style={{ position: "relative", flex: "1 1 260px" }}>
                  <input
                    type="text"
                    placeholder="Search by faculty name, user ID, or subject…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    style={{ width: "100%", paddingLeft: 32 }}
                  />
                  <Search
                    className="h-4 w-4"
                    style={{
                      position: "absolute",
                      left: 10,
                      top: "50%",
                      transform: "translateY(-50%)",
                      color: "var(--a2-muted)",
                    }}
                  />
                </div>

                <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                  <select
                    value={filterSubject}
                    onChange={(e) => setFilterSubject(e.target.value)}
                    style={{ minWidth: 160 }}
                  >
                    <option value="">All Subjects ({allSubjects.length})</option>
                    {allSubjects.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="a2-table-wrap">
                <table className="a2-table">
                  <thead>
                    <tr>
                      <th style={{ width: 44 }}>#</th>
                      <th>Faculty Member</th>
                      <th>Subject Specialty</th>
                      <th>Weekly Schedule</th>
                      <th>Tomorrow's Availability</th>
                      <th>Status</th>
                      <th style={{ textAlign: "right" }}>Duty Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredVolunteers.map((v, i) => {
                      const isFreeTomorrow = (v.free_days || []).includes(tomorrowWeekday);
                      const isAlreadyAssigned = assignedVolunteerIds.has(v.id);
                      const isRemoved = v.status === "REMOVED";

                      return (
                        <tr key={v.id}>
                          <td style={{ color: "var(--a2-muted)", fontSize: "0.85em" }}>{i + 1}</td>
                          <td>
                            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                              <div className="a2-vol-avatar-small">
                                {(v.name || "V").slice(0, 2).toUpperCase()}
                              </div>
                              <div>
                                <strong style={{ color: "var(--a2-ink-strong)" }}>{v.name}</strong>
                                <span className="a2-user-id-sub">#{v.user_id}</span>
                              </div>
                            </div>
                          </td>
                          <td>
                            <span className="a2-subject-badge">{v.subject_name || "General"}</span>
                          </td>
                          <td>
                            <div className="a2-schedule-mini-pills">
                              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((dayShort, idx) => {
                                const fullDays = [
                                  "Monday",
                                  "Tuesday",
                                  "Wednesday",
                                  "Thursday",
                                  "Friday",
                                  "Saturday",
                                ];
                                const fullDay = fullDays[idx];
                                const isAvailable = (v.free_days || []).includes(fullDay);
                                const isTomorrow = tomorrowWeekday === fullDay;

                                return (
                                  <span
                                    key={dayShort}
                                    title={`${fullDay}: ${isAvailable ? "Free" : "Busy"}`}
                                    className={`a2-mini-day-pill ${isAvailable ? "on" : "off"} ${isTomorrow ? "target" : ""}`}
                                  >
                                    {dayShort[0]}
                                  </span>
                                );
                              })}
                            </div>
                          </td>
                          <td>
                            {isAlreadyAssigned ? (
                              <span className="a2-status-chip assigned">
                                <CheckCircle2 className="h-3 w-3 inline mr-1" /> Assigned
                              </span>
                            ) : isFreeTomorrow && !isRemoved ? (
                              <span className="a2-status-chip free">
                                Free on {tomorrowWeekday}
                              </span>
                            ) : (
                              <span className="a2-status-chip busy">
                                Unavailable
                              </span>
                            )}
                          </td>
                          <td>
                            <Badge
                              tone={
                                v.status === "REMOVED"
                                  ? "red"
                                  : v.status === "CAUTION"
                                    ? "gold"
                                    : "green"
                              }
                            >
                              {v.status}
                            </Badge>
                          </td>
                          <td style={{ textAlign: "right" }}>
                            {isFreeTomorrow && !isAlreadyAssigned && !isRemoved ? (
                              <button
                                type="button"
                                className="a2-button small"
                                onClick={() => openModal(v)}
                              >
                                <Plus className="h-3.5 w-3.5 inline mr-1" /> Assign Duty
                              </button>
                            ) : (
                              <span style={{ fontSize: "0.8em", color: "var(--a2-muted)" }}>
                                {isAlreadyAssigned ? "Assigned" : "—"}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {filteredVolunteers.length === 0 && (
                <p className="a2-empty">No faculty members match your filter criteria.</p>
              )}
            </>
          ) : (
            <>
              {/* Assigned Volunteers Table */}
              <div className="a2-table-wrap">
                <table className="a2-table">
                  <thead>
                    <tr>
                      <th>Volunteer Faculty</th>
                      <th>Class Cohort</th>
                      <th>Role / Task</th>
                      <th>Instruction & Materials</th>
                      <th>Email Dispatch</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tomorrowAssignments.map((a) => (
                      <tr key={a.id}>
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                            <div className="a2-vol-avatar-small">
                              {(a.volunteer_name || "V").slice(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <strong style={{ color: "var(--a2-ink-strong)" }}>
                                {a.volunteer_name}
                              </strong>
                              <span className="a2-user-id-sub">#{a.volunteer_user_id}</span>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="a2-group-badge">
                            {RAW_GROUP_TO_LABEL[a.assigned_class] ||
                              a.assigned_class_display ||
                              a.assigned_class}
                          </span>
                        </td>
                        <td>
                          <span className={`a2-task-pill ${a.task === "CHECKING" ? "checking" : "teaching"}`}>
                            {a.task_display || a.task}
                          </span>
                        </td>
                        <td>
                          <div className="a2-instruction-cell">{a.instruction || "—"}</div>
                          {a.modules && a.modules.length > 0 && (
                            <div style={{ marginTop: 4, display: "flex", flexWrap: "wrap", gap: 4 }}>
                              {a.modules.map((m) => (
                                <span key={m.id} className="a2-module-attach-chip">
                                  <FileText className="h-3 w-3 inline mr-1" />
                                  {m.title}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td>
                          <Badge
                            tone={
                              a.email_status === "SENT"
                                ? "green"
                                : a.email_status === "FAILED"
                                  ? "red"
                                  : ""
                            }
                          >
                            {a.email_status === "SENT" ? (
                              <><CheckCircle2 className="h-3 w-3 inline mr-1" /> Sent</>
                            ) : a.email_status === "FAILED" ? (
                              <><XCircle className="h-3 w-3 inline mr-1" /> Failed</>
                            ) : (
                              a.email_status
                            )}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {tomorrowAssignments.length === 0 && (
                <div className="a2-empty-state-box">
                  <Calendar className="h-10 w-10 text-stone-400 mb-2" />
                  <h4 style={{ margin: "0 0 6px", color: "var(--a2-ink-strong)" }}>
                    No Assignments Dispatched for Tomorrow
                  </h4>
                  <p style={{ margin: "0 0 16px", color: "var(--a2-muted)", fontSize: "0.9em" }}>
                    Use the "+ Assign Volunteer" action above to prepare tomorrow's teaching and checking duties.
                  </p>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* Assignment Modal Dialog */}
      {modalVolunteer && (
        <div className="a2-modal-overlay" role="dialog" aria-modal="true">
          <div className="a2-modal" style={{ maxWidth: 640 }}>
            <div className="a2-modal-head">
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div className="a2-vol-avatar-small" style={{ width: 34, height: 34 }}>
                  {(modalVolunteer.name || "V").slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: "1.1rem" }}>
                    Assign Duty — {modalVolunteer.name}
                  </h3>
                  <span style={{ fontSize: "0.8em", color: "var(--a2-muted)" }}>
                    Target: Tomorrow ({tomorrowWeekday}) · Specialty: {modalVolunteer.subject_name || "General"}
                  </span>
                </div>
              </div>
              <button
                type="button"
                className="a2-overview-close"
                onClick={() => setModalVolunteer(null)}
              >
                ×
              </button>
            </div>

            <form className="a2-modal-body" onSubmit={submitAssignment}>
              <div className="a2-grid a2-two-col" style={{ gap: 12 }}>
                <label>
                  Target Class Group *
                  <select
                    required
                    value={form.assigned_class}
                    onChange={(e) => setForm({ ...form, assigned_class: e.target.value })}
                  >
                    <option value="">Select Class Group</option>
                    {CLASS_CHOICES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Assigned Duty / Task *
                  <select
                    value={form.task}
                    onChange={(e) => {
                      const newTask = e.target.value;
                      setForm({ ...form, task: newTask });
                      if (newTask === "CHECKING") {
                        setSelectedModuleIds([]);
                        setShowCheckingModules(false);
                      }
                    }}
                  >
                    {TASK_CHOICES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Module Library Selection for TEACHING */}
              {form.task === "TEACHING" && (
                <div className="a2-module-library-selector" style={{ margin: "10px 0" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                    <span style={{ fontSize: "0.85em", fontWeight: 700, color: "var(--a2-ink-strong)" }}>
                      Attach Modules from Library (Sent in Email)
                    </span>
                    <span style={{ fontSize: "0.75em", color: "var(--a2-muted)" }}>
                      {selectedModuleIds.length} selected
                    </span>
                  </div>

                  {availableModules.length === 0 ? (
                    <p style={{ fontSize: "0.82em", color: "var(--a2-muted)", margin: "4px 0" }}>
                      No modules in library yet. Use the Module Library tab to upload reusable materials.
                    </p>
                  ) : (
                    <div className="a2-module-selector-box">
                      {availableModules
                        .sort((a, b) => {
                          const aMatches = a.target_class === form.assigned_class ? -1 : 1;
                          const bMatches = b.target_class === form.assigned_class ? -1 : 1;
                          return aMatches - bMatches;
                        })
                        .map((mod) => {
                          const isSelected = selectedModuleIds.includes(mod.id);
                          const matchesClass = mod.target_class && mod.target_class === form.assigned_class;
                          return (
                            <label
                              key={mod.id}
                              className={`a2-module-selector-item ${isSelected ? "selected" : ""}`}
                            >
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => toggleModule(mod.id)}
                              />
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <strong style={{ color: "var(--a2-green)" }}>{mod.title}</strong>
                                <span style={{ marginLeft: 6, fontSize: "0.8em", color: "var(--a2-muted)" }}>
                                  ({mod.filename})
                                </span>
                                {matchesClass && (
                                  <span className="a2-class-match-pill">Class Match</span>
                                )}
                              </div>
                            </label>
                          );
                        })}
                    </div>
                  )}
                </div>
              )}

              {/* Checking Task: Module Safeguard */}
              {form.task === "CHECKING" && (
                <div style={{ margin: "10px 0" }}>
                  <div className="a2-caution-notice-box" style={{ padding: "8px 12px" }}>
                    <ShieldAlert className="h-4 w-4 text-amber-600 shrink-0 inline mr-1" />
                    <span style={{ fontSize: "0.85em", color: "#92400e" }}>
                      Checking volunteers do not receive teaching modules by default.
                    </span>
                  </div>
                  {!showCheckingModules ? (
                    <button
                      type="button"
                      className="a2-button small secondary"
                      onClick={() => setShowCheckingModules(true)}
                      style={{ fontSize: "0.8em", padding: "4px 10px", marginTop: 6 }}
                    >
                      + Attach checking guidelines from library (optional)
                    </button>
                  ) : (
                    <div className="a2-module-selector-box" style={{ marginTop: 8 }}>
                      {availableModules.map((mod) => {
                        const isSelected = selectedModuleIds.includes(mod.id);
                        return (
                          <label
                            key={mod.id}
                            className={`a2-module-selector-item ${isSelected ? "selected" : ""}`}
                          >
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleModule(mod.id)}
                            />
                            <span style={{ color: "var(--a2-green)", fontWeight: 600 }}>{mod.title}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <label>
                Teaching Instructions & Assignment Brief *
                <textarea
                  rows={3}
                  required
                  placeholder="Describe the lessons, syllabus coverage, or homework checking scope for this volunteer…"
                  value={form.instruction}
                  onChange={(e) => setForm({ ...form, instruction: e.target.value })}
                />
              </label>

              <div className="a2-grid a2-two-col" style={{ gap: 12 }}>
                <label>
                  <Paperclip className="h-3.5 w-3.5 inline mr-1 text-emerald-700" />
                  Ad-hoc File (Optional Document)
                  <input
                    type="file"
                    onChange={(e) => setForm({ ...form, attachment: e.target.files?.[0] || null })}
                  />
                </label>

                <label>
                  <BookOpen className="h-3.5 w-3.5 inline mr-1 text-emerald-700" />
                  Homework Worksheet (Optional)
                  <input
                    type="file"
                    onChange={(e) => setForm({ ...form, homeworkFile: e.target.files?.[0] || null })}
                  />
                </label>
              </div>

              <label>
                Volunteer Destination Email
                <input type="email" readOnly value={modalVolunteer.email || "No email registered"} />
              </label>

              {msg && (
                <div className="a2-note" style={{ color: "#b3261e", margin: "4px 0" }}>
                  {msg}
                </div>
              )}

              <div className="a2-modal-actions">
                <button
                  type="button"
                  className="a2-button small secondary"
                  onClick={() => setModalVolunteer(null)}
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button type="submit" className="a2-button small" disabled={submitting}>
                  <Send className="h-3.5 w-3.5 inline mr-1" />
                  {submitting ? "Dispatching Email…" : "Confirm & Send Email"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
