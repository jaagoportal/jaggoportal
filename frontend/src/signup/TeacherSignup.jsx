import { useEffect, useState } from "react";
import API from "../services/api";
import "./signup.css";
import { ArrowRight, BookOpen, CalendarCheck, CalendarDays, GraduationCap, Lock, Mail, Phone, User } from "lucide-react";
import { Link } from "@tanstack/react-router";
import AuthShell from "../auth/AuthShell";


function TeacherSignup() {
    const [courses, setCourses] = useState([]);
    const [subjects, setSubjects] = useState([]);

    const [formData, setFormData] = useState({
        name: "",
        course: "",
        joining_year: new Date().getFullYear(),
        subject: "",
        email: "",
        whatsapp_number: "",
        free_days: [],
        password: "",
        confirm_password: "",
    });

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState(null);

    const days = [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday",
    ];


    // Load courses and subjects from Django
    useEffect(() => {
        const loadData = async () => {
            try {
                const [courseResponse, subjectResponse] =
                    await Promise.all([
                        API.get("/courses/"),
                        API.get("/subjects/"),
                    ]);

                setCourses(courseResponse.data);
                setSubjects(subjectResponse.data);
            } catch (err) {
                console.error(err);

                setError(
                    "Unable to load courses and subjects. Make sure Django server is running."
                );
            }
        };

        loadData();
    }, []);


    // Handle normal inputs
    const handleChange = (event) => {
        const { name, value } = event.target;

        setFormData((previous) => ({
            ...previous,
            [name]: value,
        }));
    };


    // Handle free-day selection
    const handleFreeDayChange = (day) => {
        setFormData((previous) => {
            const alreadySelected =
                previous.free_days.includes(day);

            if (alreadySelected) {
                return {
                    ...previous,
                    free_days: previous.free_days.filter(
                        (item) => item !== day
                    ),
                };
            }

            return {
                ...previous,
                free_days: [
                    ...previous.free_days,
                    day,
                ],
            };
        });
    };


    // Submit registration
    const handleSubmit = async (event) => {
        event.preventDefault();

        setError("");
        setSuccess(null);

        // Name validation
        if (!formData.name.trim()) {
            setError("Please enter your full name.");
            return;
        }

        // Course validation
        if (!formData.course) {
            setError("Please select a course.");
            return;
        }

        // Subject validation
        if (!formData.subject) {
            setError("Please select a subject.");
            return;
        }

        // Joining year validation
        const joiningYear = Number(
            formData.joining_year
        );

        if (
            joiningYear < 1900 ||
            joiningYear > 2100
        ) {
            setError("Please enter a valid joining year.");
            return;
        }

        // Email validation
        if (!formData.email.trim()) {
            setError("Please enter your email.");
            return;
        }

        // WhatsApp validation
        if (!/^\d{10}$/.test(formData.whatsapp_number)) {
            setError(
                "WhatsApp number must contain exactly 10 digits."
            );
            return;
        }

        // Free days validation
        if (formData.free_days.length === 0) {
            setError(
                "Please select at least one free day."
            );
            return;
        }

        // Password validation
        if (formData.password.length < 8) {
            setError(
                "Password must contain at least 8 characters."
            );
            return;
        }

        if (
            formData.password !==
            formData.confirm_password
        ) {
            setError("Passwords do not match.");
            return;
        }


        setLoading(true);

        try {
            const response = await API.post(
                "/teachers/register/",
                {
                    ...formData,
                    joining_year: joiningYear,
                }
            );

            setSuccess(response.data);

            // Clear form
            setFormData({
                name: "",
                course: "",
                joining_year: new Date().getFullYear(),
                subject: "",
                email: "",
                whatsapp_number: "",
                free_days: [],
                password: "",
                confirm_password: "",
            });

        } catch (err) {
            console.error(err);

            const responseData =
                err.response?.data;

            if (responseData) {
                const messages = [];

                Object.entries(responseData).forEach(
                    ([field, value]) => {
                        if (Array.isArray(value)) {
                            messages.push(
                                `${field}: ${value.join(", ")}`
                            );
                        } else if (
                            typeof value === "string"
                        ) {
                            messages.push(
                                `${field}: ${value}`
                            );
                        }
                    }
                );

                setError(
                    messages.length > 0
                        ? messages.join(" | ")
                        : "Registration failed."
                );
            } else {
                setError(
                    "Unable to connect to the server."
                );
            }

        } finally {
            setLoading(false);
        }
    };


    return (
        <AuthShell>
            <div className="signup-card ab-single">
                <div className="ab-form-side">
                <div className="signup-header">
                    <p className="ab-form-kicker">Volunteer registration</p>
                    <h1>Create your volunteer account</h1>
                    <p>
                        Already registered? <Link to="/teacher/signin">Sign in instead</Link>
                    </p>
                </div>

                {error && <div className="error-message">{error}</div>}

                {success && (
                    <div className="success-message">
                        <h2>Registration complete</h2>
                        <p>Welcome, {success.name}</p>

                        <div className="user-id-box">
                            <span>Your volunteer user ID</span>
                            <strong>{success.user_id}</strong>
                        </div>

                        <p>Save this user ID. You will use it to sign in.</p>

                        <button type="button" onClick={() => setSuccess(null)}>
                            Register another volunteer
                        </button>
                    </div>
                )}

                {!success && (
                    <form onSubmit={handleSubmit} className="signup-form">
                        <div className="form-grid-2">
                            <div className="form-group">
                                <label htmlFor="vol-name">
                                    <User size={16} aria-hidden="true" /> Full name
                                </label>
                                <input
                                    id="vol-name"
                                    type="text"
                                    name="name"
                                    value={formData.name}
                                    onChange={handleChange}
                                    placeholder="e.g. Priya Sen"
                                    autoComplete="name"
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="vol-email">
                                    <Mail size={16} aria-hidden="true" /> Email address
                                </label>
                                <input
                                    id="vol-email"
                                    type="email"
                                    name="email"
                                    value={formData.email}
                                    onChange={handleChange}
                                    placeholder="name@example.com"
                                    autoComplete="email"
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="vol-phone">
                                    <Phone size={16} aria-hidden="true" /> WhatsApp number
                                </label>
                                <input
                                    id="vol-phone"
                                    type="tel"
                                    name="whatsapp_number"
                                    value={formData.whatsapp_number}
                                    onChange={handleChange}
                                    placeholder="10 digit phone number"
                                    maxLength="10"
                                    autoComplete="tel"
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="vol-year">
                                    <CalendarDays size={16} aria-hidden="true" /> Joining year
                                </label>
                                <input
                                    id="vol-year"
                                    type="number"
                                    name="joining_year"
                                    value={formData.joining_year}
                                    onChange={handleChange}
                                    min="1900"
                                    max="2100"
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="vol-course">
                                    <GraduationCap size={16} aria-hidden="true" /> Course
                                </label>
                                <select
                                    id="vol-course"
                                    name="course"
                                    value={formData.course}
                                    onChange={handleChange}
                                    required
                                >
                                    <option value="">Select course</option>
                                    {courses.map((course) => (
                                        <option key={course.id} value={course.id}>
                                            {course.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="form-group">
                                <label htmlFor="vol-subject">
                                    <BookOpen size={16} aria-hidden="true" /> Teaching subject
                                </label>
                                <select
                                    id="vol-subject"
                                    name="subject"
                                    value={formData.subject}
                                    onChange={handleChange}
                                    required
                                >
                                    <option value="">Select subject</option>
                                    {subjects.map((subject) => (
                                        <option key={subject.id} value={subject.id}>
                                            {subject.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <fieldset className="form-group ab-fieldset">
                            <legend className="ab-legend">
                                <CalendarCheck size={16} aria-hidden="true" /> Free days (choose at least one)
                            </legend>
                            <div className="days-container">
                                {days.map((day) => (
                                    <label key={day} className="day-option">
                                        <input
                                            type="checkbox"
                                            checked={formData.free_days.includes(day)}
                                            onChange={() => handleFreeDayChange(day)}
                                        />
                                        <span>{day}</span>
                                    </label>
                                ))}
                            </div>
                        </fieldset>

                        <div className="form-grid-2">
                            <div className="form-group">
                                <label htmlFor="vol-password">
                                    <Lock size={16} aria-hidden="true" /> Password
                                </label>
                                <input
                                    id="vol-password"
                                    type="password"
                                    name="password"
                                    value={formData.password}
                                    onChange={handleChange}
                                    placeholder="At least 8 characters"
                                    minLength="8"
                                    autoComplete="new-password"
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="vol-confirm">
                                    <Lock size={16} aria-hidden="true" /> Confirm password
                                </label>
                                <input
                                    id="vol-confirm"
                                    type="password"
                                    name="confirm_password"
                                    value={formData.confirm_password}
                                    onChange={handleChange}
                                    placeholder="Repeat the password"
                                    autoComplete="new-password"
                                    required
                                />
                            </div>
                        </div>

                        <button type="submit" className="signup-button" disabled={loading}>
                            {loading ? "Creating account…" : "Create volunteer account"}
                            <ArrowRight size={18} aria-hidden="true" />
                        </button>
                    </form>
                )}
                </div>
            </div>
        </AuthShell>
    );
}


export default TeacherSignup;
