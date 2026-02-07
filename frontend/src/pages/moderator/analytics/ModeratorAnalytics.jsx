import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { FiArrowLeft, FiActivity, FiUsers, FiMessageCircle, FiSmile } from "react-icons/fi";
import { Bar, Doughnut } from 'react-chartjs-2';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    BarElement,
    Title,
    Tooltip,
    Legend,
    ArcElement
} from 'chart.js';

import { apiFetch } from "../../../services/api";
import "./analytics.css";

ChartJS.register(
    CategoryScale,
    LinearScale,
    BarElement,
    Title,
    Tooltip,
    Legend,
    ArcElement
);

const ModeratorAnalytics = () => {
    const { meetingId } = useParams();
    const navigate = useNavigate();
    const [data, setData] = useState(null);
    const [meeting, setMeeting] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const loadData = async () => {
            try {
                const [analytics, meetingDetails] = await Promise.all([
                    apiFetch(`/moderator/meetings/${meetingId}/analytics`),
                    apiFetch(`/moderator/meetings/${meetingId}`)
                ]);
                setData(analytics);
                setMeeting(meetingDetails);
            } catch (err) {
                setError("Failed to load analytics data.");
            } finally {
                setLoading(false);
            }
        };
        loadData();
    }, [meetingId]);

    if (loading) return <div className="analytics-loading">Loading Analytics...</div>;
    if (error) return <div className="analytics-error">{error}</div>;

    const participationData = {
        labels: Object.keys(data.engagementMetrics?.participation || {}),
        datasets: [{
            label: 'Participation %',
            data: Object.values(data.engagementMetrics?.participation || {}),
            backgroundColor: 'rgba(46, 204, 113, 0.6)',
            borderColor: '#2ecc71',
            borderWidth: 1,
        }]
    };

    const sentimentData = {
        labels: Object.keys(data.sentimentBreakdown || {}),
        datasets: [{
            data: Object.values(data.sentimentBreakdown || {}),
            backgroundColor: [
                'rgba(46, 204, 113, 0.7)', // Positive
                'rgba(156, 163, 175, 0.7)', // Neutral
                'rgba(234, 67, 53, 0.7)',   // Negative
            ],
            borderWidth: 0,
        }]
    };

    return (
        <div className="analytics-page">
            <header className="analytics-header">
                <button className="btn-back" onClick={() => navigate(-1)}>
                    <FiArrowLeft /> Back
                </button>
                <div className="header-text">
                    <h1>{meeting?.title}</h1>
                    <p>Meeting Performance & Engagement Analytics</p>
                </div>
            </header>

            <div className="analytics-grid">
                {/* STATS CARDS */}
                <div className="stat-row">
                    <div className="analytics-card stat">
                        <FiUsers />
                        <div className="stat-info">
                            <span className="label">Total Speakers</span>
                            <span className="value">{data.totalSpeakers}</span>
                        </div>
                    </div>
                    <div className="analytics-card stat">
                        <FiMessageCircle />
                        <div className="stat-info">
                            <span className="label">Word Count</span>
                            <span className="value">{data.wordCount}</span>
                        </div>
                    </div>
                    <div className="analytics-card stat">
                        <FiActivity />
                        <div className="stat-info">
                            <span className="label">Engagement Score</span>
                            <span className="value">A+</span>
                        </div>
                    </div>
                </div>

                {/* CHARTS */}
                <div className="chart-row">
                    <div className="analytics-card chart-container">
                        <h3>Participation Heatmap</h3>
                        <div className="chart-wrapper">
                            <Bar
                                data={participationData}
                                options={{
                                    responsive: true,
                                    maintainAspectRatio: false,
                                    plugins: { legend: { display: false } },
                                    scales: { y: { beginAtZero: true, max: 100 } }
                                }}
                            />
                        </div>
                    </div>

                    <div className="analytics-card chart-container">
                        <h3>Sentiment Distribution</h3>
                        <div className="chart-wrapper doughnut">
                            <Doughnut
                                data={sentimentData}
                                options={{
                                    responsive: true,
                                    maintainAspectRatio: false,
                                    plugins: { legend: { position: 'bottom', labels: { color: '#fff' } } }
                                }}
                            />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ModeratorAnalytics;
