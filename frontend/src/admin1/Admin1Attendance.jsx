import {
    useCallback,
    useEffect,
    useRef,
    useState,
} from "react";

import { Link, useNavigate } from "@tanstack/react-router";

import API, { logout } from "../services/api";
import { Check, ClipboardCheck, GraduationCap, House, LogOut, Search, UserPlus, UsersRound, X } from "lucide-react";
import SegmentRing from "../admin2/SegmentRing";
import AdminHero from "../admin2/AdminHero";

import "./Admin1Attendance.css";
import AdminBackdrop from "../admin2/AdminBackdrop";
import { classLabel, compareClasses } from "../lib/classes";

/* ============================================================
   This page talks to the real attendance API (attendance.urls):

     POST /attendance/session/start/    - start today's 10-min window
     GET  /attendance/session/current/  - the active session, if any
     POST /attendance/session/end/      - end it early

     GET  /attendance/students/         - today's students + status
     POST /attendance/students/save/    - { student, status }

     GET  /attendance/volunteers/current/ - today's attendance rows
                                            (auto-built from Admin 2's
                                            sent assignments, or from
                                            every active volunteer on
                                            a Playing Day)
     POST /attendance/volunteers/save/    - { volunteer, status, task }
     GET  /attendance/volunteers/         - full non-removed roster,
                                             for "+ Add Volunteer"
     POST /attendance/volunteers/add/     - { volunteer, task } (Special
                                             Added, TEACHING/CHECKING only)

   There is no backend endpoint for removing a volunteer from today's
   attendance and no photo-upload endpoint at all, so those UI pieces
   from the previous version are not wired to anything real and have
   been left out rather than pointed at endpoints that don't exist.
   The daily HOLIDAY / PLAYING_DAY / REGULAR_CLASS status itself is set
   by Admin 2 (admin2.DailySchoolStatusView) — Admin 1 only reads it.
   ============================================================ */

function formatTime(seconds) {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
}

