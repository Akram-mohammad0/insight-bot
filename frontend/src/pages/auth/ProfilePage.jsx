import { useState, useEffect } from "react";
import { FiUser, FiMail, FiGlobe, FiSettings, FiCheckCircle, FiSave } from "react-icons/fi";
import { apiFetch } from "../../services/api";
import "./profile.css";

const ProfilePage = () => {
    const [profile, setProfile] = useState({
        name: "",
        email: "",
        timezone: "UTC",
        preferences: {
            darkMode: true,
            emailNotifications: true
        }
    });
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState("");

    useEffect(() => {
        const loadProfile = async () => {
            try {
                // Determine if moderator or participant based on current path? 
                // Using a generic profile endpoint if available or check role
                const role = window.location.pathname.includes('moderator') ? 'moderator' : 'participant';
                const data = await apiFetch(`/${role}/profile`);
                setProfile(prev => ({
                    ...prev,
                    ...data,
                    preferences: data.preferences || prev.preferences
                }));
            } catch (err) {
                console.error("Failed to load profile", err);
            } finally {
                setLoading(false);
            }
        };
        loadProfile();
    }, []);

    const handleSave = async (e) => {
        e.preventDefault();
        setSaving(true);
        setMessage("");

        try {
            const role = window.location.pathname.includes('moderator') ? 'moderator' : 'participant';
            await apiFetch(`/${role}/profile`, {
                method: "PUT",
                body: {
                    name: profile.name,
                    timezone: profile.timezone,
                    preferences: profile.preferences
                }
            });
            setMessage("Profile updated successfully!");
            setTimeout(() => setMessage(""), 3000);
        } catch (err) {
            setMessage("Failed to update profile.");
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <div className="profile-loading">Loading...</div>;

    return (
        <div className="profile-page-container">
            <header className="profile-header">
                <h1>User Account Profile</h1>
                <p>Manage your account settings, timezones, and preferences.</p>
            </header>

            <form className="profile-form" onSubmit={handleSave}>
                <section className="profile-section">
                    <h2 className="section-title"><FiUser /> Personal Information</h2>
                    <div className="input-group">
                        <label>Full Name</label>
                        <input
                            value={profile.name}
                            onChange={e => setProfile({ ...profile, name: e.target.value })}
                            placeholder="Your Name"
                        />
                    </div>
                    <div className="input-group disabled">
                        <label>Email Address</label>
                        <div className="input-with-icon">
                            <FiMail />
                            <input value={profile.email} readOnly disabled />
                        </div>
                        <span className="helper-text">Email cannot be changed</span>
                    </div>
                </section>

                <section className="profile-section">
                    <h2 className="section-title"><FiGlobe /> Regional Settings</h2>
                    <div className="input-group">
                        <label>Timezone</label>
                        <select
                            value={profile.timezone}
                            onChange={e => setProfile({ ...profile, timezone: e.target.value })}
                        >
                            <option value="UTC">UTC (Universal Coordinated Time)</option>
                            <option value="EST">EST (Eastern Standard Time)</option>
                            <option value="PST">PST (Pacific Standard Time)</option>
                            <option value="GMT">GMT (Greenwich Mean Time)</option>
                            <option value="IST">IST (India Standard Time)</option>
                        </select>
                    </div>
                </section>

                <section className="profile-section">
                    <h2 className="section-title"><FiSettings /> Preferences</h2>
                    <div className="toggle-list">
                        <label className="toggle-item">
                            <span>Dark Mode Interface</span>
                            <input
                                type="checkbox"
                                checked={profile.preferences.darkMode}
                                onChange={e => setProfile({ ...profile, preferences: { ...profile.preferences, darkMode: e.target.checked } })}
                            />
                        </label>
                        <label className="toggle-item">
                            <span>Email Notifications</span>
                            <input
                                type="checkbox"
                                checked={profile.preferences.emailNotifications}
                                onChange={e => setProfile({ ...profile, preferences: { ...profile.preferences, emailNotifications: e.target.checked } })}
                            />
                        </label>
                    </div>
                </section>

                <div className="form-actions">
                    <button type="submit" className="btn-save-profile" disabled={saving}>
                        {saving ? "Saving..." : <><FiSave /> Save Changes</>}
                    </button>
                    {message && <span className="save-message"><FiCheckCircle /> {message}</span>}
                </div>
            </form>
        </div>
    );
};

export default ProfilePage;
