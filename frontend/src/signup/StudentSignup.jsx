import { useState } from "react";
import API from "../services/api";
import "./signup.css";
import { ArrowRight, BookOpen, Hash, School, User } from "lucide-react";
import AuthShell from "../auth/AuthShell";
import { REGISTRATION_CLASSES, classLabel } from "../lib/classes";


function StudentSignup() {

    const [formData, setFormData] = useState({
        name: "",
        student_class: "",
        school_name: "",
    });

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState(null);


    const classes = REGISTRATION_CLASSES;


    const handleChange = (event) => {

        const { name, value } = event.target;

        setFormData((previous) => ({
            ...previous,
            [name]: value,
        }));

    };


    const handleSubmit = async (event) => {

        event.preventDefault();

        setError("");
        setSuccess(null);


        if (!formData.name.trim()) {

            setError(
                "Please enter the student's name."
            );

            return;
        }


        if (!formData.student_class) {

            setError(
                "Please select the student's class."
            );

            return;
        }


        if (!formData.school_name.trim()) {

            setError(
                "Please enter the school name."
            );

            return;
        }


        setLoading(true);


        try {

            const response = await API.post(
                "/students/register/",
                {
                    name: formData.name.trim(),
                    student_class:
                        formData.student_class,
                    school_name:
                        formData.school_name.trim(),
                }
            );


            setSuccess(response.data);


            setFormData({
                name: "",
                student_class: "",
                school_name: "",
            });


        } catch (err) {

            console.error(err);

            const responseData =
                err.response?.data;

            // Students are registered by a signed-in volunteer or admin
            // (security fix JAAGO-002).
            if ([401, 403].includes(err.response?.status)) {
                setError(
                    "Please sign in as a volunteer or admin first, then register the student."
                );
                return;
            }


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
            <div className="student-signup-card ab-single">
                <div className="ab-form-side">
                <div className="student-signup-header">
                    <p className="ab-form-kicker">Student registration</p>
                    <h1>Register a student</h1>
                    <p>Fill in three details and the roll number is issued straight away.</p>
                </div>

                {error && <div className="error-message">{error}</div>}

                {success ? (
                    <div className="student-success">
                        <h2>Registration complete</h2>
                        <p>
                            Student: <strong>{success.name}</strong>
                        </p>
                        <p>
                            School: <strong>{success.school_name}</strong>
                        </p>
                        <p>
                            Class: <strong>{classLabel(success.student_class)}</strong>
                        </p>

                        <div className="roll-number-box">
                            <span>Student roll number</span>
                            <strong>{success.roll_no}</strong>
                        </div>

                        <p className="roll-info">This roll number was generated automatically. Keep it safe.</p>

                        <button type="button" onClick={() => setSuccess(null)}>
                            Register another student
                        </button>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="student-signup-form">
                        <div className="form-group">
                            <label htmlFor="student-name">
                                <User size={16} aria-hidden="true" /> Student full name
                            </label>
                            <input
                                id="student-name"
                                type="text"
                                name="name"
                                value={formData.name}
                                onChange={handleChange}
                                placeholder="e.g. Aarav Sharma"
                                autoComplete="off"
                                required
                            />
                        </div>

                        <div className="form-group">
                            <label htmlFor="student-school">
                                <School size={16} aria-hidden="true" /> School name
                            </label>
                            <input
                                id="student-school"
                                type="text"
                                name="school_name"
                                value={formData.school_name}
                                onChange={handleChange}
                                placeholder="e.g. Govt High School, Sector 4"
                                autoComplete="off"
                                required
                            />
                        </div>

                        <div className="form-group">
                            <label htmlFor="student-class">
                                <BookOpen size={16} aria-hidden="true" /> Class
                            </label>
                            <select
                                id="student-class"
                                name="student_class"
                                value={formData.student_class}
                                onChange={handleChange}
                                required
                            >
                                <option value="">Select the student's class</option>
                                {classes.map((item) => (
                                    <option key={item.value} value={item.value}>
                                        {item.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="auto-roll-info">
                            <span className="ab-roll-icon" aria-hidden="true">
                                <Hash size={18} />
                            </span>
                            <span>Roll number</span>
                            <strong>Created automatically when you register</strong>
                            <small>It looks like JAA0935. Share it with the student's volunteer.</small>
                        </div>

                        <button type="submit" className="student-register-button" disabled={loading}>
                            {loading ? "Registering…" : "Register student"}
                            <ArrowRight size={18} aria-hidden="true" />
                        </button>
                    </form>
                )}
                </div>
            </div>
        </AuthShell>
    );
}


export default StudentSignup;
