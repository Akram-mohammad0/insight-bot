import * as yup from "yup";

/* =====================
   REGISTER
===================== */

export const registerSchema = yup.object().shape({
  name: yup
    .string()
    .trim()
    .required("Name is required"),

  email: yup
    .string()
    .trim()
    .email("Invalid email format")
    .matches(
      /^[a-zA-Z0-9._%+-]+@gmail\.com$/,
      "Email must be a @gmail.com address"
    )
    .required("Email is required"),

  role: yup
    .string()
    .oneOf(["moderator", "participant"], "Invalid role")
    .required("Role is required"),

  password: yup
    .string()
    .required("Password is required")
    .min(8, "Password must be at least 8 characters")
    .matches(/[A-Z]/, "Password must contain at least one uppercase letter")
    .matches(/\d/, "Password must contain at least one number")
    .matches(
      /[@$!%*?&]/,
      "Password must contain at least one special character"
    ),
});

/* =====================
   LOGIN
===================== */

export const loginSchema = yup.object().shape({
  email: yup
    .string()
    .trim()
    .email("Invalid email format")
    .matches(
      /^[a-zA-Z0-9._%+-]+@gmail\.com$/,
      "Email must be a @gmail.com address"
    )
    .required("Email is required"),

  password: yup
    .string()
    .required("Password is required"),
});

/* =====================
   FORGOT PASSWORD
===================== */

export const forgotPasswordSchema = yup.object().shape({
  email: yup
    .string()
    .trim()
    .email("Invalid email format")
    .matches(
      /^[a-zA-Z0-9._%+-]+@gmail\.com$/,
      "Email must be a @gmail.com address"
    )
    .required("Email is required"),
});