function getInitials(name) {
    if (!name) return "?";
    const parts = name.trim().split(" ");
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function secondsUntil(isoTime) {
    if (!isoTime) return 0;
    const diff = Math.round((new Date(isoTime).getTime() - Date.now()) / 1000);
    return Math.max(diff, 0);
}

const AVATAR_TINTS = ["#e7f5e9", "#ede3fb", "#fdf3d6", "#e0f0fb", "#fde8e4", "#e6f4f1"];

function avatarTint(name = "") {
    let hash = 0;
    for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
    return AVATAR_TINTS[hash % AVATAR_TINTS.length];
}

function Admin1Attendance() {
    const navigate = useNavigate();
    const [studentQuery, setStudentQuery] = useState("");
    const [studentClass, setStudentClass] = useState("All");
    const [volunteerTask, setVolunteerTask] = useState("All");

    const [session, setSession] = useState(null);
    const [holiday, setHoliday] = useState(null);
    const [secondsRemaining, setSecondsRemaining] = useState(0);

    const [students, setStudents] = useState([]);
    const [volunteers, setVolunteers] = useState([]);

    const [loading, setLoading] = useState(true);
    const [starting, setStarting] = useState(false);
    const [message, setMessage] = useState("");

    const [showVolunteerModal, setShowVolunteerModal] = useState(false);
    const [availableVolunteers, setAvailableVolunteers] = useState([]);
    const [selectedAvailableId, setSelectedAvailableId] = useState(null);
    const [newVolunteerRole, setNewVolunteerRole] = useState("TEACHING");

    /* ========================================================
       LOAD TODAY'S SESSION-DEPENDENT DATA
       ======================================================== */

    const loadStudentsAndVolunteers = useCallback(async () => {
        try {
            const [studentRes, volunteerRes] = await Promise.all([
                API.get("/attendance/students/"),
                API.get("/attendance/volunteers/current/"),
            ]);

            setStudents(studentRes.data.students || []);
            setVolunteers(volunteerRes.data.volunteers || []);
        } catch (error) {
            setMessage(error?.response?.data?.error || "Unable to load today's attendance data.");
        }
    }, []);

    const loadSession = useCallback(async () => {
        setLoading(true);
        setMessage("");
        try {
            const response = await API.get("/attendance/session/current/");

            if (response.data.holiday) {
                setHoliday(response.data.holiday);
                setSession(null);
            } else {
                setHoliday(null);
                setSession(response.data.session);

                if (response.data.session) {
                    setSecondsRemaining(secondsUntil(response.data.session.expires_at));
                    await loadStudentsAndVolunteers();
                } else {
                    setStudents([]);
                    setVolunteers([]);
                }
            }
        } catch (error) {
            setMessage(error?.response?.data?.error || "Unable to check today's attendance session.");
        } finally {
            setLoading(false);
        }
    }, [loadStudentsAndVolunteers]);

    useEffect(() => {
        loadSession();
    }, [loadSession]);

    /* ========================================================
       SESSION COUNTDOWN — purely a display of expires_at; the
       backend is the source of truth for when a session actually
       closes (get_active_session() closes it server-side once
       has_expired is true).
       ======================================================== */

    useEffect(() => {
        if (!session) return undefined;

        const timer = setInterval(() => {
            setSecondsRemaining((previous) => {
                if (previous <= 1) {
                    clearInterval(timer);
                    loadSession();
                    return 0;
                }
                return previous - 1;
            });
        }, 1000);

        return () => clearInterval(timer);
    }, [session, loadSession]);

    /* ========================================================
       START / END SESSION
       ======================================================== */

    const startSession = async () => {
        setStarting(true);
        setMessage("");
        try {
            const response = await API.post("/attendance/session/start/");
            setSession(response.data.session);
            setSecondsRemaining(secondsUntil(response.data.session.expires_at));
            await loadStudentsAndVolunteers();
        } catch (error) {
            setMessage(error?.response?.data?.error || "Unable to start the attendance session.");
        } finally {
            setStarting(false);
        }
    };

    const endSession = async () => {
        try {
            await API.post("/attendance/session/end/");
        } catch (error) {
            // even if this fails (e.g. already expired), reflect a closed session
        } finally {
            setSession(null);
            setStudents([]);
            setVolunteers([]);
            navigate({ to: "/" });
        }
    };

    /* ========================================================
       STUDENT ATTENDANCE
       ======================================================== */

    const setStudentStatus = async (studentId, newStatus) => {
        setStudents((previous) =>
            previous.map((student) =>
                student.student_id === studentId ? { ...student, status: newStatus } : student,
            ),
        );

        try {
            await API.post("/attendance/students/save/", {
                student: studentId,
                status: newStatus,
            });
        } catch (error) {
            setMessage(error?.response?.data?.error || "Unable to save that student's attendance.");
            loadStudentsAndVolunteers();
        }
    };

    /* ========================================================
       VOLUNTEER ATTENDANCE
       ======================================================== */

    const setVolunteerStatus = async (attendanceId, newStatus, task) => {
        setVolunteers((previous) =>
            previous.map((volunteer) =>
                volunteer.id === attendanceId ? { ...volunteer, status: newStatus } : volunteer,
            ),
        );

        try {
            await API.post("/attendance/volunteers/save/", {
                volunteer: volunteers.find((v) => v.id === attendanceId)?.volunteer,
                status: newStatus,
                task,
            });
        } catch (error) {
            setMessage(error?.response?.data?.error || "Unable to save that volunteer's attendance.");
            loadStudentsAndVolunteers();
        }
    };

    /* ========================================================
       ADD VOLUNTEER (SPECIAL ADDED)
       ======================================================== */

    const openVolunteerModal = async () => {
        setMessage("");
        try {
            const response = await API.get("/attendance/volunteers/");
            const alreadyIn = new Set(volunteers.map((v) => v.volunteer));
            const free = (response.data.volunteers || []).filter((v) => !alreadyIn.has(v.id));

            setAvailableVolunteers(free);
            setSelectedAvailableId(free[0]?.id ?? null);
            setNewVolunteerRole("TEACHING");
            setShowVolunteerModal(true);
        } catch (error) {
            setMessage(error?.response?.data?.error || "Unable to load available volunteers.");
            setAvailableVolunteers([]);
            setSelectedAvailableId(null);
            setShowVolunteerModal(true);
        }
    };

    const addVolunteer = async () => {
        const volunteer = availableVolunteers.find((item) => item.id === selectedAvailableId);
        if (!volunteer) return;

        try {
            const response = await API.post("/attendance/volunteers/add/", {
                volunteer: volunteer.id,
                task: newVolunteerRole,
            });

            setVolunteers((previous) => [...previous, response.data.attendance]);
            setAvailableVolunteers((previous) => previous.filter((item) => item.id !== volunteer.id));
            setShowVolunteerModal(false);
            setMessage(`${volunteer.name} added as Special Added.`);
        } catch (error) {
            setMessage(error?.response?.data?.error || "Unable to add volunteer.");
        }
    };

    // Counts and filters for the attendance lists.
    const studentsPresent = students.filter((s) => s.status === "PRESENT").length;
    const studentsAbsent = students.filter((s) => s.status === "ABSENT").length;
    const volunteersPresent = volunteers.filter((v) => v.status === "PRESENT").length;
    const volunteersAbsent = volunteers.filter((v) => v.status === "ABSENT").length;
    const studentClasses = Array.from(new Set(students.map((s) => (s.class === "UKG" ? "LKG" : s.class)))).sort(compareClasses);
    const query = studentQuery.trim().toLowerCase();
    const shownStudents = students.filter(
        (s) =>
            (studentClass === "All" || s.class === studentClass || (studentClass === "LKG" && s.class === "UKG")) &&
            (!query || `${s.name} ${s.roll_no}`.toLowerCase().includes(query)),
    );
    const shownVolunteers = volunteers.filter((v) => volunteerTask === "All" || v.task === volunteerTask);

    const signOut = () => {
        logout();
        navigate({ to: "/admin1/signin" });
    };

    /* ========================================================
       RENDER
       ======================================================== */

    if (loading) {
        return (
            <div className="admin-attendance-page">
                <AdminBackdrop />
                <p className="toolkit-loading">Loading…</p>
            </div>
        );
    }

    if (holiday) {
        return (
            <div className="admin-attendance-page">
                <AdminBackdrop />
                <div className="holiday-wrap">
                    <div className="holiday-card">
                        <h2>🏖 Today is a holiday</h2>
                        <p>{holiday.name} — {String(holiday.date)}</p>
                        <p>Attendance cannot be taken today.</p>
                        <button className="holiday-home-btn" type="button" onClick={() => navigate({ to: "/" })}>
                            Back to Home
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    if (!session) {
        return (
            <div className="admin-attendance-page">
                <AdminBackdrop />
                <AdminHero role="Admin 1" title="Attendance desk" subtitle="Start today's session to mark students and volunteers present.">
                    <Link to="/" className="a2-header-btn"><House size={15} aria-hidden="true" /> Home</Link>
                    <button type="button" className="a2-header-btn" onClick={signOut}><LogOut size={15} aria-hidden="true" /> Sign out</button>
                </AdminHero>
                {message && <p className="toolkit-message">{message}</p>}
                <div className="toolkit-panel">
                    <p>No attendance session is active right now. Starting one opens a 10-minute window for marking today's student and volunteer attendance.</p>
                    <button className="add-volunteer-btn" type="button" disabled={starting} onClick={startSession}>
                        {starting ? "Starting…" : "Start Attendance Session"}
                    </button>
                    <Link to="/admin1/history" style={{ marginLeft: 12 }}>View attendance history</Link>
                </div>
            </div>
        );
    }

    return (
        <div className="admin-attendance-page">
            <AdminBackdrop />

            <AdminHero role="Admin 1" title="Today's attendance" subtitle="Mark each student and volunteer before the session closes.">
                <div className="toolkit-session">
                    <span className="session-label">Session ends in</span>
                    <span className="session-timer">{formatTime(secondsRemaining)}</span>
                    <Link to="/admin1/history" className="end-session-btn" style={{ textDecoration: "none", display: "inline-block" }}>
                        History
                    </Link>
                    <button className="end-session-btn" type="button" onClick={endSession}>
                        End session
                    </button>
                </div>
            </AdminHero>

            {message && <p className="toolkit-message">{message}</p>}

            <section className="a1-summary" aria-label="Attendance so far">
                <div className="a1-summary-item">
                    <SegmentRing value={studentsPresent} total={students.length} label="students" size={112} tone="green" />
                    <div>
                        <strong>{studentsPresent} of {students.length}</strong>
                        <span>students marked present</span>
                        <small>{students.length - studentsPresent - studentsAbsent} still to mark</small>
                    </div>
                </div>
                <div className="a1-summary-item">
                    <SegmentRing value={volunteersPresent} total={volunteers.length} label="volunteers" size={112} />
                    <div>
                        <strong>{volunteersPresent} of {volunteers.length}</strong>
                        <span>volunteers marked present</span>
                        <small>{volunteers.length - volunteersPresent - volunteersAbsent} still to mark</small>
                    </div>
                </div>
                <div className="a1-summary-tip">
                    <ClipboardCheck size={20} aria-hidden="true" />
                    <p>Tap <b>Present</b> or <b>Absent</b> for each person. Changes save straight away.</p>
                </div>
            </section>

            <div className="attendance-toolkit-grid">
                <section className="toolkit-panel a1-panel">
                    <div className="a1-panel-head">
                        <div>
                            <h2><GraduationCap size={18} aria-hidden="true" /> Students</h2>
                            <span>{studentsPresent} present · {studentsAbsent} absent</span>
                        </div>
                        <label className="a1-search">
                            <Search size={15} aria-hidden="true" />
                            <input
                                value={studentQuery}
                                onChange={(e) => setStudentQuery(e.target.value)}
                                placeholder="Search name or roll no."
                                aria-label="Search students"
                            />
                        </label>
                    </div>
                    <div className="a1-chips" role="group" aria-label="Filter by class">
                        {["All", ...studentClasses].map((code) => (
                            <button
                                key={code}
                                type="button"
                                className={studentClass === code ? "is-active" : ""}
                                onClick={() => setStudentClass(code)}
                            >
                                {code === "All" ? "All classes" : classLabel(code).replace(" (LKG)", "")}
                            </button>
                        ))}
                    </div>
                    <div className="attendance-list">
                        {students.length === 0 && <div className="list-empty">No students registered yet.</div>}
                        {students.length > 0 && shownStudents.length === 0 && (
                            <div className="list-empty">No students match this search.</div>
                        )}
                        {shownStudents.map((student) => (
                            <div className={`attendance-row a1-row is-${(student.status || "unmarked").toLowerCase()}`} key={student.student_id}>
                                <div className="person-avatar" style={{ background: avatarTint(student.name) }}>{getInitials(student.name)}</div>
                                <div className="person-info">
                                    <strong>{student.name}</strong>
                                    <span>
                                        {student.roll_no}
                                        <em className="a1-class-chip">{classLabel(student.class)}</em>
                                    </span>
                                </div>
                                <div className="status-buttons a1-toggle" role="group" aria-label={`Attendance for ${student.name}`}>
                                    <button
                                        type="button"
                                        className={`status-btn present ${student.status === "PRESENT" ? "active" : ""}`}
                                        aria-pressed={student.status === "PRESENT"}
                                        onClick={() => setStudentStatus(student.student_id, "PRESENT")}
                                    >
                                        <Check size={14} aria-hidden="true" /> Present
                                    </button>
                                    <button
                                        type="button"
                                        className={`status-btn absent ${student.status === "ABSENT" ? "active" : ""}`}
                                        aria-pressed={student.status === "ABSENT"}
                                        onClick={() => setStudentStatus(student.student_id, "ABSENT")}
                                    >
                                        <X size={14} aria-hidden="true" /> Absent
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>

                <section className="toolkit-panel a1-panel">
                    <div className="a1-panel-head">
                        <div>
                            <h2><UsersRound size={18} aria-hidden="true" /> Volunteers</h2>
                            <span>{volunteersPresent} present · {volunteersAbsent} absent</span>
                        </div>
                    </div>
                    <div className="a1-chips" role="group" aria-label="Filter by task">
                        {["All", "TEACHING", "CHECKING", "INVIGILATOR"].map((task) => (
                            <button
                                key={task}
                                type="button"
                                className={volunteerTask === task ? "is-active" : ""}
                                onClick={() => setVolunteerTask(task)}
                            >
                                {task === "All" ? "All tasks" : task.charAt(0) + task.slice(1).toLowerCase()}
                            </button>
                        ))}
                    </div>
                    <div className="attendance-list">
                        {volunteers.length === 0 && (
                            <div className="list-empty">No volunteers to mark yet. Admin 2 sets assignments a day ahead.</div>
                        )}
                        {volunteers.length > 0 && shownVolunteers.length === 0 && (
                            <div className="list-empty">No volunteers with this task today.</div>
                        )}
                        {shownVolunteers.map((volunteer) => (
                            <div className={`attendance-row a1-row is-${(volunteer.status || "unmarked").toLowerCase()}`} key={volunteer.id}>
                                <div className="person-avatar" style={{ background: avatarTint(volunteer.volunteer_name) }}>{getInitials(volunteer.volunteer_name)}</div>
                                <div className="person-info">
                                    <strong>{volunteer.volunteer_name}</strong>
                                    <span>
                                        {volunteer.user_id} · {volunteer.subject}
                                        <em className={`a1-class-chip ${volunteer.attendance_source === "SPECIAL_ADDED" ? "special" : ""}`}>
                                            {volunteer.attendance_source === "SPECIAL_ADDED" ? "Special added" : "Assigned"} · {String(volunteer.task || "").toLowerCase()}
                                        </em>
                                    </span>
                                </div>
                                <div className="status-buttons a1-toggle" role="group" aria-label={`Attendance for ${volunteer.volunteer_name}`}>
                                    <button
                                        type="button"
                                        className={`status-btn present ${volunteer.status === "PRESENT" ? "active" : ""}`}
                                        aria-pressed={volunteer.status === "PRESENT"}
                                        onClick={() => setVolunteerStatus(volunteer.id, "PRESENT", volunteer.task)}
                                    >
                                        <Check size={14} aria-hidden="true" /> Present
                                    </button>
                                    <button
                                        type="button"
                                        className={`status-btn absent ${volunteer.status === "ABSENT" ? "active" : ""}`}
                                        aria-pressed={volunteer.status === "ABSENT"}
                                        onClick={() => setVolunteerStatus(volunteer.id, "ABSENT", volunteer.task)}
                                    >
                                        <X size={14} aria-hidden="true" /> Absent
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                    <div className="panel-footer">
                        <button className="add-volunteer-btn" type="button" onClick={openVolunteerModal}>
                            <UserPlus size={16} aria-hidden="true" /> Add a special-added volunteer
                        </button>
                    </div>
                </section>
            </div>

            {showVolunteerModal && (
                <div className="volunteer-modal-backdrop" role="dialog" aria-modal="true">
                    <div className="volunteer-modal">
                        <div className="modal-header">
                            <div>
                                <span>REGISTERED VOLUNTEERS</span>
                                <h2>Add Volunteer</h2>
                                <p>Select a registered volunteer to add as Special Added for today.</p>
                            </div>
                            <button type="button" className="modal-close" onClick={() => setShowVolunteerModal(false)}>×</button>
                        </div>

                        <div className="available-volunteer-list">
                            {availableVolunteers.length === 0 ? (
                                <div className="modal-empty">
                                    <strong>No volunteers available</strong>
                                    <span>Everyone registered is already in today's attendance list.</span>
                                </div>
                            ) : (
                                <div className="modal-form">
                                    <label className="modal-field">
                                        <span>Volunteer</span>
                                        <select
                                            value={selectedAvailableId ?? ""}
                                            onChange={(event) => setSelectedAvailableId(Number(event.target.value))}
                                        >
                                            {availableVolunteers.map((volunteer) => (
                                                <option key={volunteer.id} value={volunteer.id}>
                                                    {volunteer.user_id} — {volunteer.name}
                                                </option>
                                            ))}
                                        </select>
                                    </label>

                                    <fieldset className="modal-field">
                                        <legend>Task</legend>
                                        <div className="radio-group">
                                            {["TEACHING", "CHECKING"].map((role) => (
                                                <label key={role} className={newVolunteerRole === role ? "radio-option active" : "radio-option"}>
                                                    <input
                                                        type="radio"
                                                        name="volunteer-role"
                                                        checked={newVolunteerRole === role}
                                                        onChange={() => setNewVolunteerRole(role)}
                                                    />
                                                    {role === "TEACHING" ? "Teaching" : "Checking"}
                                                </label>
                                            ))}
                                        </div>
                                    </fieldset>

                                    <button
                                        type="button"
                                        className="modal-add-btn"
                                        onClick={addVolunteer}
                                        disabled={selectedAvailableId === null}
                                    >
                                        Add
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default Admin1Attendance;
