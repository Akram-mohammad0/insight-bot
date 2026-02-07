const STORAGE_KEY = "meeting_history";

export function saveMeeting(meeting) {
  const history = getMeetingHistory();

  history.unshift({
    id: crypto.randomUUID(),
    title: meeting.title,
    transcript: meeting.transcript,
    insights: meeting.insights,
    createdAt: new Date().toISOString(),
  });

  localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
}

export function getMeetingHistory() {
  return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
}
