import jwtDecode from "jwt-decode";

export const getUserRole = () => {
  const token = localStorage.getItem("access_token");
  if (!token) return "participant";

  try {
    const decoded = jwtDecode(token);
    return decoded.role || "participant";
  } catch {
    return "participant";
  }
};
