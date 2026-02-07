import { useState, useEffect, useRef } from "react";
import { FiBell, FiChevronRight, FiCheckCircle, FiInfo, FiAlertCircle } from "react-icons/fi";
import { apiFetch } from "../../services/api";
import "./notifications.css";

const NotificationBell = ({ role }) => {
    const [notifications, setNotifications] = useState([]);
    const [open, setOpen] = useState(false);
    const [unreadCount, setUnreadCount] = useState(0);
    const bellRef = useRef(null);

    const loadNotifications = async () => {
        try {
            const data = await apiFetch(`/${role}/notifications`);
            setNotifications(data);
            setUnreadCount(data.filter(n => !n.read).length);
        } catch (err) {
            console.error("Failed to load notifications", err);
        }
    };

    useEffect(() => {
        loadNotifications();
        // Set up polling or just load once
        const interval = setInterval(loadNotifications, 60000);
        return () => clearInterval(interval);
    }, [role]);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (bellRef.current && !bellRef.current.contains(e.target)) {
                setOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const markAsRead = async (id) => {
        try {
            await apiFetch(`/${role}/notifications/${id}/read`, { method: "PATCH" });
            loadNotifications();
        } catch (err) {
            console.error(err);
        }
    };

    return (
        <div className="notification-bell-wrapper" ref={bellRef}>
            <button className={`bell-btn ${unreadCount > 0 ? 'has-unread' : ''}`} onClick={() => setOpen(!open)}>
                <FiBell />
                {unreadCount > 0 && <span className="unread-dot">{unreadCount}</span>}
            </button>

            {open && (
                <div className="notifications-dropdown">
                    <header className="dropdown-header">
                        <h3>Notifications</h3>
                        {unreadCount > 0 && <span className="unread-summary">{unreadCount} new</span>}
                    </header>

                    <div className="notifications-list">
                        {notifications.length === 0 ? (
                            <div className="empty-notifications">
                                <FiBell size={24} />
                                <p>All caught up!</p>
                            </div>
                        ) : (
                            notifications.map(n => (
                                <div
                                    key={n.id}
                                    className={`notification-item ${!n.read ? 'unread' : ''}`}
                                    onClick={() => !n.read && markAsRead(n.id)}
                                >
                                    <div className={`notif-icon ${n.type}`}>
                                        {n.type === 'transcript_ready' && <FiCheckCircle />}
                                        {n.type === 'action_item' && <FiInfo />}
                                        {n.type === 'invitation' && <FiBell />}
                                        {!['transcript_ready', 'action_item', 'invitation'].includes(n.type) && <FiAlertCircle />}
                                    </div>
                                    <div className="notif-content">
                                        <p className="notif-msg">{n.message}</p>
                                        <span className="notif-time">{new Date(n.createdAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                                    </div>
                                    <FiChevronRight className="notif-arrow" />
                                </div>
                            ))
                        )}
                    </div>

                    <footer className="dropdown-footer">
                        <button>View All Notifications</button>
                    </footer>
                </div>
            )}
        </div>
    );
};

export default NotificationBell;
