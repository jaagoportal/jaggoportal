import { useEffect, useState, useMemo } from "react";
import { Badge, PageHead } from "./Admin2Layout";
import API from "../services/api";
import "./Admin2.css";
import {
  Download,
  FileText,
  Plus,
  Search,
  Trash2,
  Upload,
  HardDrive,
  FileSpreadsheet,
  FileCheck,
  File,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Layers,
} from "lucide-react";

const CLASS_CHOICES = [
  { value: "", label: "All Groups / General" },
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

const ALLOWED_EXTENSIONS = [
  ".pdf",
  ".doc",
  ".docx",
  ".ppt",
  ".pptx",
  ".xls",
  ".xlsx",
  ".txt",
  ".png",
  ".jpg",
  ".jpeg",
];
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

function formatBytes(bytes) {
  if (!bytes || bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
}

function getFileIcon(filename) {
  if (!filename) return <FileText className="h-5 w-5 text-emerald-700 shrink-0" />;
  const ext = filename.slice(filename.lastIndexOf(".")).toLowerCase();
  if (ext === ".pdf") {
    return <FileText className="h-5 w-5 text-rose-600 shrink-0" />;
  }
  if (ext.startsWith(".doc")) {
    return <FileText className="h-5 w-5 text-blue-600 shrink-0" />;
  }
  if (ext.startsWith(".xls")) {
    return <FileSpreadsheet className="h-5 w-5 text-emerald-600 shrink-0" />;
  }
  if (ext.startsWith(".ppt")) {
    return <File className="h-5 w-5 text-amber-600 shrink-0" />;
  }
  if ([".png", ".jpg", ".jpeg"].includes(ext)) {
    return <ImageIcon className="h-5 w-5 text-violet-600 shrink-0" />;
  }
  return <FileText className="h-5 w-5 text-emerald-700 shrink-0" />;
}

export default function Admin2Modules() {
  const [modules, setModules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filterClass, setFilterClass] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [downloadingId, setDownloadingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const [form, setForm] = useState({
    title: "",
    description: "",
    target_class: "",
    file: null,
  });

  const loadModules = async () => {
    setLoading(true);
    setError("");
    try {
      const params = {};
      if (filterClass) params.target_class = filterClass;
      if (search.trim()) params.search = search.trim();

      const response = await API.get("/admin2/modules/", { params });
      setModules(response.data.modules || []);
    } catch (err) {
      setError(err?.response?.data?.detail || "Unable to load assignment module library.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadModules();
  }, [filterClass]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadModules();
  };

  const openUploadModal = () => {
    setForm({
      title: "",
      description: "",
      target_class: "",
      file: null,
    });
    setUploadError("");
    setModalOpen(true);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0] || null;
    if (!file) {
      setForm((f) => ({ ...f, file: null }));
      return;
    }

    const name = file.name.toLowerCase();
    const hasValidExt = ALLOWED_EXTENSIONS.some((ext) => name.endsWith(ext));
    if (!hasValidExt) {
      setUploadError(
        "Unsupported file type. Allowed formats: PDF, DOC, DOCX, PPT, PPTX, XLS, XLSX, TXT, PNG, JPG."
      );
      e.target.value = "";
      setForm((f) => ({ ...f, file: null }));
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setUploadError(
        `File size (${(file.size / (1024 * 1024)).toFixed(1)} MB) exceeds the 10 MB system limit.`
      );
      e.target.value = "";
      setForm((f) => ({ ...f, file: null }));
      return;
    }

    setUploadError("");
    setForm((f) => ({
      ...f,
      file,
      title: f.title.trim() ? f.title : file.name.replace(/\.[^/.]+$/, ""),
    }));
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      setUploadError("Please provide a module title.");
      return;
    }
    if (!form.file) {
      setUploadError("Please select a document or module file to upload.");
      return;
    }

    setSubmitting(true);
    setUploadError("");

    try {
      const data = new FormData();
      data.append("title", form.title.trim());
      if (form.description.trim()) data.append("description", form.description.trim());
      if (form.target_class) data.append("target_class", form.target_class);
      data.append("file", form.file);

      await API.post("/admin2/modules/", data, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      setModalOpen(false);
      await loadModules();
    } catch (err) {
      const data = err?.response?.data;
      const detail =
        data?.detail ||
        data?.file?.[0] ||
        data?.title?.[0] ||
        "Failed to upload module. Please check file format and size.";
      setUploadError(detail);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownload = async (module) => {
    setDownloadingId(module.id);
    try {
      const response = await API.get(`/admin2/modules/${module.id}/download/`, {
        responseType: "blob",
      });

      const blob = new Blob([response.data]);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = module.filename || `module_${module.id}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      alert("Unable to download module file. Please verify permissions or try again.");
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDelete = async (id, title) => {
    if (!window.confirm(`Are you sure you want to remove "${title}" from the module library?`)) {
      return;
    }
    setDeletingId(id);
    try {
      await API.delete(`/admin2/modules/${id}/`);
      setModules((prev) => prev.filter((m) => m.id !== id));
    } catch (err) {
      alert(err?.response?.data?.detail || "Unable to remove this module.");
    } finally {
      setDeletingId(null);
    }
  };

  const totalBytes = useMemo(
    () => modules.reduce((acc, m) => acc + (m.file_size || 0), 0),
    [modules]
  );

  return (
    <>
      <PageHead
        title="Assignment Module Library"
        subtitle="Repository of teaching materials, worksheets, and syllabus documents attachable to volunteer assignments"
      />

      {/* KPI Stats Strip */}
      <div className="a2-overview-kpi-grid" style={{ marginBottom: 20 }}>
        <article className="a2-card white a2-stat-card">
          <div className="a2-stat-header">
            <span className="a2-stat-label">Library Modules</span>
            <div className="a2-stat-icon-wrap green">
              <Layers className="h-4 w-4 text-emerald-800" />
            </div>
          </div>
          <strong className="a2-stat-value">{modules.length}</strong>
          <span className="a2-stat-caption">Active teaching materials</span>
        </article>

        <article className="a2-card white a2-stat-card">
          <div className="a2-stat-header">
            <span className="a2-stat-label">Storage Consumed</span>
            <div className="a2-stat-icon-wrap gold">
              <HardDrive className="h-4 w-4 text-amber-800" />
            </div>
          </div>
          <strong className="a2-stat-value text-emerald-700">
            {formatBytes(totalBytes)}
          </strong>
          <span className="a2-stat-caption">Combined library file size</span>
        </article>

        <article className="a2-card white a2-stat-card">
          <div className="a2-stat-header">
            <span className="a2-stat-label">Max File Size</span>
            <div className="a2-stat-icon-wrap violet">
              <FileCheck className="h-4 w-4 text-teal-800" />
            </div>
          </div>
          <strong className="a2-stat-value">10 MB</strong>
          <span className="a2-stat-caption">Per-document upload limit</span>
        </article>

        <article className="a2-card white a2-stat-card">
          <div className="a2-stat-header">
            <span className="a2-stat-label">Supported Formats</span>
            <div className="a2-stat-icon-wrap green">
              <FileText className="h-4 w-4 text-emerald-800" />
            </div>
          </div>
          <strong className="a2-stat-value" style={{ fontSize: "1.25rem" }}>
            PDF, DOCX, XLS
          </strong>
          <span className="a2-stat-caption">+ PPT, TXT, PNG, JPG</span>
        </article>
      </div>

      {/* Controls Bar */}
      <section className="a2-panel" style={{ marginBottom: 16 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 12,
          }}
        >
          <form
            onSubmit={handleSearchSubmit}
            style={{ display: "flex", gap: 8, alignItems: "center", flex: "1 1 300px" }}
          >
            <div style={{ position: "relative", flex: 1 }}>
              <input
                type="text"
                placeholder="Search modules by title, filename or teaching objectives…"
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
            <button type="submit" className="a2-button small secondary">
              Search
            </button>
          </form>

          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <select
              value={filterClass}
              onChange={(e) => setFilterClass(e.target.value)}
              style={{ minWidth: 170 }}
            >
              {CLASS_CHOICES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>

            <button type="button" className="a2-button small" onClick={openUploadModal}>
              <Plus className="h-4 w-4 mr-1 inline" /> Upload New Module
            </button>
          </div>
        </div>
      </section>

      {error && <p className="a2-note" style={{ color: "#b3261e" }}>{error}</p>}

      {/* Main Table Section */}
      <section className="a2-panel">
        {loading && <p>Loading library modules…</p>}

        {!loading && (
          <div className="a2-table-wrap">
            <table className="a2-table">
              <thead>
                <tr>
                  <th>Module Title & Objectives</th>
                  <th>Target Cohort</th>
                  <th>Subject</th>
                  <th>File Details</th>
                  <th>Uploaded</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {modules.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
                        <div style={{ marginTop: 2 }}>{getFileIcon(m.filename)}</div>
                        <div>
                          <strong style={{ color: "var(--a2-ink-strong)" }}>{m.title}</strong>
                          {m.description && (
                            <p style={{ margin: "2px 0 0", fontSize: "0.85em", color: "var(--a2-muted)" }}>
                              {m.description}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="a2-group-badge">
                        {RAW_GROUP_TO_LABEL[m.target_class] || m.target_class_display || "All Cohorts"}
                      </span>
                    </td>
                    <td>
                      <span className="a2-subject-badge">{m.subject_name || "General"}</span>
                    </td>
                    <td>
                      <span style={{ fontSize: "0.85em", fontWeight: 600, color: "var(--a2-ink)" }}>
                        {m.filename}
                      </span>
                      <br />
                      <small style={{ color: "var(--a2-muted)" }}>{formatBytes(m.file_size)}</small>
                    </td>
                    <td>
                      <small>
                        <strong>{String(m.created_at || "").slice(0, 10)}</strong>
                        <br />
                        <span style={{ color: "var(--a2-muted)" }}>
                          by {m.created_by_username || "Admin 2"}
                        </span>
                      </small>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <div className="a2-actions" style={{ justifyContent: "flex-end" }}>
                        <button
                          type="button"
                          className="a2-button small secondary"
                          disabled={downloadingId === m.id}
                          onClick={() => handleDownload(m)}
                          title="Download module file"
                        >
                          <Download className="h-3.5 w-3.5 inline mr-1" />
                          {downloadingId === m.id ? "Downloading…" : "Download"}
                        </button>
                        <button
                          type="button"
                          className="a2-button small danger"
                          disabled={deletingId === m.id}
                          onClick={() => handleDelete(m.id, m.title)}
                          title="Remove from library"
                        >
                          <Trash2 className="h-3.5 w-3.5 inline" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && modules.length === 0 && (
          <div className="a2-empty-state-box">
            <FileText className="h-12 w-12 text-stone-300 mb-3" />
            <h4 style={{ margin: "0 0 6px", color: "var(--a2-ink-strong)" }}>
              No Modules in Library
            </h4>
            <p style={{ margin: "0 0 16px", color: "var(--a2-muted)", fontSize: "0.9em" }}>
              Upload lesson plans, worksheets, and syllabus documents to easily attach them when assigning volunteers.
            </p>
            <button type="button" className="a2-button small" onClick={openUploadModal}>
              <Upload className="h-4 w-4 mr-1 inline" /> Upload First Module
            </button>
          </div>
        )}
      </section>

      {/* Upload Modal Dialog */}
      {modalOpen && (
        <div className="a2-modal-overlay" role="dialog" aria-modal="true">
          <div className="a2-modal" style={{ maxWidth: 580 }}>
            <div className="a2-modal-head">
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Upload className="h-5 w-5 text-emerald-800" />
                <h3 style={{ margin: 0, fontSize: "1.1rem" }}>
                  Upload Teaching Module
                </h3>
              </div>
              <button
                type="button"
                className="a2-overview-close"
                onClick={() => setModalOpen(false)}
              >
                ×
              </button>
            </div>
            <form className="a2-modal-body" onSubmit={handleUploadSubmit}>
              <label>
                Module Title *
                <input
                  type="text"
                  required
                  placeholder="e.g., Mathematics — Grade 5 Fractions & Decimals"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </label>

              <label>
                Target Student Cohort / Class Group
                <select
                  value={form.target_class}
                  onChange={(e) => setForm({ ...form, target_class: e.target.value })}
                >
                  {CLASS_CHOICES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Description / Teaching Objectives (Optional)
                <textarea
                  rows={3}
                  placeholder="Summary of topics covered, expected learning outcomes, and guidelines for the teaching volunteer…"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </label>

              <label>
                Document / Module File * (Max 10 MB)
                <input
                  type="file"
                  required
                  accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.png,.jpg,.jpeg"
                  onChange={handleFileChange}
                />
                <span style={{ fontSize: "0.75em", color: "var(--a2-muted)", marginTop: 4, display: "block" }}>
                  Supported formats: PDF, Microsoft Word/Excel/PowerPoint, Plain Text, PNG, JPG.
                </span>
              </label>

              {uploadError && (
                <div className="a2-note" style={{ color: "#b3261e", margin: "4px 0" }}>
                  {uploadError}
                </div>
              )}

              <div className="a2-modal-actions">
                <button
                  type="button"
                  className="a2-button small secondary"
                  onClick={() => setModalOpen(false)}
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button type="submit" className="a2-button small" disabled={submitting}>
                  <Upload className="h-3.5 w-3.5 inline mr-1" />
                  {submitting ? "Uploading Document…" : "Upload to Library"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
